import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { AgentReceipt, AgentTraceStep, AiProviderStatusMap, ExecutedAction, ParsedAttachment, Task, UserSetting } from '../types/models';

export type AgentStage = 0 | 1 | 2 | 3;

interface UseAgentExecutionParams {
  activeSettings: UserSetting;
  activeTasks: Task[];
  activeSessionId?: string | null;
  today: string;
  isConnected: boolean;
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  syncNow: () => Promise<void>;
  highlightTasks: (ids: string[]) => void;
  onCelebrate: () => void;
  onExpandChat: () => void;
  onSessionActivity?: (sessionId?: string | null) => void;
}

function pickAiProfile(s: UserSetting) {
  return {
    profession: s.profession, customRoleTitle: s.customRoleTitle, companionName: s.companionName,
    companionPersona: s.companionPersona, userAddressing: s.userAddressing, energyPeak: s.energyPeak,
    breakPreference: s.breakPreference, planningStyle: s.planningStyle, topPriorities: s.topPriorities,
    dailyBriefingNote: s.dailyBriefingNote, aiProvider: s.aiProvider, localAiUrl: s.localAiUrl,
    localAiModel: s.localAiModel, workStartHour: s.workStartHour, workEndHour: s.workEndHour, dailyFocusGoal: s.dailyFocusGoal,
  };
}

export function useAgentExecution({
  activeSettings,
  activeTasks,
  activeSessionId,
  today,
  setTasks,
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

  const recordReceipt = useCallback((id: string, actions: ExecutedAction[], trace: AgentTraceStep[], undoId?: string | null, providerUsed?: string, modelUsed?: string) => {
    if (actions.length === 0) return;
    highlightTasks(actions.flatMap((a) => a.affectedTaskIds));
    setLatestReceipt({
      id: undoId ?? id,
      executedActions: actions,
      agentTrace: trace,
      undoAvailable: Boolean(undoId),
      providerUsed,
      modelUsed,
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
      await runLockedAgent(async (requestId, signal) => {
        const res = await apiFetch('/api/ai/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            message,
            requestId,
            sessionId: activeSessionId ?? undefined,
            regenerate: opts?.regenerate,
            replaceMessageId: opts?.replaceMessageId,
            replaceFromMessageId: opts?.replaceFromMessageId,
            attachmentContext,
            attachmentMeta,
            ...pickAiProfile(activeSettings),
            ...(includeTasks ? { tasksSnapshot: activeTasks.filter((t) => t.dueDate <= today).slice(0, 30) } : {}),
          }),
        });

        let returnedSessionId = activeSessionId;
        if (res.ok && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = '';
          let eventName = 'message';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split('\n');
            buf = lines.pop() ?? '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('event:')) { eventName = trimmed.slice(6).trim(); continue; }
              if (!trimmed.startsWith('data:')) continue;
              try {
                const payload = JSON.parse(trimmed.slice(5).trim()) as Record<string, unknown>;
                if (eventName === 'status' && typeof payload.stage === 'number') {
                  setAgentStage(payload.stage as AgentStage);
                } else if (eventName === 'delta' && typeof payload.delta === 'string') {
                  setStreamingText((prev) => prev + payload.delta);
                } else if (eventName === 'done') {
                  returnedSessionId = (payload.sessionId as string | undefined) ?? activeSessionId;
                  if (Array.isArray(payload.followUpChips)) {
                    setFollowUpChips(payload.followUpChips.map(String).slice(0, 2));
                  }
                  recordReceipt(
                    requestId,
                    (payload.executedActions as ExecutedAction[]) ?? [],
                    (payload.agentTrace as AgentTraceStep[]) ?? [],
                    payload.undoSnapshotId as string | null | undefined,
                    payload.providerUsed as string | undefined,
                    payload.modelUsed as string | undefined
                  );
                }
              } catch {
                // ignore malformed SSE chunks
              }
            }
          }
        }
        setAgentStage(3);
        await syncNow();
        onSessionActivity?.(returnedSessionId);
      });
    },
    [activeSessionId, activeSettings, activeTasks, onSessionActivity, recordReceipt, runLockedAgent, syncNow, today]
  );

  const handleAiScheduleToday = useCallback(async () => {
    onExpandChat();
    await runLockedAgent(async (reqId, signal) => {
      const res = await apiFetch('/api/ai/auto-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          dueDate: today,
          profession: activeSettings.profession,
          customRoleTitle: activeSettings.customRoleTitle,
          energyPeak: activeSettings.energyPeak,
          breakPreference: activeSettings.breakPreference,
          planningStyle: activeSettings.planningStyle,
          dailyBriefingNote: activeSettings.dailyBriefingNote,
          workStartHour: activeSettings.workStartHour,
          workEndHour: activeSettings.workEndHour,
          dailyFocusGoal: activeSettings.dailyFocusGoal,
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

  return {
    isAgentExecuting,
    agentStage,
    streamingText,
    followUpChips,
    latestReceipt,
    setLatestReceipt,
    providerStatus,
    refreshProviderStatus,
    handleSendMessage: (msg: string, attachment?: ParsedAttachment | null) => handleSendMessage(msg, false, { attachment }),
    handleRegenerateMessage,
    handleEditAndResend,
    handleAiScheduleToday,
    handleAbortAgent,
    handleUndoAgent,
    handleClearMessages,
  };
}
