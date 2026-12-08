import { Router, Request, Response, NextFunction } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { emitNewAiMessage, emitAiMessagesCleared, emitTasksMutated } from '../lib/socket';
import { abortRequestSchema, autoScheduleSchema, chatRequestSchema, type AiProvider } from '../schemas/apiSchemas';
import { getTodayDate, restoreLatestSnapshot, runTimeBlockSchedule, type AgentExecutionContext, type AgentTraceStep } from '../services/agentTools';
import { runAiAgent } from '../services/aiAgentEngine';
import { getProfessionMeta, PROFESSION_PROFILES } from '../services/professionRegistry';

export const aiRouter = Router();

const activeControllers = new Map<string, AbortController>();

function normalizeProvider(val?: string | null): AiProvider {
  if (val === 'gemini' || val === 'ollama' || val === 'freellmapi') return val;
  return 'freellmapi';
}

// GET /api/ai/prompts
aiRouter.get('/prompts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const active = getProfessionMeta(setting);
    res.json({ active, profiles: PROFESSION_PROFILES });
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

// POST /api/ai/abort
aiRouter.post('/abort', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { requestId } = abortRequestSchema.parse(req.body);
    const controller = activeControllers.get(requestId);
    if (!controller) {
      res.json({ aborted: false, requestId });
      return;
    }
    controller.abort();
    activeControllers.delete(requestId);
    res.json({ aborted: true, requestId });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/chat
aiRouter.post('/chat', async (req: Request, res: Response, next: NextFunction) => {
  const controller = new AbortController();
  let reqId: string | undefined;
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.on('close', onClose);

  try {
    const parsed = chatRequestSchema.parse(req.body);
    const content = (parsed.message ?? parsed.content)!;
    reqId = parsed.requestId;
    if (reqId) activeControllers.set(reqId, controller);

    const setting = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const activeVibe = parsed.vibe ?? (setting.aiVibe === 'GYMER_BRO' ? 'GYMER_BRO' : 'IT_CODER');
    const today = getVietnamToday();

    const [recentMessages, todayTasks] = await Promise.all([
      prisma.chatMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
      prisma.task.findMany({
        where: { dueDate: today },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    const userMessage = await prisma.chatMessage.create({
      data: { role: 'user', content, vibe: activeVibe, triggerType: 'CHAT' },
    });

    const profileContext = {
      profession: parsed.profession ?? setting.profession,
      customRoleTitle: parsed.customRoleTitle !== undefined ? parsed.customRoleTitle : setting.customRoleTitle,
      companionName: parsed.companionName ?? setting.companionName,
      companionPersona: parsed.companionPersona ?? setting.companionPersona,
      userAddressing: parsed.userAddressing ?? setting.userAddressing,
      energyPeak: parsed.energyPeak ?? setting.energyPeak,
      breakPreference: parsed.breakPreference ?? setting.breakPreference,
      planningStyle: parsed.planningStyle ?? setting.planningStyle,
      topPriorities: parsed.topPriorities ?? setting.topPriorities,
      dailyBriefingNote: parsed.dailyBriefingNote ?? setting.dailyBriefingNote,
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

    const agentResult = await runAiAgent({
      userMessage: content,
      todayTasks: tasksForAi,
      recentMessages: recentMessages.reverse(),
      vibe: activeVibe,
      profile: profileContext,
      aiProvider: parsed.aiProvider ?? normalizeProvider(setting.aiProvider),
      localAiUrl: parsed.localAiUrl ?? setting.localAiUrl,
      localAiModel: parsed.localAiModel ?? setting.localAiModel,
      signal: controller.signal,
    });

    const assistantMessage = await prisma.chatMessage.create({
      data: {
        role: 'assistant',
        content: agentResult.reply,
        vibe: activeVibe,
        triggerType: 'CHAT',
      },
    });

    emitNewAiMessage(userMessage);
    emitNewAiMessage(assistantMessage);
    if (agentResult.executedActions.length > 0) {
      emitTasksMutated({
        action: 'agent_executed',
        executedActions: agentResult.executedActions,
        agentTrace: agentResult.agentTrace,
        undoAvailable: Boolean(agentResult.undoSnapshotId),
      });
    }

    res.status(201).json({
      userMessage,
      assistantMessage,
      executedActions: agentResult.executedActions,
      agentTrace: agentResult.agentTrace,
      undoSnapshotId: agentResult.undoSnapshotId,
      providerUsed: agentResult.providerUsed,
      modelUsed: agentResult.modelUsed,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      res.status(499).json({ aborted: true, message: 'Request aborted by user' });
      return;
    }
    next(err);
  } finally {
    res.off('close', onClose);
    if (reqId) activeControllers.delete(reqId);
  }
});

// POST /api/ai/auto-schedule
aiRouter.post('/auto-schedule', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = autoScheduleSchema.parse(req.body ?? {});
    const setting = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    const targetDate = parsed.dueDate ?? getTodayDate();
    const ctx: AgentExecutionContext = {
      today: targetDate,
      profile: {
        profession: parsed.profession ?? setting.profession,
        customRoleTitle: parsed.customRoleTitle !== undefined ? parsed.customRoleTitle : setting.customRoleTitle,
        companionName: setting.companionName,
        companionPersona: setting.companionPersona,
        userAddressing: setting.userAddressing,
        energyPeak: parsed.energyPeak ?? setting.energyPeak,
        breakPreference: parsed.breakPreference ?? setting.breakPreference,
        planningStyle: parsed.planningStyle ?? setting.planningStyle,
        topPriorities: setting.topPriorities,
        dailyBriefingNote: parsed.dailyBriefingNote ?? setting.dailyBriefingNote,
        workStartHour: parsed.workStartHour ?? setting.workStartHour,
        workEndHour: parsed.workEndHour ?? setting.workEndHour,
        dailyFocusGoal: parsed.dailyFocusGoal ?? setting.dailyFocusGoal,
      },
      snapshotId: null,
      executedActions: [],
    };
    const action = await runTimeBlockSchedule(ctx, { dueDate: targetDate });
    const agentTrace: AgentTraceStep[] = [
      { step: 1, phase: 'tool', detail: `reschedule_tasks: ${action.summary}` },
    ];
    const tasks = await prisma.task.findMany({
      where: { dueDate: targetDate },
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
    });
    if (action.affectedTaskIds.length > 0) {
      emitTasksMutated({
        action: 'auto_schedule',
        executedActions: ctx.executedActions,
        agentTrace,
        undoAvailable: Boolean(ctx.snapshotId),
      });
    }
    res.json({
      tasks,
      executedActions: ctx.executedActions,
      agentTrace,
      undoSnapshotId: ctx.snapshotId,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/undo
aiRouter.post('/undo', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await restoreLatestSnapshot();
    const agentTrace: AgentTraceStep[] = [
      {
        step: 1,
        phase: 'undo',
        detail: result.restored
          ? `Restored snapshot ${result.snapshotId} (${result.actionLabel}) with ${result.restoredCount} tasks`
          : 'No un-restored snapshot available',
      },
    ];
    if (result.restored) {
      emitTasksMutated({
        action: 'undo',
        executedActions: [
          {
            tool: 'undo',
            summary: `Đã khôi phục ${result.restoredCount} công việc về trạng thái trước (${result.actionLabel}).`,
            affectedTaskIds: result.tasks.map((t) => t.id),
          },
        ],
        agentTrace,
        undoAvailable: false,
      });
    }
    res.json({ ...result, agentTrace });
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
