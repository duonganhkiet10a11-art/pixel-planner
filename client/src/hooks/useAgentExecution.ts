import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import { readApiError } from '../lib/apiErrors';
import type { AgentReceipt, ChatMessage, AgentTraceStep, AiProviderStatusMap, ExecutedAction, ParsedAttachment, Task, UserSetting, WebSourceMeta } from '../types/models';
import { addPlanTasksViaApi, consumeAgentSseStream, markPlanMessageApplied, pickAiProfile, readStoredAppliedPlanIds } from '../utils/agentSseClient';
import { ANALYTICS_EVENTS, trackEvent } from '../utils/analytics';
import type { PlanTaskCandidate } from '../components/companion/ResearchSourceCard';

export type AgentStage = 0 | 1 | 2 | 3;

interface UseAgentExecutionParams {
  activeSettings: UserSetting;
  activeTasks: Task[];
  activeSessionId?: string | null;
  today: string;
  isConnected: boolean;
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  setMessages?: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  syncNow: () => Promise<void>;
  highlightTasks: (ids: string[]) => void;
  onCelebrate: () => void;
  onExpandChat: () => void;
  onSessionActivity?: (sessionId?: string | null) => void;
}

export function useAgentExecution({
  activeSettings,
  activeTasks,
  activeSessionId,
  today,
  setTasks,
  setMessages,
  syncNow,
  highlightTasks,
  onCelebrate,
  onExpandChat,
  onSessionActivity,
}: UseAgentExecutionParams) {
  const [isAgentExecuting, setIsAgentExecuting] = useState(false);
  const [agentStage, setAgentStage] = useState<AgentStage>(0);
  const [streamingText, setStreamingText] = useState('');
  const [followUpChips, setFollowUpChips] = useState<string[]>([]);
  const [latestReceipt, setLatestReceipt] = useState<AgentReceipt | null>(null);
  const [pendingSchedule, setPendingSchedule] = useState<{ messageId?: string; tasks: PlanTaskCandidate[] } | null>(null);
  const [appliedPlanIds, setAppliedPlanIds] = useState<Record<string, boolean>>(() => readStoredAppliedPlanIds());
  const [providerStatus, setProviderStatus] = useState<AiProviderStatusMap>({
    gemini: { connected: false },
    freellmapi: { connected: false },
    ollama: { connected: false },
  });
  const abortCtrlRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<string | null>(null);
  const lastAttachmentRef = useRef<{ sessionId: string | null; extractedContext: string; fileName: string } | null>(null);

  useEffect(() => {
    if (lastAttachmentRef.current && lastAttachmentRef.current.sessionId !== (activeSessionId ?? null)) {
      lastAttachmentRef.current = null;
    }
  }, [activeSessionId]);

  const refreshProviderStatus = useCallback(async () => {
    try {
      const res = await apiFetch('/api/settings/ai-provider-status');
      if (res.ok) setProviderStatus((await res.json()) as AiProviderStatusMap);
    } catch {
      // keep previous status
    }
  }, []);

  useEffect(() => {
    void refreshProviderStatus();
  }, [activeSettings.aiProvider, activeSettings.localAiUrl, refreshProviderStatus]);

  const runLockedAgent = useCallback(async (fn: (reqId: string, signal: AbortSignal) => Promise<void>) => {
    if (isAgentExecuting) return;
    const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    requestIdRef.current = reqId;
    setIsAgentExecuting(true);
    setAgentStage(1);
    setStreamingText('');
    try {
      await fn(reqId, ctrl.signal);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') throw err;
    } finally {
      abortCtrlRef.current = null;
      requestIdRef.current = null;
      setAgentStage(0);
      setStreamingText('');
      setIsAgentExecuting(false);
    }
  }, [isAgentExecuting]);

  const recordReceipt = useCallback((id: string, actions: ExecutedAction[], trace: AgentTraceStep[], undoId?: string | null, providerUsed?: string, modelUsed?: string, sources?: WebSourceMeta[]) => {
    if (actions.length === 0) return;
    highlightTasks(actions.flatMap((a) => a.affectedTaskIds));
    setLatestReceipt({
      id: undoId ?? id,
      executedActions: actions,
      agentTrace: trace,
      undoAvailable: Boolean(undoId),
      providerUsed,
      modelUsed,
      sources,
      timestamp: new Date().toISOString(),
    });
    onCelebrate();
  }, [highlightTasks, onCelebrate]);

  const handleSendMessage = useCallback(
    async (
      message: string,
      includeTasks = false,
      opts?: { regenerate?: boolean; replaceMessageId?: string; replaceFromMessageId?: string; attachment?: ParsedAttachment | null }
    ) => {
      const freshAttachment = opts?.attachment ?? null;
      const shouldReuseFile = !freshAttachment && /\b(file|tài liệu|bảng tính|excel|word)\b/i.test(message) && lastAttachmentRef.current;
      const attachmentContext = freshAttachment?.extractedContext ?? (shouldReuseFile ? shouldReuseFile.extractedContext : undefined);
      const attachmentMeta = freshAttachment
        ? { fileName: freshAttachment.fileName, fileType: freshAttachment.fileType, fileSize: freshAttachment.fileSize, sheetCount: freshAttachment.sheetCount, previewSummary: freshAttachment.previewSummary }
        : undefined;
      if (freshAttachment) {
        lastAttachmentRef.current = { sessionId: activeSessionId ?? null, extractedContext: freshAttachment.extractedContext, fileName: freshAttachment.fileName };
      }
      const hasUrl = /https?:\/\/\S+/i.test(message);
      // Immediately clear any staged proposal from previous turns before sending a new prompt
      setPendingSchedule(null);
      trackEvent(ANALYTICS_EVENTS.CHAT_MESSAGE_SENT, { has_attachment: Boolean(freshAttachment), has_url: hasUrl, provider: activeSettings.aiProvider });
      if (hasUrl || freshAttachment) {
        trackEvent(ANALYTICS_EVENTS.URL_OR_DOC_RESEARCHED, { has_url: hasUrl, attachment_type: freshAttachment?.fileType ?? null });
      }
      // Optimistic UI: show the user's bubble immediately, before the AI answers.
      const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      if (setMessages && !opts?.regenerate && !opts?.replaceFromMessageId) {
        setMessages((prev) => [...prev, {
          id: optimisticId, sessionId: activeSessionId ?? null, role: 'user', content: message,
          vibe: activeSettings.aiVibe, triggerType: 'CHAT', createdAt: new Date().toISOString(),
        }]);
      }
      await runLockedAgent(async (requestId, signal) => {
        const res = await apiFetch('/api/ai/chat/stream', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
          body: JSON.stringify({
            message, requestId, sessionId: activeSessionId ?? undefined,
            regenerate: opts?.regenerate, replaceMessageId: opts?.replaceMessageId, replaceFromMessageId: opts?.replaceFromMessageId,
            attachmentContext, attachmentMeta, ...pickAiProfile(activeSettings),
            ...(includeTasks ? { tasksSnapshot: activeTasks.filter((t) => t.dueDate <= today).slice(0, 30) } : {}),
          }),
        });

        if (!res.ok) {
          setMessages?.((prev) => prev.filter((m) => m.id !== optimisticId));
          throw new Error(await readApiError(res, 'Không gửi được tin nhắn. Vui lòng thử lại.'));
        }
        let returnedSessionId = activeSessionId;
        if (res.ok && res.body) {
          await consumeAgentSseStream(res, {
            onStage: (stage) => setAgentStage(stage),
            onDelta: (delta) => setStreamingText((prev) => prev + delta),
            onDone: (payload) => {
              returnedSessionId = payload.sessionId ?? activeSessionId;
              if (payload.followUpChips) setFollowUpChips(payload.followUpChips);
              setPendingSchedule(payload.intent === 'schedule_action' && payload.proposedTasks?.length ? { tasks: payload.proposedTasks } : null);
              recordReceipt(requestId, payload.executedActions, payload.agentTrace, payload.undoSnapshotId, payload.providerUsed, payload.modelUsed, payload.sources);
            },
          });
        }
        setAgentStage(3);
        await syncNow();
        onSessionActivity?.(returnedSessionId);
      });
    },
    [activeSessionId, activeSettings, activeTasks, onSessionActivity, recordReceipt, runLockedAgent, setMessages, syncNow, today]
  );

  const handleAiScheduleToday = useCallback(async () => {
    onExpandChat();
    await runLockedAgent(async (reqId, signal) => {
      const res = await apiFetch('/api/ai/auto-schedule', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
        body: JSON.stringify({
          dueDate: today, profession: activeSettings.profession, customRoleTitle: activeSettings.customRoleTitle,
          energyPeak: activeSettings.energyPeak, breakPreference: activeSettings.breakPreference, planningStyle: activeSettings.planningStyle,
          dailyBriefingNote: activeSettings.dailyBriefingNote, workStartHour: activeSettings.workStartHour, workEndHour: activeSettings.workEndHour, dailyFocusGoal: activeSettings.dailyFocusGoal,
        }),
      });
      setAgentStage(3);
      if (res.ok) {
        const data = (await res.json()) as { tasks?: Task[]; executedActions?: ExecutedAction[]; agentTrace?: AgentTraceStep[]; undoSnapshotId?: string | null };
        if (data.tasks) setTasks((prev) => [...prev.filter((t) => t.dueDate !== today), ...data.tasks!]);
        recordReceipt(reqId, data.executedActions ?? [], data.agentTrace ?? [], data.undoSnapshotId);
      }
      await syncNow();
    });
  }, [activeSettings, onExpandChat, recordReceipt, runLockedAgent, setTasks, syncNow, today]);

  const handleAbortAgent = useCallback(async () => {
    const reqId = requestIdRef.current;
    abortCtrlRef.current?.abort();
    abortCtrlRef.current = null;
    requestIdRef.current = null;
    setAgentStage(0);
    setStreamingText('');
    setIsAgentExecuting(false);
    if (reqId) {
      await apiFetch('/api/ai/abort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: reqId }),
      }).catch(() => {});
    }
  }, []);

  const handleUndoAgent = useCallback(async () => {
    if (isAgentExecuting) return;
    setIsAgentExecuting(true);
    setAgentStage(3);
    try {
      const res = await apiFetch('/api/ai/undo', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as { restored?: boolean; tasks?: Task[] };
        if (data.restored && data.tasks) setTasks(data.tasks);
        setLatestReceipt((prev) => (prev ? { ...prev, undoAvailable: false } : null));
        await syncNow();
      }
    } finally {
      setAgentStage(0);
      setIsAgentExecuting(false);
    }
  }, [isAgentExecuting, setTasks, syncNow]);

  const handleClearMessages = useCallback(async () => {
    const query = activeSessionId ? `?sessionId=${encodeURIComponent(activeSessionId)}` : '';
    await apiFetch(`/api/ai/messages${query}`, { method: 'DELETE' });
    setPendingSchedule(null);
    setLatestReceipt(null);
    setFollowUpChips([]);
    await syncNow();
    onSessionActivity?.(activeSessionId);
  }, [activeSessionId, onSessionActivity, syncNow]);

  const handleRegenerateMessage = useCallback(
    async (assistantMessageId: string, promptContent: string) => {
      await handleSendMessage(promptContent, false, { regenerate: true, replaceMessageId: assistantMessageId });
    },
    [handleSendMessage]
  );

  const handleEditAndResend = useCallback(
    async (userMessageId: string, nextContent: string) => {
      await handleSendMessage(nextContent, false, { replaceFromMessageId: userMessageId });
    },
    [handleSendMessage]
  );

  const markMessagePlanApplied = useCallback(async (messageId?: string) => {
    if (!messageId) return;
    setAppliedPlanIds((prev) => ({ ...prev, [messageId]: true }));
    await markPlanMessageApplied(messageId);
  }, []);

  const handleBatchAddPlanTasks = useCallback(async (planTasks: PlanTaskCandidate[], messageId?: string) => {
    if (planTasks.length === 0) return;
    await runLockedAgent(async (reqId, signal) => {
      const data = await addPlanTasksViaApi(today, planTasks, signal);
      setAgentStage(3);
      if (data) {
        if (data.tasks) setTasks((prev) => [...prev.filter((t) => t.dueDate !== today), ...data.tasks!]);
        recordReceipt(reqId, data.executedActions ?? [], data.agentTrace ?? [], data.undoSnapshotId);
        await markMessagePlanApplied(messageId);
        setPendingSchedule(null);
        trackEvent(ANALYTICS_EVENTS.PLAN_TASKS_BATCH_ADDED, { count: planTasks.length });
      }
      await syncNow();
    });
  }, [markMessagePlanApplied, recordReceipt, runLockedAgent, setTasks, syncNow, today]);

  return {
    isAgentExecuting,
    agentStage,
    streamingText,
    followUpChips,
    latestReceipt,
    pendingSchedule,
    appliedPlanIds,
    markMessagePlanApplied,
    setLatestReceipt,
    providerStatus,
    refreshProviderStatus,
    handleSendMessage: (msg: string, attachment?: ParsedAttachment | null) => handleSendMessage(msg, activeTasks.length > 0, { attachment }),
    handleRegenerateMessage,
    handleEditAndResend,
    handleAiScheduleToday,
    handleBatchAddPlanTasks,
    handleAbortAgent,
    handleUndoAgent,
    handleClearMessages,
  };
}
