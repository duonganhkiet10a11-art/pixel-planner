import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { canAccessChatSession, LOCAL_GUEST_UID, resolveOwnerUid } from '../lib/requestAuth';
import { autoTitleSessionFromMessage, ensureDefaultChatSession } from '../services/chatSessionService';

export const chatSessionRouter = Router();

const createSessionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  userId: z.string().trim().max(120).optional(),
});

const renameSessionSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

const localSyncMessagesSchema = z.object({
  userContent: z.string().trim().min(1).max(32000),
  assistantContent: z.string().trim().min(1).max(32000),
  actionReceiptJson: z.string().max(64000).nullable().optional(),
  attachmentMetaJson: z.string().max(16000).nullable().optional(),
  vibe: z.string().trim().max(40).optional(),
});

const importGuestSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  messages: z
    .array(
      z.object({
        role: z.string().trim().min(1).max(24),
        content: z.string().max(32000),
        actionReceiptJson: z.string().max(64000).nullable().optional(),
        attachmentMetaJson: z.string().max(16000).nullable().optional(),
        vibe: z.string().trim().max(40).optional(),
        triggerType: z.string().trim().max(40).optional(),
        isPinned: z.boolean().optional(),
        createdAt: z.string().optional(),
      })
    )
    .min(1)
    .max(50),
});

// GET /api/chat/sessions
chatSessionRouter.get('/sessions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Vary', 'Authorization');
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
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Vary', 'Authorization');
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

// POST /api/chat-sessions/import-guest (and alias /api/chat/sessions/import-guest)
const handleImportGuestSession = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.verifiedUid) {
      res.status(401).json({ code: 'ERR_AUTH_REQUIRED', error: 'Authentication required to import guest chat.' });
      return;
    }
    const parsed = importGuestSchema.parse(req.body ?? {});
    const firstUserMsg = parsed.messages.find((m) => m.role.toLowerCase() === 'user');
    const derivedTitle =
      parsed.title ||
      (firstUserMsg?.content.trim().slice(0, 48) || 'Phiên trò chuyện đã đồng bộ');

    const baseTime = Date.now() - parsed.messages.length * 1000;
    const result = await prisma.$transaction(async (tx) => {
      const session = await tx.chatSession.create({
        data: { title: derivedTitle, userId: req.verifiedUid! },
      });
      const createdMessages = [];
      for (let i = 0; i < parsed.messages.length; i += 1) {
        const m = parsed.messages[i];
        const parsedDate = m.createdAt ? new Date(m.createdAt) : new Date(baseTime + i * 1000);
        const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date(baseTime + i * 1000) : parsedDate;
        const row = await tx.chatMessage.create({
          data: {
            sessionId: session.id,
            role: m.role.toLowerCase() === 'user' ? 'user' : 'assistant',
            content: m.content,
            actionReceiptJson: m.actionReceiptJson ?? null,
            attachmentMetaJson: m.attachmentMetaJson ?? null,
            vibe: m.vibe || 'CALM_FOCUS',
            triggerType: m.triggerType || 'CHAT',
            isPinned: Boolean(m.isPinned),
            pinnedAt: m.isPinned ? safeDate : null,
            createdAt: safeDate,
          },
        });
        createdMessages.push(row);
      }
      return {
        session: {
          ...session,
          messageCount: createdMessages.length,
          lastMessagePreview: createdMessages[createdMessages.length - 1]?.content.slice(0, 80) ?? '',
        },
        messages: createdMessages,
      };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};

chatSessionRouter.post('/import-guest', handleImportGuestSession);
chatSessionRouter.post('/sessions/import-guest', handleImportGuestSession);

// GET /api/chat/pinned — List pinned/reminder chat messages for current user (or specific session)
chatSessionRouter.get('/pinned', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Vary', 'Authorization');
    const ownerUid = resolveOwnerUid(req);
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';

    if (sessionId) {
      if (!(await canAccessChatSession(sessionId, req.verifiedUid))) {
        res.status(403).json({ error: 'Forbidden: session belongs to another user' });
        return;
      }
      const items = await prisma.chatMessage.findMany({
        where: { sessionId, isPinned: true },
        orderBy: [{ pinnedAt: 'desc' }, { createdAt: 'desc' }],
        include: { session: { select: { id: true, title: true } } },
      });
      res.json({ items });
      return;
    }

    const sessionFilter = req.verifiedUid
      ? { userId: req.verifiedUid }
      : { OR: [{ userId: LOCAL_GUEST_UID }, { userId: null }] };
    const items = await prisma.chatMessage.findMany({
      where: {
        isPinned: true,
        session: sessionFilter,
      },
      orderBy: [{ pinnedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      include: { session: { select: { id: true, title: true } } },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/sessions/:id/messages/local — Persist local-fallback exchange to DB
chatSessionRouter.post('/sessions/:id/messages/local', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || '').trim();
    const ownerUid = resolveOwnerUid(req);
    const session = id && id !== 'default'
      ? await prisma.chatSession.findUnique({ where: { id } })
      : await ensureDefaultChatSession(undefined, ownerUid);

    if (!session) {
      res.status(404).json({ error: 'Không tìm thấy cuộc trò chuyện.' });
      return;
    }
    if (!(await canAccessChatSession(session.id, req.verifiedUid))) {
      res.status(403).json({ error: 'Forbidden: session belongs to another user' });
      return;
    }

    const parsed = localSyncMessagesSchema.parse(req.body ?? {});
    const userTime = new Date();
    const assistantTime = new Date(userTime.getTime() + 2);
    const vibe = parsed.vibe === 'WARM_COACH' ? 'WARM_COACH' : 'CALM_FOCUS';

    const [userMessage, assistantMessage] = await prisma.$transaction([
      prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          role: 'user',
          content: parsed.userContent,
          attachmentMetaJson: parsed.attachmentMetaJson ?? null,
          vibe,
          triggerType: 'CHAT',
          createdAt: userTime,
        },
      }),
      prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          role: 'assistant',
          content: parsed.assistantContent,
          actionReceiptJson: parsed.actionReceiptJson ?? null,
          vibe,
          triggerType: 'CHAT',
          createdAt: assistantTime,
        },
      }),
      prisma.chatSession.update({
        where: { id: session.id },
        data: { updatedAt: assistantTime },
      }),
    ]);

    const sessionTitle = await autoTitleSessionFromMessage(session.id, parsed.userContent);
    res.status(201).json({ sessionId: session.id, sessionTitle, userMessage, assistantMessage });
  } catch (err) {
    next(err);
  }
});
// PATCH /api/chat/messages/:id/pin — Pin/unpin a chat message as a persistent reminder
chatSessionRouter.patch('/messages/:id/pin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || '').trim();
    const msg = await prisma.chatMessage.findUnique({ where: { id } });
    if (!msg) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn.' });
      return;
    }
    if (msg.sessionId) {
      if (!(await canAccessChatSession(msg.sessionId, req.verifiedUid))) {
        res.status(403).json({ error: 'Forbidden: you do not own this message' });
        return;
      }
    } else if (req.verifiedUid) {
      res.status(403).json({ error: 'Forbidden: you do not own this message' });
      return;
    }

    const requestedPinned = typeof req.body?.pinned === 'boolean' ? req.body.pinned : !msg.isPinned;
    const updated = await prisma.chatMessage.update({
      where: { id },
      data: {
        isPinned: requestedPinned,
        pinnedAt: requestedPinned ? new Date() : null,
      },
      include: { session: { select: { id: true, title: true } } },
    });
    res.json({ ok: true, message: updated });
  } catch (err) {
    next(err);
  }
});
