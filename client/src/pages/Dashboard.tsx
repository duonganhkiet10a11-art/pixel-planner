import { useEffect, useMemo, useRef, useState } from 'react';
import Lenis from 'lenis';
import { useAuth } from '../contexts/AuthContext';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { useWorkspaceActions } from '../hooks/useWorkspaceActions';
import { applyThemeToDocument } from '../styles/themes';
import type { Task } from '../types/models';
import { getVietnamToday } from '../utils/dateTime';
import { soundManager } from '../utils/soundManager';
import { DEFAULT_USER_SETTING, getProfessionOption } from '../utils/professionPrompts';
import { AuthModal } from '../components/auth/AuthModal';
import { LandingShowcase } from '../components/landing/LandingShowcase';
import { OnboardingWizard } from '../components/onboarding/OnboardingWizard';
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
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [expandChatSignal, setExpandChatSignal] = useState(0);
  const [viewMode, setViewMode] = useState<'auto' | 'landing' | 'workspace'>('auto');
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(false);
  const [landingAuthOpen, setLandingAuthOpen] = useState(false);
  const autoOpenedForKeyRef = useRef<string | null>(null);
  const showLanding = viewMode === 'landing' || (viewMode === 'auto' && !user);
  const canReturnToWorkspace = Boolean(user) || hasEnteredWorkspace;

  const cloud = useFirestoreSync(user?.uid ?? null, tasks, settings ?? DEFAULT_USER_SETTING);
  const activeTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudTasks : tasks;
  const activeImportantTasks =
    cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudImportantTasks : importantTasks;
  const activeSettings = (cloud.cloudEnabled ? cloud.cloudSettings : settings) ?? DEFAULT_USER_SETTING;
  const settingsReady = cloud.cloudEnabled ? cloud.settingsLoaded : settings !== null;
  const professionMeta = getProfessionOption(activeSettings.profession, activeSettings.customRoleTitle);
  const today = useMemo(() => getVietnamToday(), []);

  // Auto-open Onboarding Wizard once inside Workspace for accounts without completed profile
  useEffect(() => {
    if (showLanding || !settingsReady) return;
    const scopeKey = user?.uid ?? 'guest';
    if (!activeSettings.onboardingCompleted && autoOpenedForKeyRef.current !== scopeKey) {
      autoOpenedForKeyRef.current = scopeKey;
      setOnboardingOpen(true);
    }
  }, [activeSettings.onboardingCompleted, settingsReady, showLanding, user?.uid]);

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

  const {
    schedulingAi,
    handleUpdateSettings,
    handleCreateTask,
    handleEditSave,
    handleToggleTask,
    handleToggleImportant,
    handleDeleteTask,
    handleReorderTasks,
    handleSendMessage,
    handleAiScheduleToday,
    handleClearMessages,
  } = useWorkspaceActions({
    cloud,
    activeSettings,
    activeTasks,
    today,
    isConnected,
    setTasks,
    syncNow,
    onCelebrate: () => setCelebrateTrigger((n) => n + 1),
    onExpandChat: () => setExpandChatSignal((n) => n + 1),
  });

  const todayTasks = useMemo(
    () => activeTasks.filter((t) => t.dueDate === today),
    [activeTasks, today]
  );
  const completedToday = todayTasks.filter((t) => t.isCompleted).length;

  if (showLanding) {
    return (
      <>
        <LandingShowcase
          canReturnToWorkspace={canReturnToWorkspace}
          activeTheme={activeSettings.theme}
          onSelectTheme={(theme) => void handleUpdateSettings({ theme })}
          onOpenAuth={() => setLandingAuthOpen(true)}
          onEnterWorkspace={() => {
            setHasEnteredWorkspace(true);
            setViewMode('workspace');
          }}
        />
        <AuthModal
          open={landingAuthOpen}
          onClose={() => setLandingAuthOpen(false)}
          onContinueAsGuest={() => {
            setHasEnteredWorkspace(true);
            setViewMode('workspace');
          }}
        />
      </>
    );
  }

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
        professionLabel={professionMeta.shortLabel}
        workWindow={`${activeSettings.workStartHour}–${activeSettings.workEndHour}`}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        onOpenLanding={() => {
          setHasEnteredWorkspace(true);
          setViewMode('landing');
        }}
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
                expandSignal={expandChatSignal}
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
                profession={activeSettings.profession}
                customRoleTitle={activeSettings.customRoleTitle}
                schedulingAi={schedulingAi}
                onAiSchedule={handleAiScheduleToday}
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

      <OnboardingWizard
        open={onboardingOpen}
        initialSettings={activeSettings}
        onComplete={async (patch) => {
          await handleUpdateSettings(patch);
          setOnboardingOpen(false);
        }}
        onDismiss={async () => {
          setOnboardingOpen(false);
          if (!activeSettings.onboardingCompleted) {
            await handleUpdateSettings({ onboardingCompleted: true });
          }
        }}
      />
    </div>
  );
}
