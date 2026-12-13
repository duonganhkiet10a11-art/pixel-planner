import { useCallback } from 'react';
import { apiFetch } from '../lib/api';
import { applyThemeToDocument } from '../styles/themes';
import type { ChatMessage, Task, UserSetting } from '../types/models';
import { ANALYTICS_EVENTS, trackEvent } from '../utils/analytics';
import { enqueueOfflineTaskOp, writeOfflineTasksCache } from '../utils/offlineTaskStore';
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

export function useWorkspaceActions({
  cloud,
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
}: WorkspaceActionsParams) {
  const agent = useAgentExecution({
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
    if (patch.theme) applyThemeToDocument(patch.theme);
    const localLockNext = patch.localOnlyLock ?? activeSettings.localOnlyLock;
    await apiFetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (cloud.cloudEnabled && !localLockNext) {
      await cloud.updateCloudSettings(patch);
    }
    if (!isConnected || patch.localOnlyLock !== undefined) await syncNow();
  }, [activeSettings.localOnlyLock, cloud, isConnected, syncNow]);

  const handleCreateTask = useCallback(async (payload: CreateCloudTaskInput) => {
    recordUserStyleSignal(payload.category, false, activeSettings);
    if (cloud.cloudEnabled) return cloud.createCloudTask(payload);
    try {
      const res = await apiFetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('offline-fallback');
      if (!isConnected) await syncNow();
    } catch {
      const nowIso = new Date().toISOString();
      const tempId = `local-${Date.now()}`;
      const localTask: Task = {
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
        const next = [...prev, localTask];
        writeOfflineTasksCache(next);
        return next;
      });
      enqueueOfflineTaskOp({ type: 'create', tempId, payload });
    }
  }, [activeTasks.length, cloud, isConnected, setTasks, syncNow]);

  const handleEditSave = useCallback(async (id: string, patch: Partial<Task>) => {
    if (cloud.cloudEnabled) return cloud.updateCloudTask(id, patch);
    try {
      if (id.startsWith('local-')) throw new Error('local-only');
      const res = await apiFetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('offline-fallback');
      if (!isConnected) await syncNow();
    } catch {
      setTasks((prev) => {
        const next = prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t));
        writeOfflineTasksCache(next);
        return next;
      });
      enqueueOfflineTaskOp({ type: 'update', id, patch });
    }
  }, [cloud, isConnected, setTasks, syncNow]);

  const handleToggleTask = useCallback(async (task: Task) => {
    if (!task.isCompleted) recordUserStyleSignal(task.category, true, activeSettings);
    if (cloud.cloudEnabled) {
      const result = await cloud.toggleCloudTask(task);
      if (result.isCompleted) triggerSuccessSound(result.remainingCount);
      return;
    }
    try {
      if (task.id.startsWith('local-')) throw new Error('local-only');
      const res = await apiFetch(`/api/tasks/${task.id}/toggle`, { method: 'PATCH' });
      if (!res.ok) throw new Error('offline-fallback');
      const payload = (await res.json()) as { task: Task; remainingCount?: number };
      if (payload.task.isCompleted) triggerSuccessSound(payload.remainingCount);
      if (!isConnected) await syncNow();
    } catch {
      const nextCompleted = !task.isCompleted;
      setTasks((prev) => {
        const next = prev.map((t) => (t.id === task.id ? { ...t, isCompleted: nextCompleted } : t));
        writeOfflineTasksCache(next);
        return next;
      });
      if (nextCompleted) triggerSuccessSound(1);
      enqueueOfflineTaskOp({ type: 'toggle', id: task.id });
    }
  }, [cloud, isConnected, setTasks, syncNow, triggerSuccessSound]);

  const handleToggleImportant = useCallback(async (task: Task) => {
    if (cloud.cloudEnabled) return cloud.updateCloudTask(task.id, { isImportantDay: !task.isImportantDay });
    await handleEditSave(task.id, { isImportantDay: !task.isImportantDay });
  }, [cloud, handleEditSave]);

  const handleDeleteTask = useCallback(async (id: string) => {
    if (cloud.cloudEnabled) return cloud.deleteCloudTask(id);
    try {
      if (id.startsWith('local-')) throw new Error('local-only');
      const res = await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('offline-fallback');
      if (!isConnected) await syncNow();
    } catch {
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        writeOfflineTasksCache(next);
        return next;
      });
      enqueueOfflineTaskOp({ type: 'delete', id });
    }
  }, [cloud, isConnected, setTasks, syncNow]);

  const handleReorderTasks = useCallback(async (nextOrdered: Task[]) => {
    if (cloud.cloudEnabled) return cloud.reorderCloudTasks(nextOrdered);
    setTasks(nextOrdered);
    await apiFetch('/api/tasks/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: nextOrdered.map((t) => t.id) }),
    });
  }, [cloud, setTasks]);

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
