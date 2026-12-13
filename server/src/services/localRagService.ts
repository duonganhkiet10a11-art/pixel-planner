import fs from 'node:fs/promises';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { prisma } from '../lib/prisma';
import { decodeMulterFilename, MAX_ATTACHMENT_BYTES } from './documentParserService';
import { hybridSearchRag } from './hybridLocalRag';
import {
  ALLOWED_RAG_EXTS,
  clearRagIndex,
  ensureRagTables,
  extractRagTextFromBuffer,
  listRagDocuments,
  upsertIndexedDocument,
} from './localRagStorage';
import { assertPathInsideAllowedWorkspace } from './promptDefenseGuard';
import type { WebSourceMeta } from './webContextService';

export { clearRagIndex, ensureRagTables, listRagDocuments };

export interface RagSearchHit {
  docId: string;
  fileName: string;
  filePath: string;
  content: string;
  score: number;
}

export interface RagIndexSummary {
  indexedFiles: number;
  skippedFiles: number;
  totalChunks: number;
  folderUsed: string;
  desktopMode: boolean;
  capabilityMessage?: string;
}

export function getSandboxRagDir(): string {
  const dir = path.resolve(process.cwd(), 'data', 'rag-docs');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export function isDesktopModeEnabled(): boolean {
  return process.env.PIXEL_DESKTOP_MODE === '1';
}

export async function saveAndIndexUploadedRagFile(buffer: Buffer, rawOriginalName: string) {
  const fileName = path.basename(decodeMulterFilename(rawOriginalName)).replace(/[<>:"/\\|?*]+/g, '_');
  const text = await extractRagTextFromBuffer(buffer, fileName);
  const targetPath = path.join(getSandboxRagDir(), fileName);
  await fs.writeFile(targetPath, buffer);
  return upsertIndexedDocument(targetPath, fileName, text, buffer.length);
}

export async function scanAndIndexDirectory(requestedFolder?: string): Promise<RagIndexSummary> {
  await ensureRagTables();
  const sandboxDir = getSandboxRagDir();
  const desktopMode = isDesktopModeEnabled();
  const trimmed = requestedFolder?.trim();

  let targetDir = sandboxDir;
  let capabilityMessage: string | undefined;

  if (trimmed) {
    try {
      targetDir = await assertPathInsideAllowedWorkspace(trimmed);
    } catch (err) {
      if (!desktopMode) {
        capabilityMessage = err instanceof Error ? err.message : 'Đường dẫn không nằm trong AllowedWorkspacePath hoặc sandbox.';
      } else {
        throw err;
      }
    }
  }

  let entries: string[] = [];
  try {
    entries = await fs.readdir(targetDir);
  } catch {
    const totalChunks = await prisma.ragDocument.aggregate({ _sum: { chunkCount: true } }).then((r) => r._sum.chunkCount || 0);
    return {
      indexedFiles: 0,
      skippedFiles: 0,
      totalChunks,
      folderUsed: targetDir,
      desktopMode,
      capabilityMessage: capabilityMessage || `Không thể mở thư mục: ${targetDir}`,
    };
  }

  let indexedFiles = 0;
  let skippedFiles = 0;
  for (const entry of entries) {
    const ext = path.extname(entry).toLowerCase();
    if (!ALLOWED_RAG_EXTS.has(ext)) {
      skippedFiles += 1;
      continue;
    }
    const fullPath = path.join(targetDir, entry);
    try {
      const realFile = await fs.realpath(fullPath);
      const insideRoot = process.platform === 'win32'
        ? realFile.toLowerCase().startsWith(`${targetDir.toLowerCase()}${path.sep}`)
        : realFile.startsWith(`${targetDir}${path.sep}`);
      if (!insideRoot) {
        skippedFiles += 1;
        continue;
      }
      const lstat = await fs.lstat(fullPath);
      if (lstat.isSymbolicLink() || !lstat.isFile() || lstat.size > MAX_ATTACHMENT_BYTES) {
        skippedFiles += 1;
        continue;
      }
      const buf = await fs.readFile(realFile);
      const text = await extractRagTextFromBuffer(buf, entry);
      if (!text.trim()) {
        skippedFiles += 1;
        continue;
      }
      await upsertIndexedDocument(realFile, entry, text, lstat.size);
      indexedFiles += 1;
    } catch {
      skippedFiles += 1;
    }
  }

  const totalChunks = await prisma.ragDocument.aggregate({ _sum: { chunkCount: true } }).then((r) => r._sum.chunkCount || 0);
  return { indexedFiles, skippedFiles, totalChunks, folderUsed: targetDir, desktopMode, capabilityMessage };
}

export async function searchLocalRag(query: string, limit = 4): Promise<{
  hits: RagSearchHit[];
  sourceMetas: WebSourceMeta[];
  contextSection: string;
}> {
  return hybridSearchRag(query, limit);
}
