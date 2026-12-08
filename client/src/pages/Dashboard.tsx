import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Lenis from 'lenis';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getStoredSessionId, useChatSessions } from '../hooks/useChatSessions';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { useWorkspaceActions } from '../hooks/useWorkspaceActions';
import { applyThemeToDocument } from '../styles/themes';
import type { AgentReceipt, Task } from '../types/models';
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
import { LuxuryHeader, type DashboardTab } from '../components/dashboard/LuxuryHeader';
import { MobileBottomDock, type MobileDockTab } from '../components/dashboard/MobileBottomDock';
import { Settings } from './Settings';
import { TaskListCard } from '../components/dashboard/TaskListCard';

const VIEW_EASE = [0.22, 1, 0.36, 1] as const;

export function Dashboard() {
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => getStoredSessionId());
  const {
    isConnected,
    onlineCount,
    tasks,
    importantTasks,
    settings,
    messages,
    highlightedTaskIds,
    setTasks,
    setMessages,
    syncNow,
    highlightTasks,
  } = useRealtimeSync({ activeSessionId });
  const receiptRestoreRef = useRef<(r: AgentReceipt | null) => void>(() => {});
  const chatSessions = useChatSessions({
    activeSessionId,
    setActiveSessionId,
    setMessages,
    onRestoreReceipt: (r) => receiptRestoreRef.current(r),
  });

  const { user, isAuthInitializing } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [mobileDockTab, setMobileDockTab] = useState<MobileDockTab>('ai');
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
  const showLanding = !isAuthInitializing && (viewMode === 'landing' || (viewMode === 'auto' && !user));
  const canReturnToWorkspace = Boolean(user) || hasEnteredWorkspace;

  const cloud = useFirestoreSync(user?.uid ?? null, tasks, settings ?? DEFAULT_USER_SETTING);
  const activeTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudTasks : tasks;
  const activeImportantTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudImportantTasks : importantTasks;
  const activeSettings = (cloud.cloudEnabled ? cloud.cloudSettings : settings) ?? DEFAULT_USER_SETTING;
  const settingsReady = cloud.cloudEnabled ? cloud.settingsLoaded : settings !== null;
  const professionMeta = getProfessionOption(activeSettings.profession, activeSettings.customRoleTitle);
  const today = useMemo(() => getVietnamToday(), []);

  useEffect(() => {
    if (showLanding || !settingsReady) return;
    const scopeKey = user?.uid ?? 'guest';
    if (!activeSettings.onboardingCompleted && autoOpenedForKeyRef.current !== scopeKey) {
      autoOpenedForKeyRef.current = scopeKey;
      setOnboardingOpen(true);
    }
  }, [activeSettings.onboardingCompleted, settingsReady, showLanding, user?.uid]);

  useEffect(() => {
    const lenis = new Lenis({ duration: 1.05, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => { lenis.raf(time); rafId = window.requestAnimationFrame(raf); };
    rafId = window.requestAnimationFrame(raf);
    return () => { window.cancelAnimationFrame(rafId); lenis.destroy(); };
  }, []);

  useEffect(() => { applyThemeToDocument(activeSettings.theme); }, [activeSettings.theme]);
  useEffect(() => { soundManager.configure({ enabled: activeSettings.sfxEnabled, volume: activeSettings.sfxVolume }); }, [activeSettings.sfxEnabled, activeSettings.sfxVolume]);

  const {
    schedulingAi, isAgentExecuting, agentStage, streamingText, followUpChips, latestReceipt, setLatestReceipt, providerStatus,
    handleUpdateSettings, handleCreateTask, handleEditSave, handleToggleTask, handleToggleImportant,
    handleDeleteTask, handleReorderTasks, handleSendMessage, handleRegenerateMessage, handleEditAndResend, handleAiScheduleToday, handleAbortAgent,
    handleUndoAgent, handleClearMessages,
  } = useWorkspaceActions({
    cloud, activeSettings, activeTasks, activeSessionId, today, isConnected, setTasks, syncNow, highlightTasks,
    onCelebrate: () => setCelebrateTrigger((n) => n + 1),
    onExpandChat: () => { setExpandChatSignal((n) => n + 1); setMobileDockTab('ai'); },
    onSessionActivity: (sid) => {
      if (sid && sid !== activeSessionId) setActiveSessionId(sid);
      void chatSessions.refreshSessions(false);
    },
  });
  receiptRestoreRef.current = setLatestReceipt;

  const todayTasks = useMemo(() => activeTasks.filter((t) => t.dueDate === today), [activeTasks, today]);
  const completedToday = todayTasks.filter((t) => t.isCompleted).length;
  const pendingToday = todayTasks.length - completedToday;

  const handleHeaderTabChange = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (tab === 'settings') setMobileDockTab('settings');
    else if (tab === 'calendar') setMobileDockTab('schedule');
    else setMobileDockTab((prev) => (prev === 'settings' ? 'schedule' : prev));
  };

  const handleDockSelect = (dock: MobileDockTab) => {
    setMobileDockTab(dock);
    if (dock === 'settings') setActiveTab('settings');
    else setActiveTab('today');
  };

  return (
    <AnimatePresence mode="wait">
      {isAuthInitializing && viewMode === 'auto' ? (
        <motion.div
          key="auth-splash"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: VIEW_EASE }}
          className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4"
        >
          <div className="luxury-glass flex items-center gap-3 rounded-3xl px-5 py-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs">
              <Sparkles className="h-4 w-4 animate-pulse" strokeWidth={1.6} />
            </span>
            <div>
              <div className="font-display text-sm font-bold text-[var(--text-primary)]">Pixel Planner</div>
              <div className="text-xs text-[var(--text-muted)]">Đang khôi phục phiên làm việc...</div>
            </div>
          </div>
        </motion.div>
      ) : showLanding ? (
        <motion.div
          key="landing-view"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: VIEW_EASE }}
        >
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
        </motion.div>
      ) : (
        <motion.div
          key="workspace-view"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: VIEW_EASE }}
          className="flex min-h-dvh flex-col overflow-x-clip"
        >
          <LuxuryHeader
            activeTab={activeTab}
            onChangeTab={handleHeaderTabChange}
            activeTheme={activeSettings.theme}
            onSelectTheme={(theme) => void handleUpdateSettings({ theme })}
            sfxEnabled={activeSettings.sfxEnabled}
            onToggleSfx={() => void handleUpdateSettings({ sfxEnabled: !activeSettings.sfxEnabled })}
            isConnected={isConnected}
            onlineCount={onlineCount}
            syncStatus={cloud.cloudEnabled ? cloud.syncStatus : isConnected ? 'synced' : 'queued'}
            professionLabel={professionMeta.shortLabel}
            workWindow={`${activeSettings.workStartHour}–${activeSettings.workEndHour}`}
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onOpenLanding={() => {
              setHasEnteredWorkspace(true);
              setViewMode('landing');
            }}
          />

          <div className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:py-5 lg:space-y-5 lg:px-8 lg:pb-8">
            <IosInstallAndPushBanner />

            <AnimatePresence mode="wait">
              {activeTab === 'today' && (
                <motion.main
                  key="today-tab"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: VIEW_EASE }}
                  className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] lg:gap-5"
                >
                  <div className={`${mobileDockTab === 'ai' ? 'block' : 'hidden'} min-w-0 lg:sticky lg:top-18 lg:block`}>
                    <CompanionChatCard
                      vibe={activeSettings.aiVibe} companionName={activeSettings.companionName}
                      companionPersona={activeSettings.companionPersona} userAddressing={activeSettings.userAddressing}
                      profession={activeSettings.profession} customRoleTitle={activeSettings.customRoleTitle}
                      aiProvider={activeSettings.aiProvider} providerStatus={providerStatus}
                      expandSignal={expandChatSignal} messages={messages}
                      streamingText={streamingText} followUpChips={followUpChips}
                      sessions={chatSessions.sessions} activeSessionId={activeSessionId}
                      celebrateTrigger={celebrateTrigger} externalTyping={taskInputTyping}
                      isAgentExecuting={isAgentExecuting} agentStage={agentStage} latestReceipt={latestReceipt}
                      onChangeProvider={(aiProvider) => handleUpdateSettings({ aiProvider })}
                      onOpenStudio={() => setOnboardingOpen(true)}
                      onSendMessage={handleSendMessage} onRegenerateMessage={handleRegenerateMessage}
                      onEditAndResend={handleEditAndResend}
                      onSelectSession={chatSessions.selectSession}
                      onCreateSession={async () => { await chatSessions.createSession(user?.uid ?? null); }}
                      onRenameSession={chatSessions.renameSession} onDeleteSession={chatSessions.deleteSession}
                      onAbortAgent={handleAbortAgent} onUndoAgent={handleUndoAgent} onClearMessages={handleClearMessages}
                    />
                  </div>

                  <div className={`${mobileDockTab === 'schedule' ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
                    <TaskListCard
                      tasks={activeTasks} defaultDate={today}
                      profession={activeSettings.profession} customRoleTitle={activeSettings.customRoleTitle}
                      schedulingAi={schedulingAi} highlightedTaskIds={highlightedTaskIds}
                      onAiSchedule={handleAiScheduleToday} onTypingChange={setTaskInputTyping}
                      onCreate={handleCreateTask} onToggle={handleToggleTask} onToggleImportant={handleToggleImportant}
                      onEdit={setEditingTask} onDelete={handleDeleteTask} onReorder={handleReorderTasks}
                    />
                    <ClockProgressCard completedCount={completedToday} totalCount={todayTasks.length} />
                    <ImportantCountdownCard importantTasks={activeImportantTasks} onOpenCalendar={() => handleHeaderTabChange('calendar')} />
                  </div>
                </motion.main>
              )}

              {activeTab === 'calendar' && (
                <motion.main key="calendar-tab" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: VIEW_EASE }}>
                  <CalendarView tasks={activeTasks} importantTasks={activeImportantTasks} onOpenCreateForDate={(d) => setCreateDateModal(d)} onToggleTask={handleToggleTask} onEditTask={setEditingTask} onDeleteTask={handleDeleteTask} />
                </motion.main>
              )}

              {activeTab === 'settings' && (
                <motion.main key="settings-tab" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: VIEW_EASE }}>
                  <Settings settings={activeSettings} onUpdate={handleUpdateSettings} onSyncAll={syncNow} />
                </motion.main>
              )}
            </AnimatePresence>
          </div>

          <MobileBottomDock activeTab={mobileDockTab} isAgentExecuting={isAgentExecuting} pendingCount={pendingToday} onSelect={handleDockSelect} />
          <EditTaskModal task={editingTask} onClose={() => setEditingTask(null)} onSave={handleEditSave} />
          <CreateTaskModal open={Boolean(createDateModal)} defaultDate={createDateModal ?? today} onClose={() => setCreateDateModal(null)} onCreate={handleCreateTask} />
          <OnboardingWizard
            open={onboardingOpen}
            initialSettings={activeSettings}
            onComplete={async (patch) => { await handleUpdateSettings(patch); setOnboardingOpen(false); }}
            onDismiss={async () => { setOnboardingOpen(false); if (!activeSettings.onboardingCompleted) await handleUpdateSettings({ onboardingCompleted: true }); }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
