import { useCallback } from 'react';
import { apiFetch } from '../lib/api';
import { applyThemeToDocument } from '../styles/themes';
import type { Task, UserSetting } from '../types/models';
import { ANALYTICS_EVENTS, trackEvent } from '../utils/analytics';
import { soundManager } from '../utils/soundManager';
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
    if (cloud.cloudEnabled) return cloud.createCloudTask(payload);
    await apiFetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!isConnected) await syncNow();
  }, [cloud, isConnected, syncNow]);

  const handleEditSave = useCallback(async (id: string, patch: Partial<Task>) => {
    if (cloud.cloudEnabled) return cloud.updateCloudTask(id, patch);
    await apiFetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!isConnected) await syncNow();
  }, [cloud, isConnected, syncNow]);

  const handleToggleTask = useCallback(async (task: Task) => {
    if (cloud.cloudEnabled) {
      const result = await cloud.toggleCloudTask(task);
      if (result.isCompleted) triggerSuccessSound(result.remainingCount);
      return;
    }
    const res = await apiFetch(`/api/tasks/${task.id}/toggle`, { method: 'PATCH' });
    if (!res.ok) return;
    const payload = (await res.json()) as { task: Task; remainingCount?: number };
    if (payload.task.isCompleted) triggerSuccessSound(payload.remainingCount);
    if (!isConnected) await syncNow();
  }, [cloud, isConnected, syncNow, triggerSuccessSound]);

  const handleToggleImportant = useCallback(async (task: Task) => {
    if (cloud.cloudEnabled) return cloud.updateCloudTask(task.id, { isImportantDay: !task.isImportantDay });
    await apiFetch(`/api/tasks/${task.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isImportantDay: !task.isImportantDay }),
    });
    if (!isConnected) await syncNow();
  }, [cloud, isConnected, syncNow]);

  const handleDeleteTask = useCallback(async (id: string) => {
    if (cloud.cloudEnabled) return cloud.deleteCloudTask(id);
    await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
    if (!isConnected) await syncNow();
  }, [cloud, isConnected, syncNow]);

  const handleReorderTasks = useCallback(async (nextOrdered: Task[]) => {
    if (cloud.cloudEnabled) return cloud.reorderCloudTasks(nextOrdered);
    setTasks(nextOrdered);
    await apiFetch('/api/tasks/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: nextOrdered.map((t) => t.id) }),
    });
  }, [cloud, setTasks]);

  const handleBatchAddPlanTasks = useCallback(async (planTasks: PlanTaskCandidate[]) => {
    if (cloud.cloudEnabled) {
      for (const t of planTasks) {
        await cloud.createCloudTask({
          title: t.title,
          description: null,
          category: t.category ?? 'WORK',
          priority: t.priority ?? 'MEDIUM',
          dueDate: today,
          dueTime: t.scheduledTime ?? null,
          isImportantDay: false,
          repeatType: 'NONE',
        });
      }
      trackEvent(ANALYTICS_EVENTS.PLAN_TASKS_BATCH_ADDED, { count: planTasks.length, cloud: true });
      return;
    }
    await agent.handleBatchAddPlanTasks(planTasks);
  }, [agent, cloud, today]);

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
