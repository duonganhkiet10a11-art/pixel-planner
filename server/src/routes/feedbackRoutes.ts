import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireTurnstile } from '../lib/verifyTurnstile';

export const feedbackRouter = Router();

const createFeedbackSchema = z.object({
  category: z.enum(['feedback', 'bug', 'feature']).default('feedback'),
  contact: z.string().trim().max(120).optional(),
  message: z.string().trim().min(5, 'Vui lòng nhập nội dung góp ý ít nhất 5 ký tự.').max(2000),
  source: z.string().trim().max(40).default('web'),
});

// GET /api/feedback
feedbackRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await prisma.feedbackReport.count();
    res.json({ count });
  } catch (err) {
    next(err);
  }
});

// POST /api/feedback
feedbackRouter.post('/', requireTurnstile, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createFeedbackSchema.parse(req.body ?? {});
    const created = await prisma.feedbackReport.create({
      data: {
        category: parsed.category,
        contact: parsed.contact || null,
        message: parsed.message,
        source: parsed.source,
      },
    });
    res.status(201).json({ ok: true, id: created.id, createdAt: created.createdAt });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/feedback/:id (used cleanly to remove temporary test submissions)
feedbackRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || '');
    await prisma.feedbackReport.deleteMany({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
