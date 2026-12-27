import { useCallback, useRef, useState } from 'react';
import { apiFetch, isLocalBackendTarget } from '../lib/api';
import { DEFAULT_USER_SETTING } from '../utils/professionPrompts';
import { applyThemeToDocument } from '../styles/themes';
import { formatMinutes, parseMinutes, parseTaskDurationMinutes, upsertTaskDurationTag } from '../utils/timeScheduleUtils';
import type { RescheduleToastState } from '../components/dashboard/RescheduleUndoToast';
import type { ChatMessage, PlanGateErrorCode, PlanTier, QuotaExhaustedNotice, ReasoningModeId, Task, UserSetting } from '../types/models';
import type { AppliedActionsSummary } from '../utils/agentSseClient';
import { ANALYTICS_EVENTS, trackEvent } from '../utils/analytics';
import { enqueueOutboxItem } from '../utils/offlineOutbox';
import { writeOfflineTasksCache } from '../utils/offlineTaskStore';
import { soundManager } from '../utils/soundManager';
import { recordUserStyleSignal } from '../utils/userStyleLearning';
import { useAgentExecution, type AgentStage } from './useAgentExecution';
import type { PlanTaskCandidate } from '../components/companion/ResearchSourceCard';
import type { CreateCloudTaskInput } from './useFirestoreSync';

export type { AgentStage };

interface CloudController {
  cloudEnabled: boolean;
  updateCloudSettings: (patch: Partial<UserSetting>) => Promise<void>;
  createCloudTask: (payload: CreateCloudTaskInput) => Promise<void>;
  updateCloudTask: (id: string, patch: Partial<Task>) => Promise<void>;
  toggleCloudTask: (task: Task) => Promise<{ isCompleted: boolean; remainingCount: number }>;
  deleteCloudTask: (id: string) => Promise<void>;
  reorderCloudTasks: (nextOrdered: Task[]) => Promise<void>;
}

interface WorkspaceActionsParams {
  cloud: CloudController;
  isAuthenticated?: boolean;
  messages?: ChatMessage[];
  activeSettings: UserSetting;
  activeTasks: Task[];
  activeSessionId?: string | null;
  today: string;
  isConnected: boolean;
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  setSettings?: React.Dispatch<React.SetStateAction<UserSetting | null>>;
  setMessages?: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  syncNow: () => Promise<void>;
  highlightTasks: (ids: string[]) => void;
  onCelebrate: () => void;
  onExpandChat: () => void;
  onSessionActivity?: (sessionId?: string | null, sessionTitle?: string, userMessageText?: string) => void;
  currentPlan?: PlanTier;
  reasoningMode?: ReasoningModeId;
  onPlanGateError?: (code: PlanGateErrorCode, message: string, requiredPlan?: PlanTier) => void;
  onQuotaError?: (notice: QuotaExhaustedNotice) => void;
  onBillingUsed?: () => void;
}

export function useWorkspaceActions({
  cloud,
  isAuthenticated = false,
  messages = [],
  activeSettings,
  activeTasks,
  activeSessionId,
  today,
  isConnected,
  setTasks,
  setSettings,
  setMessages,
  syncNow,
  highlightTasks,
  onCelebrate,
  onExpandChat,
  onSessionActivity,
  currentPlan = 'FREE',
  reasoningMode = 'MEDIUM',
  onPlanGateError,
  onQuotaError,
  onBillingUsed,
}: WorkspaceActionsParams) {
  const applyEffectsRef = useRef<(applied: AppliedActionsSummary) => Promise<void>>(async () => {});
  const [rescheduleToast, setRescheduleToast] = useState<RescheduleToastState | null>(null);
  const rescheduleToastTimerRef = useRef<number | null>(null);

  const dismissRescheduleToast = useCallback(() => {
    if (rescheduleToastTimerRef.current) {
      window.clearTimeout(rescheduleToastTimerRef.current);
      rescheduleToastTimerRef.current = null;
    }
    setRescheduleToast(null);
  }, []);

  const showRescheduleToast = useCallback((next: RescheduleToastState, durationMs = 4000) => {
    if (rescheduleToastTimerRef.current) {
      window.clearTimeout(rescheduleToastTimerRef.current);
    }
    setRescheduleToast(next);
    rescheduleToastTimerRef.current = window.setTimeout(() => {
      rescheduleToastTimerRef.current = null;
      setRescheduleToast(null);
    }, durationMs);
  }, []);

  const agent = useAgentExecution({
    isAuthenticated,
    messages,
    activeSettings,
    activeTasks,
    activeSessionId,
    today,
    isConnected,
    setTasks,
    setMessages,
    syncNow,
    highlightTasks,
    onCelebrate,
    onExpandChat,
    onSessionActivity,
    onApplyServerEffects: (applied) => applyEffectsRef.current(applied),
    currentPlan,
    reasoningMode,
    onPlanGateError,
    onQuotaError,
    onBillingUsed,
  });

  const triggerSuccessSound = useCallback(
    (remainingCount?: number) => {
      onCelebrate();
      if (remainingCount === 0) soundManager.playAllClear();
      else if (activeSettings.aiVibe === 'WARM_COACH') soundManager.playGymFlex();
      else soundManager.playTaskDone();
    },
    [activeSettings.aiVibe, onCelebrate]
  );

  const handleUpdateSettings = useCallback(async (patch: Partial<UserSetting>) => {
    if (patch.theme) applyThemeToDocument(patch.theme, true);
    let mergedNext: UserSetting = { ...activeSettings, ...patch };
    setSettings?.((prev) => {
      mergedNext = { ...(prev ?? DEFAULT_USER_SETTING), ...patch };
      return mergedNext;
    });
    if (!isAuthenticated) {
      try {
        window.localStorage.setItem('pp_guest_settings_v1', JSON.stringify(mergedNext));
      } catch { /* ignore storage quota */ }
    }
    const localLockNext = patch.localOnlyLock ?? activeSettings.localOnlyLock;
    if (isAuthenticated || isLocalBackendTarget()) {
      const res = await apiFetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }).catch(() => null);
      if (res?.ok) {
        const saved = (await res.json().catch(() => null)) as UserSetting | null;
        if (saved) setSettings?.(saved);
      }
    }
    if (cloud.cloudEnabled && !localLockNext) {
      await cloud.updateCloudSettings(patch);
    }
    if ((isAuthenticated || isLocalBackendTarget()) && (!isConnected || patch.localOnlyLock !== undefined)) {
      await syncNow();
    }
  }, [activeSettings, cloud, isAuthenticated, isConnected, setSettings, syncNow]);

  applyEffectsRef.current = async (applied: AppliedActionsSummary) => {
    if (applied.workStartHour && applied.workEndHour) {
      const shiftPatch: Partial<UserSetting> = {
        workStartHour: applied.workStartHour,
        workEndHour: applied.workEndHour,
        ...(applied.energyPeak ? { energyPeak: applied.energyPeak } : {}),
      };
      setSettings?.((prev) => ({ ...(prev ?? DEFAULT_USER_SETTING), ...shiftPatch }));
      if (cloud.cloudEnabled && !activeSettings.localOnlyLock) {
        await cloud.updateCloudSettings(shiftPatch);
      } else {
        await apiFetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(shiftPatch),
        }).catch(() => {});
      }
    }
    if (applied.createdTasks && applied.createdTasks.length > 0) {
      setTasks((prev) => {
        const nextIds = new Set(applied.createdTasks.map((t) => t.id));
        const next = [...prev.filter((t) => !nextIds.has(t.id)), ...applied.createdTasks];
        writeOfflineTasksCache(next);
        return next;
      });
      highlightTasks(applied.createdTasks.map((t) => t.id));
      if (cloud.cloudEnabled && !activeSettings.localOnlyLock) {
        for (const t of applied.createdTasks) {
          const dup = activeTasks.some(
            (ex) => ex.title.trim().toLowerCase() === t.title.trim().toLowerCase() && ex.dueDate === t.dueDate && (ex.dueTime ?? '') === (t.dueTime ?? '')
          );
          if (!dup) {
            await cloud.createCloudTask({
              title: t.title,
              description: t.description ?? null,
              category: t.category,
              priority: t.priority,
              dueDate: t.dueDate,
              dueTime: t.dueTime ?? null,
              isImportantDay: t.isImportantDay,
              repeatType: t.repeatType,
            });
          }
        }
      }
    }
  };

  const handleCreateTask = useCallback(async (payload: CreateCloudTaskInput) => {
    recordUserStyleSignal(payload.category, false, activeSettings);
    if (cloud.cloudEnabled) return cloud.createCloudTask(payload);
    const nowIso = new Date().toISOString();
    const tempId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticTask: Task = {
      id: tempId,
      title: payload.title,
      description: payload.description ?? null,
      category: payload.category,
      priority: payload.priority,
      dueDate: payload.dueDate,
      dueTime: payload.dueTime ?? null,
      isCompleted: false,
      completedAt: null,
      reminderAt: null,
      isNotified: false,
      isImportantDay: payload.isImportantDay ?? false,
      repeatType: payload.repeatType ?? 'NONE',
      orderIndex: activeTasks.length,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setTasks((prev) => {
      const next = [...prev, optimisticTask];
      writeOfflineTasksCache(next);
      return next;
    });
    if (!isAuthenticated && !isLocalBackendTarget()) {
      return;
    }
    try {
      const res = await apiFetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          const errBody = (await res.json().catch(() => ({}))) as { code?: string; error?: string; requiredPlan?: PlanTier };
          setTasks((prev) => {
            const rolled = prev.filter((t) => t.id !== tempId);
            writeOfflineTasksCache(rolled);
            return rolled;
          });
          if (errBody.code === 'TASK_LIMIT_REACHED' || errBody.code === 'PLAN_LIMIT_REACHED') {
            onPlanGateError?.(errBody.code, errBody.error || 'Đã đạt giới hạn gói hiện tại.', errBody.requiredPlan);
          }
          return;
        }
        throw new Error('offline-fallback');
      }
      const created = (await res.json()) as Task;
      setTasks((prev) => {
        const replaced = prev.map((t) => (t.id === tempId ? created : t));
        writeOfflineTasksCache(replaced);
        return replaced;
      });
    } catch {
      enqueueOutboxItem({ id: tempId, kind: 'task_op', op: { type: 'create', tempId, payload }, createdAt: nowIso });
    }
  }, [activeSettings, activeTasks.length, cloud, setTasks]);

  const handleEditSave = useCallback(async (id: string, patch: Partial<Task>) => {
    if (cloud.cloudEnabled) return cloud.updateCloudTask(id, patch);
    const prevSnapshot = activeTasks;
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t));
      writeOfflineTasksCache(next);
      return next;
    });
    if (!isAuthenticated && !isLocalBackendTarget()) {
      return;
    }
    try {
      if (id.startsWith('local-') || id.startsWith('ai-local-')) throw new Error('local-only');
      const res = await apiFetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          setTasks(prevSnapshot);
          writeOfflineTasksCache(prevSnapshot);
          return;
        }
        throw new Error('offline-fallback');
      }
    } catch {
      enqueueOutboxItem({ id: `upd-${id}-${Date.now()}`, kind: 'task_op', op: { type: 'update', id, patch }, createdAt: new Date().toISOString() });
    }
  }, [activeTasks, cloud, setTasks]);

  const handleRescheduleTaskTime = useCallback(
    async (task: Task, nextDueTime: string, nextDurationMin: number, skipUndoToast = false) => {
      const prevTask = { ...task };
      const prevSnapshot = activeTasks;
      const startMin = parseMinutes(nextDueTime) ?? 540;
      const nextEndTime = formatMinutes(startMin + nextDurationMin);
      const nextDescription = upsertTaskDurationTag(task.description, nextDurationMin);
      const nowIso = new Date().toISOString();

      setTasks((prev) => {
        const next = prev.map((t) =>
          t.id === task.id
            ? { ...t, dueTime: nextDueTime, description: nextDescription, updatedAt: nowIso }
            : t
        );
        writeOfflineTasksCache(next);
        return next;
      });
      highlightTasks([task.id]);

      if (!skipUndoToast) {
        const prevDur = parseTaskDurationMinutes(prevTask, nextDurationMin);
        showRescheduleToast(
          {
            id: `undo-${task.id}-${Date.now()}`,
            variant: 'undo',
            message: `Đã dời ${task.title} sang ${nextDueTime} – ${nextEndTime}`,
            onUndo: () => {
              if (prevTask.dueTime) {
                void handleRescheduleTaskTime(
                  { ...task, dueTime: nextDueTime, description: nextDescription },
                  prevTask.dueTime,
                  prevDur,
                  true
                );
              } else {
                void handleEditSave(task.id, { dueTime: null, description: prevTask.description });
              }
            },
          },
          4000
        );
      }

      try {
        if (cloud.cloudEnabled) {
          await cloud.updateCloudTask(task.id, {
            dueTime: nextDueTime,
            description: nextDescription,
          });
          return;
        }
        if (!isAuthenticated && !isLocalBackendTarget()) {
          return;
        }
        if (task.id.startsWith('local-') || task.id.startsWith('ai-local-')) return;
        const res = await apiFetch(`/api/tasks/${task.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dueTime: nextDueTime,
            startTime: nextDueTime,
            endTime: nextEndTime,
            durationMinutes: nextDurationMin,
            description: nextDescription,
          }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      } catch {
        setTasks(prevSnapshot);
        writeOfflineTasksCache(prevSnapshot);
        showRescheduleToast(
          {
            id: `err-${task.id}-${Date.now()}`,
            variant: 'error',
            message: 'Không thể lưu khung giờ mới, đã khôi phục giờ cũ.',
          },
          4000
        );
      }
    },
    [activeTasks, cloud, handleEditSave, highlightTasks, isAuthenticated, setTasks, showRescheduleToast]
  );

  const handleToggleTask = useCallback(async (task: Task) => {
    if (!task.isCompleted) recordUserStyleSignal(task.category, true, activeSettings);
    if (cloud.cloudEnabled) {
      const result = await cloud.toggleCloudTask(task);
      if (result.isCompleted) triggerSuccessSound(result.remainingCount);
      return;
    }
    const nextCompleted = !task.isCompleted;
    const prevSnapshot = activeTasks;
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === task.id ? { ...t, isCompleted: nextCompleted } : t));
      writeOfflineTasksCache(next);
      return next;
    });
    if (nextCompleted) triggerSuccessSound(Math.max(0, activeTasks.filter((t) => !t.isCompleted && t.id !== task.id).length));
    if (!isAuthenticated && !isLocalBackendTarget()) return;
    try {
      if (task.id.startsWith('local-') || task.id.startsWith('ai-local-')) throw new Error('local-only');
      const res = await apiFetch(`/api/tasks/${task.id}/toggle`, { method: 'PATCH' });
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          setTasks(prevSnapshot);
          writeOfflineTasksCache(prevSnapshot);
          return;
        }
        throw new Error('offline-fallback');
      }
    } catch {
      enqueueOutboxItem({ id: `tgl-${task.id}-${Date.now()}`, kind: 'task_op', op: { type: 'toggle', id: task.id }, createdAt: new Date().toISOString() });
    }
  }, [activeSettings, activeTasks, cloud, setTasks, triggerSuccessSound]);

  const handleToggleImportant = useCallback(async (task: Task) => {
    if (cloud.cloudEnabled) return cloud.updateCloudTask(task.id, { isImportantDay: !task.isImportantDay });
    await handleEditSave(task.id, { isImportantDay: !task.isImportantDay });
  }, [cloud, handleEditSave]);

  const handleDeleteTask = useCallback(async (id: string) => {
    if (cloud.cloudEnabled) return cloud.deleteCloudTask(id);
    const prevSnapshot = activeTasks;
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      writeOfflineTasksCache(next);
      return next;
    });
    if (!isAuthenticated && !isLocalBackendTarget()) return;
    try {
      if (id.startsWith('local-') || id.startsWith('ai-local-')) throw new Error('local-only');
      const res = await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          setTasks(prevSnapshot);
          writeOfflineTasksCache(prevSnapshot);
          return;
        }
        throw new Error('offline-fallback');
      }
    } catch {
      enqueueOutboxItem({ id: `del-${id}-${Date.now()}`, kind: 'task_op', op: { type: 'delete', id }, createdAt: new Date().toISOString() });
    }
  }, [activeTasks, cloud, setTasks]);

  const handleReorderTasks = useCallback(async (nextOrdered: Task[]) => {
    if (cloud.cloudEnabled) return cloud.reorderCloudTasks(nextOrdered);
    setTasks(nextOrdered);
    writeOfflineTasksCache(nextOrdered);
    if (!isAuthenticated && !isLocalBackendTarget()) return;
    await apiFetch('/api/tasks/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: nextOrdered.map((t) => t.id) }),
    });
  }, [cloud, isAuthenticated, setTasks]);

  const handleBatchAddPlanTasks = useCallback(async (planTasks: PlanTaskCandidate[], messageId?: string) => {
    if (cloud.cloudEnabled) {
      const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      for (const t of planTasks) {
        const needle = fold(t.title);
        const existing = t.action === 'reschedule'
          ? activeTasks.find((cur) => !cur.isCompleted && cur.dueDate === today && (fold(cur.title).includes(needle) || needle.includes(fold(cur.title))))
          : undefined;
        if (existing) {
          await cloud.updateCloudTask(existing.id, { dueTime: t.scheduledTime ?? existing.dueTime, priority: t.priority ?? existing.priority });
        } else {
          await cloud.createCloudTask({
            title: t.title,
            description: t.durationMinutes ? `[${t.durationMinutes}p]` : null,
            category: t.category ?? 'WORK',
            priority: t.priority ?? 'MEDIUM',
            dueDate: today,
            dueTime: t.scheduledTime ?? null,
            isImportantDay: false,
            repeatType: 'NONE',
          });
        }
      }
      await agent.markMessagePlanApplied(messageId);
      trackEvent(ANALYTICS_EVENTS.PLAN_TASKS_BATCH_ADDED, { count: planTasks.length, cloud: true });
      return;
    }
    await agent.handleBatchAddPlanTasks(planTasks, messageId);
  }, [activeTasks, agent, cloud, today]);

  const handleReschedulePendingToTomorrow = useCallback(async (tomorrowDate: string) => {
    const pending = activeTasks.filter((t) => !t.isCompleted && t.dueDate <= today);
    for (const t of pending) {
      if (cloud.cloudEnabled) {
        await cloud.updateCloudTask(t.id, { dueDate: tomorrowDate });
      } else {
        await apiFetch(`/api/tasks/${t.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dueDate: tomorrowDate }),
        });
      }
    }
    if (!cloud.cloudEnabled && !isConnected) await syncNow();
    trackEvent(ANALYTICS_EVENTS.DAILY_RITUAL_COMPLETED, { moved_count: pending.length });
    return pending.length;
  }, [activeTasks, cloud, isConnected, syncNow, today]);

  return {
    schedulingAi: agent.isAgentExecuting,
    ...agent,
    rescheduleToast,
    dismissRescheduleToast,
    handleRescheduleTaskTime,
    handleBatchAddPlanTasks,
    handleReschedulePendingToTomorrow,
    handleUpdateSettings,
    handleCreateTask,
    handleEditSave,
    handleToggleTask,
    handleToggleImportant,
    handleDeleteTask,
    handleReorderTasks,
  };
}
