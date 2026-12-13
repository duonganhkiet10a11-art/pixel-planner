import path from 'node:path';
import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma';
import { AttachmentValidationError, MAX_ATTACHMENT_BYTES } from '../services/documentParserService';
import { probeLocalModels } from '../services/localModelDiscovery';
import {
  clearRagIndex,
  ensureRagTables,
  getSandboxRagDir,
  isDesktopModeEnabled,
  listRagDocuments,
  saveAndIndexUploadedRagFile,
  scanAndIndexDirectory,
} from '../services/localRagService';
import { parseScheduleImageLocally } from '../services/localVisionService';
import { getFirewallStatus } from '../services/offlineEgressGuard';

export const localAiRouter = Router();

const ragUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_BYTES },
});

const visionUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function validateImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  return isPng || isJpg || isWebp;
}

const isCloudRestricted = () => process.env.RENDER === 'true' && !isDesktopModeEnabled();

// GET /api/ai/capabilities
localAiRouter.get('/capabilities', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [ragState, setting] = await Promise.all([
      ensureRagTables(),
      prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    ]);
    res.json({
      desktopMode: isDesktopModeEnabled(),
      ragStorageDir: isDesktopModeEnabled() ? getSandboxRagDir() : 'sandbox/rag-docs',
      fts5Ready: ragState.fts5,
      localOnlyLock: Boolean(setting.localOnlyLock),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/local-models
localAiRouter.get('/local-models', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (isCloudRestricted()) {
      res.json({
        providers: {
          ollama: { connected: false, count: 0 },
          lmstudio: { connected: false, count: 0 },
          freellmapi: { connected: false, count: 0 },
        },
        models: [],
        visionModels: [],
      });
      return;
    }
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const result = await probeLocalModels(setting.localAiUrl);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/firewall-status
localAiRouter.get('/firewall-status', (_req: Request, res: Response) => {
  res.json(getFirewallStatus());
});

// GET /api/ai/rag/documents
localAiRouter.get('/rag/documents', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const documents = await listRagDocuments();
    res.json({
      documents,
      desktopMode: isDesktopModeEnabled(),
      ragStorageDir: isDesktopModeEnabled() ? getSandboxRagDir() : 'sandbox/rag-docs',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/rag/index
localAiRouter.post('/rag/index', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const folderPath = typeof req.body?.folderPath === 'string' ? req.body.folderPath.trim() : undefined;
    if (folderPath && (folderPath.includes('\0') || /(^|[\\/])\.\.($|[\\/])/.test(folderPath))) {
      res.status(400).json({ error: 'Đường dẫn thư mục không hợp lệ.' });
      return;
    }
    const summary = await scanAndIndexDirectory(isCloudRestricted() ? undefined : folderPath);
    if (folderPath && isDesktopModeEnabled()) {
      await prisma.userSetting.upsert({
        where: { id: 1 },
        update: { ragFolderPath: folderPath },
        create: { id: 1, ragFolderPath: folderPath },
      });
    }
    const documents = await listRagDocuments();
    res.json({ summary: { ...summary, folderUsed: isDesktopModeEnabled() ? summary.folderUsed : 'sandbox/rag-docs' }, documents });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('PATH_TRAVERSAL_BLOCKED:')) {
      res.status(403).json({ error: err.message });
      return;
    }
    next(err);
  }
});

// POST /api/ai/rag/upload
localAiRouter.post('/rag/upload', ragUpload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng chọn tệp tài liệu (.docx, .xlsx, .md, .txt).' });
      return;
    }
    const document = await saveAndIndexUploadedRagFile(req.file.buffer, req.file.originalname);
    const documents = await listRagDocuments();
    res.json({ document, documents });
  } catch (err) {
    if (err instanceof AttachmentValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

// DELETE /api/ai/rag/documents
localAiRouter.delete('/rag/documents', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await clearRagIndex();
    res.json({ cleared: true, documents: [] });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/vision-parse
localAiRouter.post('/vision-parse', visionUpload.single('image'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Vui lòng đính kèm ảnh (.png, .jpg, .webp).' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if ((!ALLOWED_IMAGE_EXTS.has(ext) && !req.file.mimetype.startsWith('image/')) || !validateImageMagicBytes(req.file.buffer)) {
      res.status(400).json({ error: 'Ảnh không đúng chữ ký PNG, JPG hoặc WebP hợp lệ.' });
      return;
    }
    if (isCloudRestricted()) {
      res.json({
        ok: false,
        modelUsed: null,
        engine: null,
        suggestedTasks: [],
        markdown: 'Local Vision chỉ hoạt động khi chạy Pixel Planner Desktop (`PIXEL_DESKTOP_MODE=1`) với Ollama/LM Studio nội bộ.',
      });
      return;
    }
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const promptHint = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
    const result = await parseScheduleImageLocally(
      req.file.buffer,
      req.file.mimetype || 'image/png',
      promptHint,
      setting.localAiUrl
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/firewall-status
localAiRouter.get('/firewall-status', (_req: Request, res: Response) => {
  res.json(getFirewallStatus());
});
