import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { emitNewAiMessage, emitAiMessagesCleared, emitTasksMutated } from '../lib/socket';
import { abortRequestSchema, addPlanTasksSchema, autoScheduleSchema, chatRequestSchema, type AiProvider } from '../schemas/apiSchemas';
import { executeAgentTool, getTodayDate, restoreLatestSnapshot, runTimeBlockSchedule, type AgentExecutionContext, type AgentTraceStep } from '../services/agentTools';
import { runAiAgent } from '../services/aiAgentEngine';
import { ensureDefaultChatSession, autoTitleSessionFromMessage, buildMergedProfile, mapTasksSnapshot, serializeActionReceipt } from '../services/chatSessionService';
import { getProfessionMeta, PROFESSION_PROFILES } from '../services/professionRegistry';

export const aiRouter = Router();
const activeControllers = new Map<string, AbortController>();

function normalizeProvider(val?: string | null): AiProvider {
  if (val === 'gemini' || val === 'ollama' || val === 'freellmapi') return val;
  return 'freellmapi';
}

aiRouter.get('/prompts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    res.json({ active: getProfessionMeta(setting), profiles: PROFESSION_PROFILES });
  } catch (err) { next(err); }
});

aiRouter.get('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const requestedSessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    const session = await ensureDefaultChatSession(requestedSessionId);
    const messages = await prisma.chatMessage.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'asc' }, take: limit });
    res.json(messages);
  } catch (err) { next(err); }
});

aiRouter.post('/abort', (req: Request, res: Response, next: NextFunction) => {
  try {
    const { requestId } = abortRequestSchema.parse(req.body);
    const controller = activeControllers.get(requestId);
    if (!controller) { res.json({ aborted: false, requestId }); return; }
    controller.abort(); activeControllers.delete(requestId);
    res.json({ aborted: true, requestId });
  } catch (err) { next(err); }
});

async function executeChatTurn(
  rawBody: unknown,
  controller: AbortController,
  hooks?: { onDelta?: (chunk: string) => void; onStage?: (stage: 1 | 2 | 3, label: string) => void }
) {
  const parsed = chatRequestSchema.parse(rawBody);
  const content = (parsed.message ?? parsed.content)?.trim()
    || (parsed.attachmentMeta ? `Phân tích tài liệu đính kèm: ${parsed.attachmentMeta.fileName}` : 'Phân tích tài liệu đính kèm');
  const attachmentMetaJson = parsed.attachmentMeta ? JSON.stringify(parsed.attachmentMeta) : null;
  const reqId = parsed.requestId;
  if (reqId) activeControllers.set(reqId, controller);

  const today = getVietnamToday();
  const [setting, session] = await Promise.all([
    prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    ensureDefaultChatSession(parsed.sessionId),
  ]);
  const activeVibe = parsed.vibe ?? (setting.aiVibe === 'WARM_COACH' ? 'WARM_COACH' : 'CALM_FOCUS');

  if (parsed.replaceFromMessageId) {
    const anchor = await prisma.chatMessage.findUnique({ where: { id: parsed.replaceFromMessageId } });
    if (anchor && anchor.sessionId === session.id) {
      await prisma.chatMessage.deleteMany({
        where: { sessionId: session.id, createdAt: { gte: anchor.createdAt } },
      });
    }
  } else if (parsed.regenerate && parsed.replaceMessageId) {
    await prisma.chatMessage.deleteMany({
      where: { id: parsed.replaceMessageId, sessionId: session.id, role: 'assistant' },
    });
  }

  const [recentMessages, todayTasks, userMsgCount] = await Promise.all([
    prisma.chatMessage.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' }, take: 6 }),
    prisma.task.findMany({ where: { dueDate: today }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] }),
    prisma.chatMessage.count({ where: { sessionId: session.id, role: 'user' } }),
  ]);

  const userMessage = parsed.regenerate
    ? null
    : await prisma.chatMessage.create({
        data: { sessionId: session.id, role: 'user', content, attachmentMetaJson, vibe: activeVibe, triggerType: 'CHAT' },
      });
  const sessionTitle = !parsed.regenerate && userMsgCount === 0
    ? await autoTitleSessionFromMessage(session.id, content, Boolean(parsed.replaceFromMessageId))
    : session.title;

  const agentResult = await runAiAgent({
    userMessage: content,
    todayTasks: mapTasksSnapshot(parsed.tasksSnapshot, todayTasks, today),
    recentMessages: recentMessages.reverse(),
    vibe: activeVibe,
    profile: buildMergedProfile(setting, parsed),
    aiProvider: parsed.aiProvider ?? normalizeProvider(setting.aiProvider),
    localAiUrl: parsed.localAiUrl ?? setting.localAiUrl,
    localAiModel: parsed.localAiModel ?? setting.localAiModel,
    fastLocalModel: parsed.fastLocalModel ?? setting.fastLocalModel,
    deepLocalModel: parsed.deepLocalModel ?? setting.deepLocalModel,
    localOnlyLock: parsed.localOnlyLock ?? Boolean(setting.localOnlyLock),
    attachmentContext: parsed.attachmentContext,
    attachmentName: parsed.attachmentMeta?.fileName,
    signal: controller.signal,
    onDelta: hooks?.onDelta,
    onStage: hooks?.onStage,
  });

  hooks?.onStage?.(3, 'Đang đồng bộ dữ liệu...');
  const actionReceiptJson = serializeActionReceipt({
    id: agentResult.undoSnapshotId ?? reqId ?? `rcpt-${Date.now()}`,
    intent: agentResult.intent,
    proposedTasks: agentResult.proposedTasks,
    isApplied: false,
    executedActions: agentResult.executedActions,
    agentTrace: agentResult.agentTrace,
    undoAvailable: Boolean(agentResult.undoSnapshotId),
    providerUsed: agentResult.providerUsed,
    modelUsed: agentResult.modelUsed,
    sources: agentResult.sources,
  });

  const [assistantMessage] = await Promise.all([
    prisma.chatMessage.create({
      data: { sessionId: session.id, role: 'assistant', content: agentResult.reply, actionReceiptJson, vibe: activeVibe, triggerType: 'CHAT' },
    }),
    prisma.chatSession.update({ where: { id: session.id }, data: { updatedAt: new Date() } }),
  ]);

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

  return {
    reqId,
    payload: {
      sessionId: session.id,
      sessionTitle,
      userMessage,
      assistantMessage,
      intent: agentResult.intent,
      proposedTasks: agentResult.proposedTasks,
      executedActions: agentResult.executedActions,
      agentTrace: agentResult.agentTrace,
      undoSnapshotId: agentResult.undoSnapshotId,
      providerUsed: agentResult.providerUsed,
      modelUsed: agentResult.modelUsed,
      followUpChips: agentResult.followUpChips,
      sources: agentResult.sources,
    },
  };
}

aiRouter.post('/chat/stream', async (req: Request, res: Response) => {
  const controller = new AbortController();
  const reqId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
  const onClose = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', onClose);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  const sendEvent = (event: string, data: unknown) => {
    if (!res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  sendEvent('status', { stage: 1, label: 'Đang phân tích ý định...' });

  try {
    const result = await executeChatTurn(req.body, controller, {
      onStage: (stage, label) => sendEvent('status', { stage, label }),
      onDelta: (delta) => sendEvent('delta', { delta }),
    });
    sendEvent('done', result.payload);
    res.end();
  } catch (err) {
    if ((err as Error).name === 'AbortError') sendEvent('aborted', { aborted: true });
    else sendEvent('error', { error: err instanceof Error ? err.message : 'Streaming failed' });
    res.end();
  } finally {
    res.off('close', onClose);
    if (reqId) activeControllers.delete(reqId);
  }
});

aiRouter.post('/chat', async (req: Request, res: Response, next: NextFunction) => {
  const controller = new AbortController();
  const reqId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
  const onClose = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', onClose);
  try {
    const result = await executeChatTurn(req.body, controller);
    res.status(201).json(result.payload);
  } catch (err) {
    if ((err as Error).name === 'AbortError') { res.status(499).json({ aborted: true, message: 'Request aborted by user' }); return; }
    next(err);
  } finally {
    res.off('close', onClose);
    if (reqId) activeControllers.delete(reqId);
  }
});

aiRouter.post('/auto-schedule', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = autoScheduleSchema.parse(req.body ?? {});
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const targetDate = parsed.dueDate ?? getTodayDate();
    const ctx: AgentExecutionContext = { today: targetDate, profile: buildMergedProfile(setting, parsed), snapshotId: null, executedActions: [] };
    const action = await runTimeBlockSchedule(ctx, { dueDate: targetDate });
    const agentTrace: AgentTraceStep[] = [{ step: 1, phase: 'tool', detail: `reschedule_tasks: ${action.summary}` }];
    const tasks = await prisma.task.findMany({ where: { dueDate: targetDate }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
    if (action.affectedTaskIds.length > 0) emitTasksMutated({ action: 'auto_schedule', executedActions: ctx.executedActions, agentTrace, undoAvailable: Boolean(ctx.snapshotId) });
    res.json({ tasks, executedActions: ctx.executedActions, agentTrace, undoSnapshotId: ctx.snapshotId });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/add-plan-tasks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = addPlanTasksSchema.parse(req.body ?? {});
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const targetDate = parsed.dueDate ?? getTodayDate();
    const ctx: AgentExecutionContext = { today: targetDate, profile: buildMergedProfile(setting, {}), snapshotId: null, executedActions: [] };
    const action = await executeAgentTool('create_tasks', { tasks: parsed.tasks }, ctx);
    const agentTrace: AgentTraceStep[] = [{ step: 1, phase: 'tool', detail: `create_tasks: ${action.summary}` }];
    const tasks = await prisma.task.findMany({ where: { dueDate: targetDate }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
    if (action.affectedTaskIds.length > 0) emitTasksMutated({ action: 'add_plan_tasks', executedActions: ctx.executedActions, agentTrace, undoAvailable: Boolean(ctx.snapshotId) });
    res.status(201).json({ tasks, executedActions: ctx.executedActions, agentTrace, undoSnapshotId: ctx.snapshotId });
  } catch (err) {
    next(err);
  }
});

aiRouter.patch('/messages/:id/apply-plan', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const msg = await prisma.chatMessage.findUnique({ where: { id } });
    if (!msg) { res.status(404).json({ error: 'Message not found' }); return; }
    let parsed: Record<string, unknown> = {};
    if (msg.actionReceiptJson) {
      try { parsed = JSON.parse(msg.actionReceiptJson) as Record<string, unknown>; } catch { parsed = {}; }
    }
    const updated = await prisma.chatMessage.update({
      where: { id },
      data: { actionReceiptJson: JSON.stringify({ ...parsed, isApplied: true }) },
    });
    res.json({ ok: true, message: updated });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/undo', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await restoreLatestSnapshot();
    const agentTrace: AgentTraceStep[] = [{ step: 1, phase: 'undo', detail: result.restored ? `Restored ${result.snapshotId}` : 'No snapshot' }];
    if (result.restored) {
      const latestWithReceipt = await prisma.chatMessage.findFirst({ where: { role: 'assistant', actionReceiptJson: { not: null } }, orderBy: { createdAt: 'desc' } });
      if (latestWithReceipt?.actionReceiptJson) {
        try {
          const parsed = JSON.parse(latestWithReceipt.actionReceiptJson) as Record<string, unknown>;
          await prisma.chatMessage.update({ where: { id: latestWithReceipt.id }, data: { actionReceiptJson: JSON.stringify({ ...parsed, undoAvailable: false }) } });
        } catch { /* ignore malformed JSON */ }
      }
      emitTasksMutated({
        action: 'undo',
        executedActions: [{ tool: 'undo', summary: `Đã khôi phục ${result.restoredCount} công việc (${result.actionLabel}).`, affectedTaskIds: result.tasks.map((t) => t.id) }],
        agentTrace,
        undoAvailable: false,
      });
    }
    res.json({ ...result, agentTrace });
  } catch (err) { next(err); }
});

aiRouter.delete('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    const result = await prisma.chatMessage.deleteMany(sessionId ? { where: { sessionId } } : undefined);
    if (sessionId) await prisma.chatSession.updateMany({ where: { id: sessionId }, data: { title: 'Cuộc trò chuyện mới' } });
    emitAiMessagesCleared();
    res.json({ deletedCount: result.count });
  } catch (err) { next(err); }
});
