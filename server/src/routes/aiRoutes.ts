import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { canAccessChatSession, resolveOwnerUid } from '../lib/requestAuth';
import { emitNewAiMessage, emitAiMessagesCleared, emitTasksMutated } from '../lib/socket';
import { abortRequestSchema, addPlanTasksSchema, autoScheduleSchema, chatRequestSchema, type AiProvider } from '../schemas/apiSchemas';
import { executeAgentTool, getTodayDate, restoreLatestSnapshot, runTimeBlockSchedule, type AgentExecutionContext, type AgentTraceStep } from '../services/agentTools';
import { runAiAgent, type ExecutionStepEvent } from '../services/aiAgentEngine';
import { ensureDefaultChatSession, autoTitleSessionFromMessage, buildMergedProfile, mapTasksSnapshot, serializeActionReceipt } from '../services/chatSessionService';
import { getProfessionMeta, PROFESSION_PROFILES } from '../services/professionRegistry';
import { auditPublicUrl } from '../services/webAuditorService';
import {
  assertAiChatAllowed,
  assertMultiDayScheduleAllowed,
  assertTaskCreationAllowed,
  assertWebAuditAllowed,
  PlanGuardError,
} from '../middlewares/planGuard';
import { resolveBillingUserId } from '../services/subscriptionService';
import {
  consumeQuotaPoints,
  getAiUsageSnapshot,
  QuotaWindowError,
} from '../services/quotaWindowService';

export const aiRouter = Router();
const activeControllers = new Map<string, AbortController>();
const GUEST_FREE_TURN_LIMIT = 3;

class GuestLimitError extends Error {
  readonly code = 'GUEST_LIMIT_REACHED';
  readonly status = 403;
  constructor(message = 'Bạn đã dùng hết 3 lượt trò chuyện miễn phí. Vui lòng đăng nhập để tiếp tục.') {
    super(message);
  }
}

function normalizeProvider(val?: string | null): AiProvider {
  if (val === 'gemini' || val === 'ollama' || val === 'freellmapi') return val;
  return 'freellmapi';
}

aiRouter.get('/usage', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Vary', 'Authorization');
    const billingUserId = resolveBillingUserId(req);
    const snapshot = await getAiUsageSnapshot(billingUserId, req.verifiedEmail);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/prompts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    res.json({ active: getProfessionMeta(setting), profiles: PROFESSION_PROFILES });
  } catch (err) { next(err); }
});

aiRouter.get('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Vary', 'Authorization');
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const requestedSessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    if (!requestedSessionId) {
      res.json([]);
      return;
    }
    if (!(await canAccessChatSession(requestedSessionId, req.verifiedUid))) {
      res.status(403).json({ code: 'ERR_SESSION_FORBIDDEN', error: 'Forbidden: you do not own this chat session' });
      return;
    }
    const messages = await prisma.chatMessage.findMany({ where: { sessionId: requestedSessionId }, orderBy: { createdAt: 'asc' }, take: limit });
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
  ownerUid: string,
  req: Request,
  hooks?: {
    onDelta?: (chunk: string) => void;
    onStage?: (stage: 1 | 2 | 3, label: string) => void;
    onStep?: (step: ExecutionStepEvent) => void;
  }
) {
  const parsed = chatRequestSchema.parse(rawBody);
  const content = (parsed.message ?? parsed.content)?.trim()
    || (parsed.attachmentMeta ? `Phân tích tài liệu đính kèm: ${parsed.attachmentMeta.fileName}` : 'Phân tích tài liệu đính kèm');
  const attachmentMetaJson = parsed.attachmentMeta ? JSON.stringify(parsed.attachmentMeta) : null;
  const reqId = parsed.requestId;
  if (reqId) activeControllers.set(reqId, controller);

  const { billingUserId, plan, modeSpec } = await assertAiChatAllowed(req, content, parsed.reasoningMode);

  const today = getVietnamToday();
  const [setting, session] = await Promise.all([
    prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    ensureDefaultChatSession(parsed.sessionId, ownerUid),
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
    prisma.task.findMany({ where: { ownerUid, dueDate: today }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] }),
    prisma.chatMessage.count({ where: { sessionId: session.id, role: 'user' } }),
  ]);

  const isGuestOwner = ownerUid === 'local-guest';
  const clientGuestTurns =
    typeof (rawBody as { guestTurnsCount?: unknown })?.guestTurnsCount === 'number'
      ? Number((rawBody as { guestTurnsCount?: number }).guestTurnsCount)
      : 0;
  if (
    isGuestOwner &&
    plan === 'FREE' &&
    !parsed.regenerate &&
    !parsed.replaceFromMessageId &&
    (clientGuestTurns >= GUEST_FREE_TURN_LIMIT ||
      (userMsgCount >= GUEST_FREE_TURN_LIMIT && (Boolean(parsed.sessionId) || process.env.RENDER === 'true')))
  ) {
    throw new GuestLimitError();
  }

  const userMessage = parsed.regenerate
    ? null
    : await prisma.chatMessage.create({
        data: { sessionId: session.id, role: 'user', content, attachmentMetaJson, vibe: activeVibe, triggerType: 'CHAT' },
      });
  const sessionTitle = !parsed.regenerate && (userMsgCount === 0 || session.title === 'Cuộc trò chuyện mới')
    ? await autoTitleSessionFromMessage(session.id, content, Boolean(parsed.replaceFromMessageId))
    : session.title;

  const agentResult = await runAiAgent({
    userMessage: content,
    todayTasks: mapTasksSnapshot(parsed.tasksSnapshot, todayTasks, today, ownerUid),
    recentMessages: recentMessages.reverse(),
    vibe: activeVibe,
    profile: buildMergedProfile(setting, parsed),
    aiProvider: parsed.aiProvider ?? normalizeProvider(setting.aiProvider),
    localAiUrl: parsed.localAiUrl ?? setting.localAiUrl,
    localAiModel: parsed.localAiModel ?? setting.localAiModel,
    fastLocalModel: parsed.fastLocalModel ?? setting.fastLocalModel,
    deepLocalModel: parsed.deepLocalModel ?? setting.deepLocalModel,
    localOnlyLock: parsed.localOnlyLock ?? Boolean(setting.localOnlyLock),
    language: parsed.language ?? 'vi',
    voiceMode: Boolean(parsed.voiceMode),
    attachmentContext: parsed.attachmentContext,
    attachmentName: parsed.attachmentMeta?.fileName,
    aiModelTier: modeSpec.aiModelTier,
    ownerUid,
    signal: controller.signal,
    onDelta: hooks?.onDelta,
    onStage: hooks?.onStage,
    onStep: hooks?.onStep,
  });

  hooks?.onStage?.(3, 'Đang đồng bộ dữ liệu...');
  const actionReceiptJson = serializeActionReceipt({
    id: agentResult.undoSnapshotId ?? reqId ?? `rcpt-${Date.now()}`,
    intent: agentResult.intent,
    proposedTasks: agentResult.proposedTasks,
    isApplied: agentResult.appliedActions.tasksAdded > 0,
    executedActions: agentResult.executedActions,
    agentTrace: agentResult.agentTrace,
    executionSteps: agentResult.executionSteps,
    undoAvailable: Boolean(agentResult.undoSnapshotId),
    providerUsed: agentResult.providerUsed,
    modelUsed: agentResult.modelUsed,
    sources: agentResult.sources,
  });

  // Also preserve appliedBanner inside stored receipt metadata so reload keeps the green status pill
  let finalReceiptJson = actionReceiptJson;
  if (agentResult.appliedActions.summaryLabel && actionReceiptJson) {
    try {
      const parsedReceipt = JSON.parse(actionReceiptJson) as Record<string, unknown>;
      parsedReceipt.appliedBanner = agentResult.appliedActions.summaryLabel;
      finalReceiptJson = JSON.stringify(parsedReceipt);
    } catch {
      /* keep base receipt */
    }
  }

  const assistantCreatedAt = new Date(
    Math.max(Date.now(), (userMessage?.createdAt.getTime() ?? 0) + 2)
  );
  const [assistantMessage] = await Promise.all([
    prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        role: 'assistant',
        content: agentResult.reply,
        actionReceiptJson: finalReceiptJson,
        vibe: activeVibe,
        triggerType: 'CHAT',
        createdAt: assistantCreatedAt,
      },
    }),
    prisma.chatSession.update({ where: { id: session.id }, data: { updatedAt: assistantCreatedAt } }),
  ]);

  if (userMessage) emitNewAiMessage(userMessage, ownerUid);
  emitNewAiMessage(assistantMessage, ownerUid);
  const updatedUsage = await consumeQuotaPoints(billingUserId, modeSpec.pointCost, req.verifiedEmail).catch(() => null);
  if (agentResult.executedActions.length > 0) {
    emitTasksMutated({
      action: 'agent_executed',
      executedActions: agentResult.executedActions,
      agentTrace: agentResult.agentTrace,
      undoAvailable: Boolean(agentResult.undoSnapshotId),
    }, ownerUid);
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
      appliedActions: agentResult.appliedActions,
      agentTrace: agentResult.agentTrace,
      executionSteps: agentResult.executionSteps,
      undoSnapshotId: agentResult.undoSnapshotId,
      providerUsed: agentResult.providerUsed,
      modelUsed: agentResult.modelUsed,
      followUpChips: agentResult.followUpChips,
      sources: agentResult.sources,
      usage: updatedUsage,
    },
  };
}

aiRouter.post('/chat/stream', async (req: Request, res: Response) => {
  const controller = new AbortController();
  const reqId = typeof req.body?.requestId === 'string' ? req.body.requestId : undefined;
  const onClose = () => { if (!res.writableEnded) controller.abort(); };
  res.on('close', onClose);

  let streamHeadersFlushed = false;
  const sendEvent = (event: string, data: unknown) => {
    if (!streamHeadersFlushed) {
      streamHeadersFlushed = true;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
    }
    if (!res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const ownerUid = resolveOwnerUid(req);
    const streamSteps = req.body?.streamSteps !== false;
    const result = await executeChatTurn(req.body, controller, ownerUid, req, {
      onStage: (stage, label) => sendEvent('status', { stage, label }),
      onStep: (step) => { if (streamSteps) sendEvent('step', step); },
      onDelta: (delta) => sendEvent('delta', { delta }),
    });
    sendEvent('done', result.payload);
    res.end();
  } catch (err) {
    if (err instanceof QuotaWindowError && !streamHeadersFlushed) {
      res.status(err.status).json({
        code: err.code,
        limitType: err.limitType,
        resetsInText: err.resetsInText,
        resetsInMs: err.resetsInMs,
        requiredPlan: err.requiredPlan,
        canFallbackLow: err.canFallbackLow,
        error: err.message,
      });
      return;
    }
    if ((err instanceof GuestLimitError || err instanceof PlanGuardError) && !streamHeadersFlushed) {
      res.status(err.status).json({
        code: err.code,
        error: err.message,
        ...(err instanceof PlanGuardError ? { requiredPlan: err.requiredPlan } : {}),
      });
      return;
    }
    if (err instanceof QuotaWindowError) {
      sendEvent('error', {
        code: err.code,
        limitType: err.limitType,
        resetsInText: err.resetsInText,
        resetsInMs: err.resetsInMs,
        requiredPlan: err.requiredPlan,
        canFallbackLow: err.canFallbackLow,
        error: err.message,
      });
    } else if (err instanceof PlanGuardError) {
      sendEvent('error', { code: err.code, requiredPlan: err.requiredPlan, error: err.message });
    } else if (err instanceof GuestLimitError) {
      sendEvent('error', { code: err.code, error: err.message });
    } else if ((err as Error).name === 'AbortError') {
      sendEvent('aborted', { aborted: true });
    } else {
      sendEvent('error', { error: err instanceof Error ? err.message : 'Streaming failed' });
    }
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
    const ownerUid = resolveOwnerUid(req);
    const result = await executeChatTurn(req.body, controller, ownerUid, req);
    res.status(201).json(result.payload);
  } catch (err) {
    if (err instanceof QuotaWindowError) {
      res.status(err.status).json({
        code: err.code,
        limitType: err.limitType,
        resetsInText: err.resetsInText,
        resetsInMs: err.resetsInMs,
        requiredPlan: err.requiredPlan,
        canFallbackLow: err.canFallbackLow,
        error: err.message,
      });
      return;
    }
    if (err instanceof PlanGuardError) {
      res.status(err.status).json({ code: err.code, requiredPlan: err.requiredPlan, error: err.message });
      return;
    }
    if (err instanceof GuestLimitError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    if ((err as Error).name === 'AbortError') { res.status(499).json({ aborted: true, message: 'Request aborted by user' }); return; }
    next(err);
  } finally {
    res.off('close', onClose);
    if (reqId) activeControllers.delete(reqId);
  }
});

aiRouter.post('/auto-schedule', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.body?.multiDay) {
      await assertMultiDayScheduleAllowed(req);
    }
    const ownerUid = resolveOwnerUid(req);
    const parsed = autoScheduleSchema.parse(req.body ?? {});
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const targetDate = parsed.dueDate ?? getTodayDate();
    const ctx: AgentExecutionContext = { today: targetDate, ownerUid, profile: buildMergedProfile(setting, parsed), snapshotId: null, executedActions: [] };
    const action = await runTimeBlockSchedule(ctx, { dueDate: targetDate });
    const agentTrace: AgentTraceStep[] = [{ step: 1, phase: 'tool', detail: `reschedule_tasks: ${action.summary}` }];
    const tasks = await prisma.task.findMany({ where: { ownerUid, dueDate: targetDate }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
    if (action.affectedTaskIds.length > 0) emitTasksMutated({ action: 'auto_schedule', executedActions: ctx.executedActions, agentTrace, undoAvailable: Boolean(ctx.snapshotId) }, ownerUid);
    res.json({ tasks, executedActions: ctx.executedActions, agentTrace, undoSnapshotId: ctx.snapshotId });
  } catch (err) {
    if (err instanceof QuotaWindowError) {
      res.status(err.status).json({
        code: err.code,
        limitType: err.limitType,
        resetsInText: err.resetsInText,
        resetsInMs: err.resetsInMs,
        requiredPlan: err.requiredPlan,
        canFallbackLow: err.canFallbackLow,
        error: err.message,
      });
      return;
    }
    if (err instanceof PlanGuardError) {
      res.status(err.status).json({ code: err.code, requiredPlan: err.requiredPlan, error: err.message });
      return;
    }
    next(err);
  }
});

aiRouter.post('/add-plan-tasks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const parsed = addPlanTasksSchema.parse(req.body ?? {});
    await assertTaskCreationAllowed(req, parsed.tasks.length);
    const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const targetDate = parsed.dueDate ?? getTodayDate();
    const ctx: AgentExecutionContext = { today: targetDate, ownerUid, profile: buildMergedProfile(setting, {}), snapshotId: null, executedActions: [] };
    const action = await executeAgentTool('create_tasks', { tasks: parsed.tasks }, ctx);
    const agentTrace: AgentTraceStep[] = [{ step: 1, phase: 'tool', detail: `create_tasks: ${action.summary}` }];
    const tasks = await prisma.task.findMany({ where: { ownerUid, dueDate: targetDate }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
    if (action.affectedTaskIds.length > 0) emitTasksMutated({ action: 'add_plan_tasks', executedActions: ctx.executedActions, agentTrace, undoAvailable: Boolean(ctx.snapshotId) }, ownerUid);
    res.status(201).json({ tasks, executedActions: ctx.executedActions, agentTrace, undoSnapshotId: ctx.snapshotId });
  } catch (err) {
    if (err instanceof QuotaWindowError) {
      res.status(err.status).json({
        code: err.code,
        limitType: err.limitType,
        resetsInText: err.resetsInText,
        resetsInMs: err.resetsInMs,
        requiredPlan: err.requiredPlan,
        canFallbackLow: err.canFallbackLow,
        error: err.message,
      });
      return;
    }
    if (err instanceof PlanGuardError) {
      res.status(err.status).json({ code: err.code, requiredPlan: err.requiredPlan, error: err.message });
      return;
    }
    next(err);
  }
});

aiRouter.patch('/messages/:id/apply-plan', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const msg = await prisma.chatMessage.findUnique({ where: { id } });
    if (!msg) { res.status(404).json({ error: 'Message not found' }); return; }
    if (!msg.sessionId || !(await canAccessChatSession(msg.sessionId, req.verifiedUid))) {
      res.status(403).json({ code: 'ERR_SESSION_FORBIDDEN', error: 'Forbidden: you do not own this message' });
      return;
    }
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

aiRouter.post('/undo', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const result = await restoreLatestSnapshot(ownerUid);
    const agentTrace: AgentTraceStep[] = [{ step: 1, phase: 'undo', detail: result.restored ? `Restored ${result.snapshotId}` : 'No snapshot' }];
    if (result.restored) {
      const latestWithReceipt = await prisma.chatMessage.findFirst({ where: { role: 'assistant', actionReceiptJson: { not: null }, session: { userId: ownerUid } }, orderBy: { createdAt: 'desc' } });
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
      }, ownerUid);
    }
    res.json({ ...result, agentTrace });
  } catch (err) { next(err); }
});

aiRouter.post('/web-audit', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await assertWebAuditAllowed(req);
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ code: 'ERR_INVALID_URL', error: 'Please provide a valid public URL.' });
      return;
    }
    const report = await auditPublicUrl(rawUrl);
    res.json(report);
  } catch (err) {
    if (err instanceof QuotaWindowError) {
      res.status(err.status).json({
        code: err.code,
        limitType: err.limitType,
        resetsInText: err.resetsInText,
        resetsInMs: err.resetsInMs,
        requiredPlan: err.requiredPlan,
        canFallbackLow: err.canFallbackLow,
        error: err.message,
      });
      return;
    }
    if (err instanceof PlanGuardError) {
      res.status(err.status).json({ code: err.code, requiredPlan: err.requiredPlan, error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unable to inspect this URL.';
    if (msg.startsWith('SSRF_BLOCKED:')) {
      res.status(400).json({ code: 'ERR_SSRF_BLOCKED', error: msg });
      return;
    }
    next(err);
  }
});

aiRouter.delete('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    if (sessionId) {
      if (!(await canAccessChatSession(sessionId, req.verifiedUid))) {
        res.status(403).json({ code: 'ERR_SESSION_FORBIDDEN', error: 'Forbidden: you do not own this chat session' });
        return;
      }
      const result = await prisma.chatMessage.deleteMany({ where: { sessionId } });
      await prisma.chatSession.updateMany({ where: { id: sessionId }, data: { title: 'Cuộc trò chuyện mới' } });
      emitAiMessagesCleared(ownerUid);
      res.json({ deletedCount: result.count });
      return;
    }

    const sessionWhere = ownerUid === 'local-guest' ? { OR: [{ userId: ownerUid }, { userId: null }] } : { userId: ownerUid };
    const owned = await prisma.chatSession.findMany({ where: sessionWhere, select: { id: true } });
    const ownedIds = owned.map((s) => s.id);
    const result = ownedIds.length > 0
      ? await prisma.chatMessage.deleteMany({ where: { sessionId: { in: ownedIds } } })
      : { count: 0 };
    emitAiMessagesCleared(ownerUid);
    res.json({ deletedCount: result.count });
  } catch (err) { next(err); }
});
