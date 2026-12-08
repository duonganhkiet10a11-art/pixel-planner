import { useCallback, useEffect, useMemo, useState } from 'react';
import Lenis from 'lenis';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import {
  useFirestoreSync,
  type CreateCloudTaskInput,
} from '../hooks/useFirestoreSync';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { applyThemeToDocument } from '../styles/themes';
import type { Task, UserSetting } from '../types/models';
import { getVietnamToday } from '../utils/dateTime';
import { soundManager } from '../utils/soundManager';
import { DEFAULT_USER_SETTING } from '../utils/professionPrompts';
import { CompanionChatCard } from '../components/CompanionChatCard';
import { CreateTaskModal } from '../components/CreateTaskModal';
import { EditTaskModal } from '../components/EditTaskModal';
import { IosInstallAndPushBanner } from '../components/IosInstallAndPushBanner';
import { CalendarView } from './CalendarView';
import { ClockProgressCard } from '../components/dashboard/ClockProgressCard';
import { ImportantCountdownCard } from '../components/dashboard/ImportantCountdownCard';
import {
  LuxuryHeader,
  type DashboardTab,
} from '../components/dashboard/LuxuryHeader';
import { Settings } from './Settings';
import { TaskListCard } from '../components/dashboard/TaskListCard';

export function Dashboard() {
  const {
    isConnected,
    onlineCount,
    tasks,
    importantTasks,
    settings,
    messages,
    setTasks,
    syncNow,
  } = useRealtimeSync();

  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [taskInputTyping, setTaskInputTyping] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [createDateModal, setCreateDateModal] = useState<string | null>(null);

  const cloud = useFirestoreSync(user?.uid ?? null, tasks, settings ?? DEFAULT_USER_SETTING);
  const activeTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudTasks : tasks;
  const activeImportantTasks =
    cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudImportantTasks : importantTasks;
  const activeSettings = (cloud.cloudEnabled ? cloud.cloudSettings : settings) ?? DEFAULT_USER_SETTING;
  const today = useMemo(() => getVietnamToday(), []);

  // Silky Lenis Smooth Scroll
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);
    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // Apply pastel CSS variables & iPhone theme-color meta tag
  useEffect(() => {
    applyThemeToDocument(activeSettings.theme);
  }, [activeSettings.theme]);

  // Sync gentle SFX preferences directly with backend setting
  useEffect(() => {
    soundManager.configure({
      enabled: activeSettings.sfxEnabled,
      volume: activeSettings.sfxVolume,
    });
  }, [activeSettings.sfxEnabled, activeSettings.sfxVolume]);

  const triggerSuccessSound = useCallback(
    (remainingCount?: number) => {
      setCelebrateTrigger((n) => n + 1);
      if (remainingCount === 0) soundManager.playAllClear();
      else if (activeSettings.aiVibe === 'GYMER_BRO') soundManager.playGymFlex();
      else soundManager.playTaskDone();
    },
    [activeSettings.aiVibe]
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

  const handleSendMessage = useCallback(async (message: string) => {
    await apiFetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        profession: activeSettings.profession,
        customRoleTitle: activeSettings.customRoleTitle,
        workStartHour: activeSettings.workStartHour,
        workEndHour: activeSettings.workEndHour,
        dailyFocusGoal: activeSettings.dailyFocusGoal,
      }),
    });
    if (!isConnected) await syncNow();
  }, [activeSettings.customRoleTitle, activeSettings.dailyFocusGoal, activeSettings.profession, activeSettings.workEndHour, activeSettings.workStartHour, isConnected, syncNow]);

  const handleClearMessages = useCallback(async () => {
    await apiFetch('/api/ai/messages', { method: 'DELETE' });
    if (!isConnected) await syncNow();
  }, [isConnected, syncNow]);

  const todayTasks = useMemo(
    () => activeTasks.filter((t) => t.dueDate === today),
    [activeTasks, today]
  );
  const completedToday = todayTasks.filter((t) => t.isCompleted).length;

  return (
    <div className="min-h-dvh flex flex-col">
      <LuxuryHeader
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        activeTheme={activeSettings.theme}
        onSelectTheme={(theme) => void handleUpdateSettings({ theme })}
        sfxEnabled={activeSettings.sfxEnabled}
        onToggleSfx={() =>
          void handleUpdateSettings({ sfxEnabled: !activeSettings.sfxEnabled })
        }
        isConnected={isConnected}
        onlineCount={onlineCount}
      />

      <div className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:py-5 lg:space-y-5 lg:px-8">
        <IosInstallAndPushBanner />

        {activeTab === 'today' && (
          <main className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
            {/* Left Column: AI Companion, Clock & Progress, Countdown */}
            <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
              <CompanionChatCard
                vibe={activeSettings.aiVibe}
                profession={activeSettings.profession}
                customRoleTitle={activeSettings.customRoleTitle}
                messages={messages}
                celebrateTrigger={celebrateTrigger}
                externalTyping={taskInputTyping}
                onChangeVibe={(aiVibe) => handleUpdateSettings({ aiVibe })}
                onSendMessage={handleSendMessage}
                onClearMessages={handleClearMessages}
              />

              <ClockProgressCard
                completedCount={completedToday}
                totalCount={todayTasks.length}
              />

              <ImportantCountdownCard
                importantTasks={activeImportantTasks}
                onOpenCalendar={() => setActiveTab('calendar')}
              />
            </div>

            {/* Right Column: Expandable Quick-Add, Sliding Filters, DnD Task List */}
            <div className="min-w-0">
              <TaskListCard
                tasks={activeTasks}
                defaultDate={today}
                onTypingChange={setTaskInputTyping}
                onCreate={handleCreateTask}
                onToggle={handleToggleTask}
                onToggleImportant={handleToggleImportant}
                onEdit={setEditingTask}
                onDelete={handleDeleteTask}
                onReorder={handleReorderTasks}
              />
            </div>
          </main>
        )}

        {activeTab === 'calendar' && (
          <main>
            <CalendarView
              tasks={activeTasks}
              importantTasks={activeImportantTasks}
              onOpenCreateForDate={(d) => setCreateDateModal(d)}
              onToggleTask={handleToggleTask}
              onEditTask={setEditingTask}
              onDeleteTask={handleDeleteTask}
            />
          </main>
        )}

        {activeTab === 'settings' && (
          <main>
            <Settings
              settings={activeSettings}
              onUpdate={handleUpdateSettings}
              onSyncAll={syncNow}
            />
          </main>
        )}
      </div>

      <EditTaskModal
        task={editingTask}
        onClose={() => setEditingTask(null)}
        onSave={handleEditSave}
      />

      <CreateTaskModal
        open={Boolean(createDateModal)}
        defaultDate={createDateModal ?? today}
        onClose={() => setCreateDateModal(null)}
        onCreate={handleCreateTask}
      />
    </div>
  );
}
