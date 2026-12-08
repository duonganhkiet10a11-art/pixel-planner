import { Router, Request, Response, NextFunction } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { emitNewAiMessage, emitAiMessagesCleared, emitTasksMutated } from '../lib/socket';
import { abortRequestSchema, autoScheduleSchema, chatRequestSchema, type AiProvider } from '../schemas/apiSchemas';
import { getTodayDate, restoreLatestSnapshot, runTimeBlockSchedule, type AgentExecutionContext, type AgentTraceStep } from '../services/agentTools';
import { runAiAgent } from '../services/aiAgentEngine';
import {
  autoTitleSessionFromMessage,
  buildMergedProfile,
  ensureDefaultChatSession,
  mapTasksSnapshot,
  serializeActionReceipt,
} from '../services/chatSessionService';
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
    const requestedSessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    const session = await ensureDefaultChatSession(requestedSessionId);
    const messages = await prisma.chatMessage.findMany({
      where: { sessionId: session.id },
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
    const session = await ensureDefaultChatSession(parsed.sessionId);

    if (parsed.regenerate && parsed.replaceMessageId) {
      await prisma.chatMessage.deleteMany({
        where: { id: parsed.replaceMessageId, sessionId: session.id, role: 'assistant' },
      });
    }

    const [recentMessages, todayTasks, userMsgCount] = await Promise.all([
      prisma.chatMessage.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.task.findMany({
        where: { dueDate: today },
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.chatMessage.count({ where: { sessionId: session.id, role: 'user' } }),
    ]);

    const userMessage = parsed.regenerate
      ? null
      : await prisma.chatMessage.create({
          data: {
            sessionId: session.id,
            role: 'user',
            content,
            vibe: activeVibe,
            triggerType: 'CHAT',
          },
        });

    const sessionTitle =
      !parsed.regenerate && userMsgCount === 0
        ? await autoTitleSessionFromMessage(session.id, content)
        : session.title;

    const profileContext = buildMergedProfile(setting, parsed);
    const tasksForAi = mapTasksSnapshot(parsed.tasksSnapshot, todayTasks, today);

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

    const actionReceiptJson = serializeActionReceipt({
      id: agentResult.undoSnapshotId ?? reqId ?? `rcpt-${Date.now()}`,
      executedActions: agentResult.executedActions,
      agentTrace: agentResult.agentTrace,
      undoAvailable: Boolean(agentResult.undoSnapshotId),
      providerUsed: agentResult.providerUsed,
      modelUsed: agentResult.modelUsed,
    });

    const assistantMessage = await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        role: 'assistant',
        content: agentResult.reply,
        actionReceiptJson,
        vibe: activeVibe,
        triggerType: 'CHAT',
      },
    });
    await prisma.chatSession.update({ where: { id: session.id }, data: { updatedAt: new Date() } });

    if (userMessage) emitNewAiMessage(userMessage);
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
      sessionId: session.id,
      sessionTitle,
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
      profile: buildMergedProfile(setting, parsed),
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
aiRouter.delete('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    const result = await prisma.chatMessage.deleteMany(sessionId ? { where: { sessionId } } : undefined);
    if (sessionId) {
      await prisma.chatSession.updateMany({
        where: { id: sessionId },
        data: { title: 'Cuộc trò chuyện mới' },
      });
    }
    emitAiMessagesCleared();
    res.json({ deletedCount: result.count });
  } catch (err) {
    next(err);
  }
});
