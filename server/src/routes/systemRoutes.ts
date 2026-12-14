import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { createRateLimiter } from '../lib/rateLimit';
import { recordSystemError } from '../services/errorLogService';

export const systemRouter = Router();

const clientErrorLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 25,
  message: 'Quá nhiều báo cáo lỗi từ thiết bị này, vui lòng thử lại sau.',
});

const clientErrorSchema = z.object({
  message: z.string().trim().min(1).max(500),
  stackTrace: z.string().trim().max(3000).optional(),
  route: z.string().trim().max(200).optional(),
  level: z.enum(['ERROR', 'WARN']).optional(),
});

// POST /api/system/client-error
systemRouter.post('/client-error', clientErrorLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = clientErrorSchema.parse(req.body ?? {});
    const saved = await recordSystemError({
      source: 'CLIENT',
      level: parsed.level ?? 'ERROR',
      message: parsed.message,
      stackTrace: parsed.stackTrace ?? null,
      route: parsed.route ?? null,
      userId: req.verifiedUid ?? null,
      userEmail: req.verifiedEmail ?? null,
    });
    res.status(201).json({ ok: true, id: saved.id, fingerprint: saved.fingerprint });
  } catch (err) {
    next(err);
  }
});
