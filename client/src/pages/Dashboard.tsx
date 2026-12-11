import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Lenis from 'lenis';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { getStoredSessionId, useChatSessions } from '../hooks/useChatSessions';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { useThemeSync } from '../hooks/useThemeSync';
import { useWorkspaceActions } from '../hooks/useWorkspaceActions';
import { applyThemeToDocument } from '../styles/themes';
import type { AgentReceipt, Task } from '../types/models';
import { ANALYTICS_EVENTS, setAnalyticsLocked, trackEvent } from '../utils/analytics';
import { getVietnamToday } from '../utils/dateTime';
import { soundManager } from '../utils/soundManager';
import { DEFAULT_USER_SETTING } from '../utils/professionPrompts';
import {
  persistViewState,
  readGuestEntered,
  readInitialViewMode,
  type WorkspaceViewMode,
} from '../utils/workspaceViewState';
import { AuthModal } from '../components/auth/AuthModal';
import { TwoFactorGateModal } from '../components/auth/TwoFactorGateModal';
import { AppFooter } from '../components/common/AppFooter';
import { CommandPaletteHost } from '../components/common/CommandPaletteHost';
import { DashboardModals } from '../components/DashboardModals';
import { LandingShowcase } from '../components/landing/LandingShowcase';
import { CompanionChatCard } from '../components/CompanionChatCard';
import { IosInstallAndPushBanner } from '../components/IosInstallAndPushBanner';
import { LuxuryHeader, type DashboardTab } from '../components/dashboard/LuxuryHeader';
import { type MobileDockTab } from '../components/dashboard/MobileBottomDock';
import { MobileFloatingAiBar, MobileModePillBar } from '../components/dashboard/MobileWorkspaceNav';
import { TaskListCard } from '../components/dashboard/TaskListCard';
import type { ScheduleViewMode } from '../components/dashboard/TaskListToolbar';

const CalendarView = lazy(() => import('./CalendarView').then((m) => ({ default: m.CalendarView })));
const Settings = lazy(() => import('./Settings').then((m) => ({ default: m.Settings })));

const VIEW_EASE = [0.22, 1, 0.36, 1] as const;

export function Dashboard() {
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => getStoredSessionId());
  const {
    isConnected, tasks, importantTasks, settings, messages, highlightedTaskIds, setTasks, setMessages, syncNow, highlightTasks,
  } = useRealtimeSync({ activeSessionId });
  const receiptRestoreRef = useRef<(r: AgentReceipt | null) => void>(() => {});
  const chatSessions = useChatSessions({
    activeSessionId, setActiveSessionId, setMessages, onRestoreReceipt: (r) => receiptRestoreRef.current(r),
  });

  const { user, isAuthInitializing } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [scheduleViewMode, setScheduleViewMode] = useState<ScheduleViewMode>('timeline');
  const [mobileDockTab, setMobileDockTab] = useState<MobileDockTab>('schedule');
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [createDateModal, setCreateDateModal] = useState<string | null>(null);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [dailyRitualOpen, setDailyRitualOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [expandChatSignal, setExpandChatSignal] = useState(0);
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>(() => readInitialViewMode());
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(() => readGuestEntered());
  const [landingAuthOpen, setLandingAuthOpen] = useState(false);
  const autoOpenedForKeyRef = useRef<string | null>(null);
  const showLanding = !isAuthInitializing && (viewMode === 'landing' || (viewMode === 'auto' && !user && !hasEnteredWorkspace));
  const canReturnToWorkspace = Boolean(user) || hasEnteredWorkspace;

  const enterWorkspaceView = () => {
    setHasEnteredWorkspace(true); setViewMode('workspace'); persistViewState('workspace', true);
    trackEvent(ANALYTICS_EVENTS.WORKSPACE_OPENED, { signed_in: Boolean(user) });
  };
  const openLandingView = () => { setHasEnteredWorkspace(true); setViewMode('landing'); persistViewState('landing', false); };

  const cloud = useFirestoreSync(user?.uid ?? null, tasks, settings ?? DEFAULT_USER_SETTING, Boolean(settings?.localOnlyLock));
  const activeTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudTasks : tasks;
  const activeImportantTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudImportantTasks : importantTasks;
  const activeSettings = (cloud.cloudEnabled ? cloud.cloudSettings : settings) ?? DEFAULT_USER_SETTING;
  const settingsReady = cloud.cloudEnabled ? cloud.settingsLoaded : settings !== null;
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

  useThemeSync(settingsReady ? activeSettings.theme : undefined);
  useEffect(() => { setAnalyticsLocked(Boolean(activeSettings.localOnlyLock)); }, [activeSettings.localOnlyLock]);
  useEffect(() => { soundManager.configure({ enabled: activeSettings.sfxEnabled, volume: activeSettings.sfxVolume }); }, [activeSettings.sfxEnabled, activeSettings.sfxVolume]);

  const {
    isAgentExecuting, agentStage, streamingText, followUpChips, latestReceipt, appliedPlanIds, setLatestReceipt, providerStatus,
    handleUpdateSettings, handleCreateTask, handleEditSave, handleToggleTask, handleToggleImportant,
    handleDeleteTask, handleReorderTasks, handleSendMessage, handleRegenerateMessage, handleEditAndResend, handleBatchAddPlanTasks, handleReschedulePendingToTomorrow, handleAbortAgent,
    handleUndoAgent, handleClearMessages,
  } = useWorkspaceActions({
    cloud, activeSettings, activeTasks, activeSessionId, today, isConnected, setTasks, setMessages, syncNow, highlightTasks,
    onCelebrate: () => setCelebrateTrigger((n) => n + 1),
    onExpandChat: () => { setExpandChatSignal((n) => n + 1); setMobileDockTab('ai'); },
    onSessionActivity: (sid) => {
      if (sid && sid !== activeSessionId) setActiveSessionId(sid);
      void chatSessions.refreshSessions(false);
    },
  });
  receiptRestoreRef.current = setLatestReceipt;

  const isWeekFullWidth = activeTab === 'today' && scheduleViewMode === 'week';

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

  const paletteActions = {
    onCreateTask: () => setCreateDateModal(today),
    onOpenAi: () => { handleDockSelect('ai'); setExpandChatSignal((n) => n + 1); },
    onOpenToday: () => handleDockSelect('schedule'),
    onOpenDeepWork: () => {
      const next = activeTasks.filter((t) => !t.isCompleted).sort((a, b) => (a.dueDate + (a.dueTime ?? '99:99')).localeCompare(b.dueDate + (b.dueTime ?? '99:99')))[0];
      if (next) setFocusTask(next); else setCreateDateModal(today);
    },
    onOpenSettings: () => handleDockSelect('settings'),
    onSetTheme: (mode: 'light' | 'dark') => {
      const theme = mode === 'dark' ? 'OBSIDIAN_DARK' : 'PASTEL_CREAM';
      applyThemeToDocument(theme, true);
      void handleUpdateSettings({ theme });
    },
  };

  return isAuthInitializing && viewMode === 'auto' ? (
        <motion.div key="auth-splash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: VIEW_EASE }} className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4">
          <div className="luxury-glass flex items-center gap-3 rounded-3xl px-5 py-3.5">
            <BrandLogo size="md" className="animate-pulse" />
            <div>
              <div className="font-display text-sm font-bold text-[var(--text-primary)]">Pixel Planner</div>
              <div className="text-xs text-[var(--text-muted)]">Đang khôi phục phiên làm việc...</div>
            </div>
          </div>
        </motion.div>
      ) : showLanding ? (
        <motion.div
          key="landing-view"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: VIEW_EASE }}
        >
          <LandingShowcase
            canReturnToWorkspace={canReturnToWorkspace}
            activeTheme={activeSettings.theme}
            onSelectTheme={(theme) => {
              applyThemeToDocument(theme, true);
              void handleUpdateSettings({ theme });
            }}
            onOpenAuth={() => setLandingAuthOpen(true)}
            onEnterWorkspace={enterWorkspaceView}
          />
          <AuthModal
            open={landingAuthOpen}
            onClose={() => setLandingAuthOpen(false)}
            onContinueAsGuest={enterWorkspaceView}
          />
        </motion.div>
      ) : (
        <motion.div
          key="workspace-view"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: VIEW_EASE }}
          className="flex min-h-dvh flex-col overflow-x-clip"
        >
          <LuxuryHeader
            activeTab={activeTab}
            onChangeTab={handleHeaderTabChange}
            scheduleViewMode={scheduleViewMode}
            onChangeScheduleView={(mode) => { setScheduleViewMode(mode); setActiveTab('today'); }}
            localOnlyLock={Boolean(activeSettings.localOnlyLock)}
            onOpenDailyRitual={() => setDailyRitualOpen(true)}
          />

          <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-3 pb-28 pt-4 sm:px-6 sm:pb-5 sm:pt-6 lg:space-y-5 lg:px-8 lg:pb-6">
            <MobileModePillBar activeTab={mobileDockTab} onSelect={handleDockSelect} />
            <IosInstallAndPushBanner />

            {activeTab === 'today' && (
              <motion.main
                key="today-tab"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: VIEW_EASE }}
                className={isWeekFullWidth ? 'grid grid-cols-1' : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-5'}
              >
                  {!isWeekFullWidth && (
                    <div className={`${mobileDockTab === 'ai' ? 'block' : 'hidden'} min-w-0 lg:sticky lg:top-20 lg:block`}>
                      <CompanionChatCard
                        vibe={activeSettings.aiVibe} companionName={activeSettings.companionName}
                        companionPersona={activeSettings.companionPersona} userAddressing={activeSettings.userAddressing}
                        profession={activeSettings.profession} customRoleTitle={activeSettings.customRoleTitle}
                        aiProvider={activeSettings.aiProvider} providerStatus={providerStatus}
                        expandSignal={expandChatSignal} messages={messages}
                        streamingText={streamingText} followUpChips={followUpChips}
                        sessions={chatSessions.sessions} activeSessionId={activeSessionId}
                        celebrateTrigger={celebrateTrigger} externalTyping={false}
                        isAgentExecuting={isAgentExecuting} agentStage={agentStage} latestReceipt={latestReceipt}
                        appliedPlanIds={appliedPlanIds}
                        onChangeProvider={(aiProvider) => handleUpdateSettings({ aiProvider })}
                        onSelectCompanion={(companionName) => void handleUpdateSettings({ companionName })}
                        onOpenStudio={() => setOnboardingOpen(true)}
                        onSendMessage={handleSendMessage} onRegenerateMessage={handleRegenerateMessage}
                        onEditAndResend={handleEditAndResend}
                        onSelectSession={chatSessions.selectSession}
                        onCreateSession={async () => { await chatSessions.createSession(user?.uid ?? null); }}
                        onRenameSession={chatSessions.renameSession} onDeleteSession={chatSessions.deleteSession}
                        onAbortAgent={handleAbortAgent} onUndoAgent={handleUndoAgent} onClearMessages={handleClearMessages}
                        onBatchAddTasks={handleBatchAddPlanTasks}
                      />
                    </div>
                  )}

                  <div className={`${mobileDockTab === 'schedule' || isWeekFullWidth ? 'block' : 'hidden'} min-w-0 lg:block`}>
                    <TaskListCard
                      tasks={activeTasks} defaultDate={today}
                      profession={activeSettings.profession} customRoleTitle={activeSettings.customRoleTitle}
                      energyPeak={activeSettings.energyPeak} breakPreference={activeSettings.breakPreference}
                      dailyFocusGoal={activeSettings.dailyFocusGoal} dailyBriefingNote={activeSettings.dailyBriefingNote}
                      workStartHour={activeSettings.workStartHour} workEndHour={activeSettings.workEndHour}
                      viewMode={scheduleViewMode} onChangeViewMode={setScheduleViewMode}
                      highlightedTaskIds={highlightedTaskIds}
                      onFocusTask={setFocusTask} onQuickCreateDate={(d) => setCreateDateModal(d)}
                      onToggle={handleToggleTask} onToggleImportant={handleToggleImportant}
                      onEdit={setEditingTask} onDelete={handleDeleteTask} onReorder={handleReorderTasks}
                    />
                  </div>
                </motion.main>
              )}

              {activeTab === 'calendar' && (
                <motion.main key="calendar-tab" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16, ease: VIEW_EASE }}>
                  <Suspense fallback={null}>
                    <CalendarView tasks={activeTasks} importantTasks={activeImportantTasks} onOpenCreateForDate={(d) => setCreateDateModal(d)} onToggleTask={handleToggleTask} onEditTask={setEditingTask} onDeleteTask={handleDeleteTask} />
                  </Suspense>
                </motion.main>
              )}

              {activeTab === 'settings' && (
                <motion.main key="settings-tab" className="pt-20" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16, ease: VIEW_EASE }}>
                  <Suspense fallback={null}>
                    <Settings settings={activeSettings} onUpdate={handleUpdateSettings} onSyncAll={syncNow} onOpenLanding={openLandingView} />
                  </Suspense>
                </motion.main>
              )}
          </div>

          <AppFooter variant="workspace" />
          <TwoFactorGateModal />
          <CommandPaletteHost actions={paletteActions} />
          <MobileFloatingAiBar
            visible={activeTab === 'today' && mobileDockTab === 'schedule'}
            busy={isAgentExecuting}
            onSend={(text) => handleSendMessage(text, null)}
            onOpenAiTab={() => handleDockSelect('ai')}
          />
          <DashboardModals
            today={today} activeSettings={activeSettings} activeTasks={activeTasks}
            editingTask={editingTask} createDateModal={createDateModal}
            focusTask={focusTask} dailyRitualOpen={dailyRitualOpen} onboardingOpen={onboardingOpen}
            onCloseEdit={() => setEditingTask(null)} onSaveEdit={handleEditSave}
            onCloseCreate={() => setCreateDateModal(null)} onCreateTask={handleCreateTask}
            onCloseFocus={() => setFocusTask(null)} onToggleTask={handleToggleTask}
            onCloseDailyRitual={() => setDailyRitualOpen(false)}
            onMovePendingToTomorrow={handleReschedulePendingToTomorrow}
            onCompleteOnboarding={async (patch) => {
              await handleUpdateSettings(patch);
              setOnboardingOpen(false);
              trackEvent(ANALYTICS_EVENTS.COMPANION_CONFIGURED, { profession: patch.profession, companion: patch.companionName });
            }}
            onDismissOnboarding={async () => {
              setOnboardingOpen(false);
              if (!activeSettings.onboardingCompleted) await handleUpdateSettings({ onboardingCompleted: true });
            }}
          />
        </motion.div>
      );
}
