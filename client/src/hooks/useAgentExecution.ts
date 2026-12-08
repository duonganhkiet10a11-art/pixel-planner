import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { AgentReceipt, AgentTraceStep, AiProviderStatusMap, ExecutedAction, Task, UserSetting } from '../types/models';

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

export function useAgentExecution({
  activeSettings,
  activeTasks,
  activeSessionId,
  today,
  isConnected: _isConnected,
  setTasks,
  syncNow,
  highlightTasks,
  onCelebrate,
  onExpandChat,
  onSessionActivity,
}: UseAgentExecutionParams) {
  const [isAgentExecuting, setIsAgentExecuting] = useState(false);
  const [agentStage, setAgentStage] = useState<AgentStage>(0);
  const [latestReceipt, setLatestReceipt] = useState<AgentReceipt | null>(null);
  const [providerStatus, setProviderStatus] = useState<AiProviderStatusMap>({
    gemini: { connected: false },
    freellmapi: { connected: false },
    ollama: { connected: false },
  });
  const abortCtrlRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<string | null>(null);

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
    const t2 = window.setTimeout(() => setAgentStage((s) => (s === 1 ? 2 : s)), 450);
    try {
      await fn(reqId, ctrl.signal);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') throw err;
    } finally {
      window.clearTimeout(t2);
      abortCtrlRef.current = null;
      requestIdRef.current = null;
      setAgentStage(0);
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
      opts?: { regenerate?: boolean; replaceMessageId?: string }
    ) => {
      await runLockedAgent(async (requestId, signal) => {
        const res = await apiFetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            message,
            requestId,
            sessionId: activeSessionId ?? undefined,
            regenerate: opts?.regenerate,
            replaceMessageId: opts?.replaceMessageId,
            profession: activeSettings.profession,
            customRoleTitle: activeSettings.customRoleTitle,
            companionName: activeSettings.companionName,
            companionPersona: activeSettings.companionPersona,
            userAddressing: activeSettings.userAddressing,
            energyPeak: activeSettings.energyPeak,
            breakPreference: activeSettings.breakPreference,
            planningStyle: activeSettings.planningStyle,
            topPriorities: activeSettings.topPriorities,
            dailyBriefingNote: activeSettings.dailyBriefingNote,
            aiProvider: activeSettings.aiProvider,
            localAiUrl: activeSettings.localAiUrl,
            localAiModel: activeSettings.localAiModel,
            workStartHour: activeSettings.workStartHour,
            workEndHour: activeSettings.workEndHour,
            dailyFocusGoal: activeSettings.dailyFocusGoal,
            ...(includeTasks ? { tasksSnapshot: activeTasks.filter((t) => t.dueDate <= today).slice(0, 30) } : {}),
          }),
        });
        setAgentStage(3);
        let returnedSessionId = activeSessionId;
        if (res.ok) {
          const data = (await res.json()) as {
            sessionId?: string;
            executedActions?: ExecutedAction[];
            agentTrace?: AgentTraceStep[];
            undoSnapshotId?: string | null;
            providerUsed?: string;
            modelUsed?: string;
          };
          returnedSessionId = data.sessionId ?? activeSessionId;
          recordReceipt(requestId, data.executedActions ?? [], data.agentTrace ?? [], data.undoSnapshotId, data.providerUsed, data.modelUsed);
        }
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
    await syncNow();
    onSessionActivity?.(activeSessionId);
  }, [activeSessionId, onSessionActivity, syncNow]);

  const handleRegenerateMessage = useCallback(
    async (assistantMessageId: string, promptContent: string) => {
      await handleSendMessage(promptContent, false, {
        regenerate: true,
        replaceMessageId: assistantMessageId,
      });
    },
    [handleSendMessage]
  );

  return {
    isAgentExecuting,
    agentStage,
    latestReceipt,
    setLatestReceipt,
    providerStatus,
    refreshProviderStatus,
    handleSendMessage: (msg: string) => handleSendMessage(msg, false),
    handleRegenerateMessage,
    handleAiScheduleToday,
    handleAbortAgent,
    handleUndoAgent,
    handleClearMessages,
  };
}
