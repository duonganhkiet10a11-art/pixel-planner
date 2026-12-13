import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { canAccessChatSession, LOCAL_GUEST_UID, resolveOwnerUid } from '../lib/requestAuth';
import { ensureDefaultChatSession } from '../services/chatSessionService';

export const chatSessionRouter = Router();

const createSessionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  userId: z.string().trim().max(120).optional(),
});

const renameSessionSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

// GET /api/chat/sessions
chatSessionRouter.get('/sessions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    await ensureDefaultChatSession(undefined, ownerUid);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const sessions = await prisma.chatSession.findMany({
      where: req.verifiedUid
        ? { userId: req.verifiedUid }
        : { OR: [{ userId: LOCAL_GUEST_UID }, { userId: null }] },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { messages: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { content: true, role: true, createdAt: true },
        },
      },
    });

    const formatted = sessions
      .filter((s) => (!q ? true : s.title.toLowerCase().includes(q)))
      .map((s) => ({
        id: s.id,
        title: s.title,
        userId: s.userId,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        messageCount: s._count.messages,
        lastMessagePreview: s.messages[0]?.content?.slice(0, 80) ?? '',
      }));

    res.json({ sessions: formatted, activeSessionId: formatted[0]?.id ?? null });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/sessions
chatSessionRouter.post('/sessions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createSessionSchema.parse(req.body ?? {});
    const ownerUid = resolveOwnerUid(req);
    const session = await prisma.chatSession.create({
      data: {
        title: parsed.title || 'Cuộc trò chuyện mới',
        userId: ownerUid,
      },
    });
    res.status(201).json({
      session: {
        ...session,
        messageCount: 0,
        lastMessagePreview: '',
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/sessions/:id
chatSessionRouter.get('/sessions/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    if (!(await canAccessChatSession(id, req.verifiedUid))) {
      res.status(403).json({ error: 'Forbidden: session belongs to another user' });
      return;
    }
    const session = await prisma.chatSession.findUnique({ where: { id } });
    if (!session) {
      res.status(404).json({ error: 'Không tìm thấy cuộc trò chuyện.' });
      return;
    }
    const messages = await prisma.chatMessage.findMany({
      where: { sessionId: id },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ session, messages });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/chat/sessions/:id
chatSessionRouter.patch('/sessions/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    if (!(await canAccessChatSession(id, req.verifiedUid))) {
      res.status(403).json({ error: 'Forbidden: session belongs to another user' });
      return;
    }
    const parsed = renameSessionSchema.parse(req.body);
    const session = await prisma.chatSession.update({
      where: { id },
      data: { title: parsed.title },
    });
    res.json({ session });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/chat/sessions/:id
chatSessionRouter.delete('/sessions/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    if (!(await canAccessChatSession(id, req.verifiedUid))) {
      res.status(403).json({ error: 'Forbidden: session belongs to another user' });
      return;
    }
    await prisma.chatSession.delete({ where: { id } });
    const nextActive = await ensureDefaultChatSession(undefined, resolveOwnerUid(req));
    res.json({ deleted: true, id, nextActiveSessionId: nextActive.id });
  } catch (err) {
    next(err);
  }
});
