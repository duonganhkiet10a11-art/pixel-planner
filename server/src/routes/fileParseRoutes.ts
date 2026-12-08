import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import {
  AttachmentValidationError,
  MAX_ATTACHMENT_BYTES,
  parseDocumentAttachment,
} from '../services/documentParserService';

export const fileParseRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ATTACHMENT_BYTES,
    files: 1,
  },
});

function handleSingleFileUpload(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Kích thước tệp vượt quá giới hạn 5MB.' });
        return;
      }
      res.status(400).json({ error: `Lỗi tải tệp lên: ${err.message}` });
      return;
    }
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Không thể xử lý tệp tải lên.',
    });
  });
}

fileParseRouter.post(
  '/parse-attachment',
  handleSingleFileUpload,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Vui lòng chọn một tệp .docx, .xlsx, .xls hoặc .csv.' });
        return;
      }
      const parsed = await parseDocumentAttachment(req.file.originalname, req.file.buffer);
      res.json(parsed);
    } catch (error) {
      if (error instanceof AttachmentValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }
);
