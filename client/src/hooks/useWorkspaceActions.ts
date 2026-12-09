import { useCallback } from 'react';
import { apiFetch } from '../lib/api';
import { applyThemeToDocument } from '../styles/themes';
import type { Task, UserSetting } from '../types/models';
import { soundManager } from '../utils/soundManager';
import { useAgentExecution, type AgentStage } from './useAgentExecution';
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
    if (cloud.cloudEnabled) return cloud.updateCloudSettings(patch);
    await apiFetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!isConnected) await syncNow();
  }, [cloud, isConnected, syncNow]);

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

  return {
    schedulingAi: agent.isAgentExecuting,
    ...agent,
    handleUpdateSettings,
    handleCreateTask,
    handleEditSave,
    handleToggleTask,
    handleToggleImportant,
    handleDeleteTask,
    handleReorderTasks,
  };
}
