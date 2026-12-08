import { Router, Request, Response, NextFunction } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { emitNewAiMessage, emitAiMessagesCleared } from '../lib/socket';
import { chatRequestSchema } from '../schemas/apiSchemas';
import { chatWithCompanion } from '../services/aiCompanionService';

export const aiRouter = Router();

// GET /api/ai/messages
aiRouter.get('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const messages = await prisma.chatMessage.findMany({
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    res.json(messages);
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/chat
aiRouter.post('/chat', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = chatRequestSchema.parse(req.body);
    const content = (parsed.message ?? parsed.content)!;

    const setting = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const activeVibe = parsed.vibe ?? setting.aiVibe;
    const today = getVietnamToday();

    const [recentMessages, todayTasks] = await Promise.all([
      prisma.chatMessage.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.task.findMany({
        where: { dueDate: today },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    const userMessage = await prisma.chatMessage.create({
      data: {
        role: 'user',
        content,
        vibe: activeVibe,
        triggerType: 'CHAT',
      },
    });

    const chronologicalHistory = recentMessages.reverse();
    const replyContent = await chatWithCompanion(
      content,
      todayTasks,
      chronologicalHistory,
      activeVibe
    );

    const assistantMessage = await prisma.chatMessage.create({
      data: {
        role: 'assistant',
        content: replyContent,
        vibe: activeVibe,
        triggerType: 'CHAT',
      },
    });

    emitNewAiMessage(userMessage);
    emitNewAiMessage(assistantMessage);

    res.status(201).json({
      userMessage,
      assistantMessage,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/ai/messages
aiRouter.delete('/messages', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await prisma.chatMessage.deleteMany({});
    emitAiMessagesCleared();
    res.json({ deletedCount: result.count });
  } catch (err) {
    next(err);
  }
});
