import { Router, Request, Response, NextFunction } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { emitNewAiMessage, emitAiMessagesCleared } from '../lib/socket';
import { chatRequestSchema } from '../schemas/apiSchemas';
import { chatWithCompanion } from '../services/aiCompanionService';
import { getProfessionMeta, PROFESSION_PROFILES } from '../services/aiPersonas';

export const aiRouter = Router();

// GET /api/ai/prompts
aiRouter.get('/prompts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const setting = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    const active = getProfessionMeta(setting);
    res.json({
      active,
      profiles: PROFESSION_PROFILES,
    });
  } catch (err) {
    next(err);
  }
});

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
    const profileContext = {
      profession: parsed.profession ?? setting.profession,
      customRoleTitle:
        parsed.customRoleTitle !== undefined
          ? parsed.customRoleTitle
          : setting.customRoleTitle,
      workStartHour: parsed.workStartHour ?? setting.workStartHour,
      workEndHour: parsed.workEndHour ?? setting.workEndHour,
      dailyFocusGoal: parsed.dailyFocusGoal ?? setting.dailyFocusGoal,
    };
    const tasksForAi =
      parsed.tasksSnapshot && parsed.tasksSnapshot.length > 0
        ? parsed.tasksSnapshot.map((t, idx) => ({
            id: `snap-${idx}`,
            title: t.title,
            description: null,
            category: t.category,
            priority: t.priority,
            dueDate: today,
            dueTime: t.dueTime ?? null,
            reminderAt: null,
            isNotified: false,
            isCompleted: t.isCompleted,
            completedAt: null,
            isImportantDay: false,
            repeatType: 'NONE',
            orderIndex: idx,
            createdAt: new Date(),
            updatedAt: new Date(),
          }))
        : todayTasks;

    const replyContent = await chatWithCompanion(
      content,
      tasksForAi,
      chronologicalHistory,
      activeVibe,
      profileContext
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
