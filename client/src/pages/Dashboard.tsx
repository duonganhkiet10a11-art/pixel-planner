import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Lenis from 'lenis';
import { BrandLogo } from '../components/common/BrandLogo';
import { InAppNudgeToast } from '../components/common/InAppNudgeToast';
import { useAuth } from '../contexts/AuthContext';
import { useAppVersionCheck } from '../hooks/useAppVersionCheck';
import { useBilling } from '../hooks/useBilling';
import { getStoredSessionId, useChatSessions } from '../hooks/useChatSessions';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { usePinnedMessages } from '../hooks/usePinnedMessages';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { useThemeSync } from '../hooks/useThemeSync';
import { useWorkReminderNudge } from '../hooks/useWorkReminderNudge';
import { useWorkspaceActions } from '../hooks/useWorkspaceActions';
import { useTranslation } from '../i18n/I18nContext';
import { getStudioExtensionCopy } from '../i18n/studioExtensionCopy';
import { applyThemeToDocument } from '../styles/themes';
import { apiFetch, isLocalBackendTarget } from '../lib/api';
import type { AgentReceipt, BillingCycle, ChatMessage, PinnedMessageItem, PlanTier, Task } from '../types/models';
import { ANALYTICS_EVENTS, setAnalyticsLocked, trackEvent } from '../utils/analytics';
import { getVietnamToday } from '../utils/dateTime';
import { buildSampleTasks } from '../utils/sampleTasks';
import { buildShiftBriefing } from '../utils/shiftBriefingUtils';
import { isCrossMidnightShift, SHIFT_PRESETS } from '../utils/timeScheduleUtils';
import { soundManager } from '../utils/soundManager';
import { DEFAULT_USER_SETTING } from '../utils/professionPrompts';
import { readGuestChatSnapshot } from '../utils/guestChatSnapshot';
import { unlockSpeechAndAudio } from '../utils/voiceSpeechUtils';
import { persistViewState, readGuestEntered, readInitialViewMode, type WorkspaceViewMode } from '../utils/workspaceViewState';
import { AuthModal } from '../components/auth/AuthModal';
import { TwoFactorGateModal } from '../components/auth/TwoFactorGateModal';
import { CommandPaletteHost } from '../components/common/CommandPaletteHost';
import { DashboardModals } from '../components/DashboardModals';
import { LandingShowcase } from '../components/landing/LandingShowcase';
import { CompanionChatCard } from '../components/CompanionChatCard';
import { IosInstallAndPushBanner } from '../components/IosInstallAndPushBanner';
import { DesktopNavRail, type DesktopToolModalTab, type DesktopWorkspaceView } from '../components/dashboard/DesktopNavRail';
import { DesktopSessionSidebar } from '../components/dashboard/DesktopSessionSidebar';
import { DesktopStatusBar } from '../components/dashboard/DesktopStatusBar';
import { LuxuryHeader, type DashboardTab } from '../components/dashboard/LuxuryHeader';
import { OnboardingChecklist } from '../components/dashboard/OnboardingChecklist';
import { RailSettingsPopover } from '../components/dashboard/RailSettingsPopover';
import { WhatsNewModal } from '../components/dashboard/WhatsNewModal';
import type { SettingsTabId } from '../components/settings/SettingsShell';
import { type MobileDockTab } from '../components/dashboard/MobileBottomDock';
import { MobileFloatingHeader } from '../components/dashboard/MobileFloatingHeader';
import { MobileNavDrawer, type MobileDrawerDestination } from '../components/dashboard/MobileNavDrawer';
import { MobileFloatingAiBar } from '../components/dashboard/MobileWorkspaceNav';
import { TaskListCard } from '../components/dashboard/TaskListCard';
import { RescheduleUndoToast } from '../components/dashboard/RescheduleUndoToast';
import type { ScheduleViewMode } from '../components/dashboard/TaskListToolbar';
import { WorkspaceToolsModal } from '../components/dashboard/WorkspaceToolsModal';
import { PlanUpgradeModal } from '../components/billing/PlanUpgradeModal';
import { CheckoutModal } from '../components/billing/CheckoutModal';
import { PaymentSuccessModal } from '../components/billing/PaymentSuccessModal';
import { BillingHistoryModal } from '../components/billing/BillingHistoryModal';
import { StudentOfferModal } from '../components/billing/StudentOfferModal';
import { ProductFeedbackModal } from '../components/common/ProductFeedbackModal';

const CalendarView = lazy(() => import('./CalendarView').then((m) => ({ default: m.CalendarView })));
const Settings = lazy(() => import('./Settings').then((m) => ({ default: m.Settings })));
const VoiceLiveOverlay = lazy(() => import('../components/companion/VoiceLiveOverlay').then((m) => ({ default: m.VoiceLiveOverlay })));
const BrainDumpModal = lazy(() => import('../components/dashboard/BrainDumpModal').then((m) => ({ default: m.BrainDumpModal })));
const AdminOpsDashboard = lazy(() => import('../components/admin/AdminOpsDashboard').then((m) => ({ default: m.AdminOpsDashboard })));
const VIEW_EASE = [0.22, 1, 0.36, 1] as const;

function isAdminRouteUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname.replace(/\/+$/, '');
  return p === '/admin' || new URLSearchParams(window.location.search).get('view') === 'admin';
}

export function Dashboard() {
  const { lang, t } = useTranslation();
  const { user, isAuthInitializing, isAdmin, adminChecking } = useAuth();
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => getStoredSessionId());
  const { isConnected, tasks, importantTasks, settings, messages, highlightedTaskIds, setTasks, setSettings, setMessages, syncNow, highlightTasks } =
    useRealtimeSync({
      activeSessionId,
      autoFetch: !isAuthInitializing && (Boolean(user) || isLocalBackendTarget()),
    });
  const authScopeKey = user?.uid ?? (isAuthInitializing ? 'init' : 'guest');
  const receiptRestoreRef = useRef<(r: AgentReceipt | null) => void>(() => {});
  const chatSessions = useChatSessions({
    activeSessionId,
    scopeKey: authScopeKey,
    setActiveSessionId,
    setMessages,
    onRestoreReceipt: (r) => receiptRestoreRef.current(r),
  });
  const {
    pinnedMessages,
    refreshPinned,
    togglePinMessage,
    unpinMessage,
  } = usePinnedMessages(authScopeKey, setMessages);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightMsgTimerRef = useRef<number | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('today');
  const [desktopView, setDesktopView] = useState<DesktopWorkspaceView>('ai');
  const [adminBadgeCount, setAdminBadgeCount] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [toolModalTab, setToolModalTab] = useState<DesktopToolModalTab>(null);
  const [scheduleViewMode, setScheduleViewMode] = useState<ScheduleViewMode>('timeline');
  const [mobileDockTab, setMobileDockTab] = useState<MobileDockTab>('ai');
  const [celebrateTrigger, setCelebrateTrigger] = useState(0);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [createDateModal, setCreateDateModal] = useState<string | null>(null);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [dailyRitualOpen, setDailyRitualOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [brainDumpOpen, setBrainDumpOpen] = useState(false);
  const [settingsPopoverOpen, setSettingsPopoverOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [commandPaletteSignal, setCommandPaletteSignal] = useState(0);
  const pendingBillingIntentRef = useRef<
    { type: 'checkout'; plan: Exclude<PlanTier, 'FREE'>; cycle: BillingCycle } | { type: 'student' } | null
  >(null);
  const [settingsTabRequest, setSettingsTabRequest] = useState<{ tab: SettingsTabId; seq: number }>({ tab: 'profile', seq: 0 });
  const [expandChatSignal, setExpandChatSignal] = useState(0);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>(() => readInitialViewMode());
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState(() => readGuestEntered());
  const [landingAuthOpen, setLandingAuthOpen] = useState(false);
  const [workspaceAuthOpen, setWorkspaceAuthOpen] = useState(false);
  const [workspaceAuthNotice, setWorkspaceAuthNotice] = useState<string | null>(null);
  const [hasFocusedOnce, setHasFocusedOnce] = useState(false);
  const autoOpenedForKeyRef = useRef<string | null>(null);
  const importingGuestUidRef = useRef<string | null>(null);
  const { pendingUpdate, checkStatus, applyUpdateNow, checkNow } = useAppVersionCheck();

  const showLanding = (!isAuthInitializing || viewMode !== 'auto') && (viewMode === 'landing' || (viewMode === 'auto' && !user && !hasEnteredWorkspace));
  const canReturnToWorkspace = Boolean(user) || hasEnteredWorkspace;

  useEffect(() => {
    if (viewMode === 'workspace' || user) {
      setHasEnteredWorkspace(true);
      persistViewState('workspace', true);
    }
  }, [user, viewMode]);

  const enterWorkspaceView = () => {
    setHasEnteredWorkspace(true); setViewMode('workspace'); persistViewState('workspace', true);
    if (typeof window !== 'undefined' && !window.location.search.includes('view=workspace')) {
      window.history.replaceState({}, '', '/?view=workspace');
    }
    trackEvent(ANALYTICS_EVENTS.WORKSPACE_OPENED, { signed_in: Boolean(user) });
  };
  const openLandingView = () => { setHasEnteredWorkspace(true); setViewMode('landing'); persistViewState('landing', false); };

  const cloud = useFirestoreSync(user?.uid ?? null, tasks, settings ?? DEFAULT_USER_SETTING, Boolean(settings?.localOnlyLock));
  const activeTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudTasks : tasks;
  const activeImportantTasks = cloud.cloudEnabled && cloud.tasksLoaded ? cloud.cloudImportantTasks : importantTasks;
  const activeSettings = (cloud.cloudEnabled ? cloud.cloudSettings : settings) ?? DEFAULT_USER_SETTING;
  const settingsReady = cloud.cloudEnabled ? cloud.settingsLoaded : settings !== null;
  const today = useMemo(() => getVietnamToday(), []);
  const { status: networkStatus, reconnectNow } = useNetworkStatus({
    localOnlyLock: Boolean(activeSettings.localOnlyLock),
    socketConnected: isConnected,
  });

  useEffect(() => {
    if (showLanding || !settingsReady) return;
    const scopeKey = user?.uid ?? 'guest';
    if (!activeSettings.onboardingCompleted && autoOpenedForKeyRef.current !== scopeKey) {
      autoOpenedForKeyRef.current = scopeKey;
      setOnboardingOpen(true);
    }
  }, [activeSettings.onboardingCompleted, settingsReady, showLanding, user?.uid]);

  useEffect(() => {
    if (!showLanding) return undefined;
    const lenis = new Lenis({ duration: 1.05, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => { lenis.raf(time); rafId = window.requestAnimationFrame(raf); };
    rafId = window.requestAnimationFrame(raf);
    return () => { window.cancelAnimationFrame(rafId); lenis.destroy(); };
  }, [showLanding]);

  useThemeSync(settingsReady ? activeSettings.theme : undefined);
  useEffect(() => { setAnalyticsLocked(Boolean(activeSettings.localOnlyLock)); }, [activeSettings.localOnlyLock]);
  useEffect(() => { soundManager.configure({ enabled: activeSettings.sfxEnabled, volume: activeSettings.sfxVolume }); }, [activeSettings.sfxEnabled, activeSettings.sfxVolume]);

  const {
    summary: billingSummary,
    aiUsage,
    usageLoading,
    reasoningMode,
    setReasoningMode,
    currentPlan,
    entitlements,
    upgradeModalOpen,
    setUpgradeModalOpen,
    preselectedPlan,
    checkoutTarget,
    setCheckoutTarget,
    successReceipt,
    setSuccessReceipt,
    historyOpen,
    setHistoryOpen,
    studentModalOpen,
    setStudentModalOpen,
    transactions: billingTransactions,
    gateNotice,
    setGateNotice,
    quotaNotice,
    setQuotaNotice,
    refreshBilling,
    refreshAiUsage,
    openUpgradeModal,
    startCheckout,
    confirmPayment,
    loadHistory,
    inspectTransactionReceipt,
    applyStudentClaimResult,
    triggerGateError,
    triggerQuotaError,
  } = useBilling(authScopeKey);

  useEffect(() => {
    const onOpenAuth = (ev: Event) => {
      const reason = (ev as CustomEvent<{ reason?: string }> | undefined)?.detail?.reason;
      setWorkspaceAuthNotice(typeof reason === 'string' && reason.trim() ? reason : null);
      setWorkspaceAuthOpen(true);
    };
    const onHistory = () => void loadHistory();
    const onFeedback = () => setFeedbackOpen(true);
    window.addEventListener('pp:open-auth-modal', onOpenAuth);
    window.addEventListener('pp:open-billing-history', onHistory);
    window.addEventListener('pp:open-product-feedback', onFeedback);
    return () => {
      window.removeEventListener('pp:open-auth-modal', onOpenAuth);
      window.removeEventListener('pp:open-billing-history', onHistory);
      window.removeEventListener('pp:open-product-feedback', onFeedback);
    };
  }, [loadHistory]);

  useEffect(() => {
    if (!user || !pendingBillingIntentRef.current) return;
    const intent = pendingBillingIntentRef.current;
    pendingBillingIntentRef.current = null;
    if (intent.type === 'checkout') {
      void startCheckout(intent.plan, intent.cycle, 'DEMO_INSTANT').catch(() => {});
    } else if (intent.type === 'student') {
      setStudentModalOpen(true);
    }
  }, [setStudentModalOpen, startCheckout, user]);

  const {
    isAgentExecuting, localFallbackMode, setLocalFallbackMode, guestLimitReached, setGuestLimitReached, prefillDraft, prefillSeq, requestPrefillDraft, agentStage, liveSteps, thinkingStartedAt, streamingText, followUpChips, latestReceipt, appliedPlanIds, setLatestReceipt, providerStatus,
    rescheduleToast, dismissRescheduleToast, handleRescheduleTaskTime,
    handleUpdateSettings, handleCreateTask, handleEditSave, handleToggleTask, handleToggleImportant,
    handleDeleteTask, handleReorderTasks, handleSendMessage, handleRegenerateMessage, handleEditAndResend, handleBatchAddPlanTasks, handleReschedulePendingToTomorrow, handleAbortAgent,
    handleUndoAgent, handleClearMessages,
  } = useWorkspaceActions({
    cloud, isAuthenticated: Boolean(user), messages, activeSettings, activeTasks, activeSessionId, today, isConnected, setTasks, setSettings, setMessages, syncNow, highlightTasks,
    onCelebrate: () => setCelebrateTrigger((n) => n + 1),
    onExpandChat: () => { setExpandChatSignal((n) => n + 1); setMobileDockTab('ai'); },
    onSessionActivity: (sid, sessionTitle, userMessageText) => {
      if (sid && sid !== activeSessionId) setActiveSessionId(sid);
      chatSessions.bumpSessionMeta(sid, sessionTitle, userMessageText);
      void chatSessions.refreshSessions(false);
    },
    currentPlan,
    reasoningMode,
    onPlanGateError: triggerGateError,
    onQuotaError: triggerQuotaError,
    onBillingUsed: () => void refreshBilling(),
  });
  receiptRestoreRef.current = setLatestReceipt;

  useEffect(() => {
    if (isAuthInitializing || !user?.uid) return;
    const snap = readGuestChatSnapshot();
    if (!snap || snap.messages.length === 0 || importingGuestUidRef.current === user.uid) return;
    importingGuestUidRef.current = user.uid;
    void chatSessions.importGuestChat(snap).then((res) => {
      if (res) {
        setGuestLimitReached(false);
        setActiveTab('today');
        setDesktopView('ai');
        setMobileDockTab('ai');
        if (res.pendingPrompt?.trim()) requestPrefillDraft(res.pendingPrompt);
      } else {
        importingGuestUidRef.current = null;
      }
    });
  }, [chatSessions, isAuthInitializing, requestPrefillDraft, setGuestLimitReached, user?.uid]);

  const { nudge, triggerNudge, dismissNudge } = useWorkReminderNudge(activeTasks, activeSettings, today, showLanding || Boolean(focusTask));

  useEffect(() => {
    const onOpenWhatsNew = () => setWhatsNewOpen(true);
    window.addEventListener('pp:open-whats-new', onOpenWhatsNew);
    return () => window.removeEventListener('pp:open-whats-new', onOpenWhatsNew);
  }, []);

  useEffect(() => {
    if (showLanding) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setActiveTab('today');
        setMobileDockTab('ai');
        setDesktopView('ai');
        void chatSessions.createSession(user?.uid ?? null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatSessions, showLanding, user?.uid]);

  const handleToggleLightDark = () => {
    const activeDomTheme = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
    const isCurrentlyDark = (activeDomTheme || activeSettings.theme) === 'OBSIDIAN_DARK';
    const nextTheme = isCurrentlyDark ? 'PASTEL_CREAM' : 'OBSIDIAN_DARK';
    applyThemeToDocument(nextTheme, true);
    void handleUpdateSettings({ theme: nextTheme });
  };

  useEffect(() => {
    if (isAuthInitializing || adminChecking) return;
    if (user && isAdmin) {
      if (isAdminRouteUrl()) {
        setHasEnteredWorkspace(true);
        setViewMode('workspace');
        setActiveTab('admin');
        setDesktopView('admin');
      }
      return;
    }
    setAdminBadgeCount(0);
    if (isAdminRouteUrl() || activeTab === 'admin' || desktopView === 'admin') {
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/?view=workspace');
      }
      setActiveTab('today');
      setDesktopView('ai');
      setMobileDockTab('ai');
    }
  }, [activeTab, adminChecking, desktopView, isAdmin, isAuthInitializing, user]);

  useEffect(() => {
    if (!user || !isAdmin || adminChecking) return;
    let active = true;
    void apiFetch('/api/admin/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((ov: { pendingTransactions?: number; unresolvedErrors?: number } | null) => {
        if (!active || !ov) return;
        setAdminBadgeCount((ov.pendingTransactions ?? 0) + (ov.unresolvedErrors ?? 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [adminChecking, isAdmin, user]);

  const handleDesktopRailView = (view: DesktopWorkspaceView) => {
    if (view === 'admin') {
      if (!user || !isAdmin) return;
      setDesktopView('admin');
      setActiveTab('admin');
      if (typeof window !== 'undefined') window.history.replaceState({}, '', '/?view=admin');
      return;
    }
    if (isAdminRouteUrl() && typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/?view=workspace');
    }
    setDesktopView(view);
    if (view === 'calendar') setActiveTab('calendar');
    else if (view === 'settings') {
      setActiveTab('settings');
      setMobileDockTab('settings');
    } else {
      setActiveTab('today');
      setMobileDockTab(view === 'ai' ? 'ai' : 'schedule');
    }
  };

  const handleHeaderTabChange = (tab: DashboardTab) => {
    if (tab === 'admin') {
      if (!user || !isAdmin) return;
      setActiveTab('admin');
      setDesktopView('admin');
      return;
    }
    if (isAdminRouteUrl() && typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/?view=workspace');
    }
    setActiveTab(tab);
    if (tab === 'settings') { setMobileDockTab('settings'); setDesktopView('settings'); }
    else if (tab === 'calendar') { setMobileDockTab('schedule'); setDesktopView('calendar'); }
    else { setMobileDockTab('ai'); setDesktopView('ai'); }
  };

  const handleDockSelect = (dock: MobileDockTab) => {
    if (isAdminRouteUrl() && typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/?view=workspace');
    }
    setMobileDockTab(dock);
    setActiveTab(dock === 'settings' ? 'settings' : 'today');
    if (dock === 'ai') setDesktopView('ai');
    else if (dock === 'schedule') setDesktopView('today');
    else setDesktopView('settings');
  };

  const navigateToSchedule = (mode: ScheduleViewMode = 'timeline', nudgeTitle?: string, nudgeBody?: string) => {
    setActiveTab('today');
    setDesktopView('today');
    setMobileDockTab('schedule');
    setScheduleViewMode(mode);
    if (nudgeTitle && nudgeBody) triggerNudge(nudgeTitle, nudgeBody);
  };

  const handleApplyAiSchedule = async (candidates: Parameters<typeof handleBatchAddPlanTasks>[0], messageId?: string) => {
    await handleBatchAddPlanTasks(candidates, messageId);
    navigateToSchedule('timeline', 'Đã áp dụng lịch trình', 'Đã chuyển sang trang Lịch trình · Trục giờ.');
  };

  const handleMobileDrawerNavigate = (dest: MobileDrawerDestination) => {
    if (dest === 'admin') {
      if (!user || !isAdmin) return;
      setActiveTab('admin');
      setDesktopView('admin');
      if (typeof window !== 'undefined') window.history.replaceState({}, '', '/?view=admin');
      return;
    }
    if (isAdminRouteUrl() && typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/?view=workspace');
    }
    if (dest === 'calendar') { setActiveTab('calendar'); setMobileDockTab('schedule'); setDesktopView('calendar'); }
    else if (dest === 'settings') { setActiveTab('settings'); setMobileDockTab('settings'); setDesktopView('settings'); }
    else { setActiveTab('today'); setMobileDockTab(dest); setDesktopView(dest === 'ai' ? 'ai' : 'today'); }
  };

  const openFocusForTask = (task: Task) => {
    setHasFocusedOnce(true);
    setFocusTask(task);
  };

  const startDeepWork = () => {
    const next = activeTasks.filter((tk) => !tk.isCompleted).sort((a, b) => (a.dueDate + (a.dueTime ?? '99:99')).localeCompare(b.dueDate + (b.dueTime ?? '99:99')))[0];
    openFocusForTask(next ?? buildSampleTasks(today)[0]);
  };

  const paletteActions = {
    onCreateTask: () => setCreateDateModal(today),
    onOpenAi: () => { handleDockSelect('ai'); setExpandChatSignal((n) => n + 1); },
    onOpenToday: () => { handleDockSelect('schedule'); },
    onOpenDeepWork: startDeepWork,
    onOpenSettings: () => { handleDockSelect('settings'); },
    onSetTheme: (mode: 'light' | 'dark') => {
      const theme = mode === 'dark' ? 'OBSIDIAN_DARK' : 'PASTEL_CREAM';
      applyThemeToDocument(theme, true);
      void handleUpdateSettings({ theme });
    },
  };

  const pendingCount = activeTasks.filter((t) => !t.isCompleted).length;
  const userDisplayName = activeSettings.displayName?.trim() || user?.displayName?.trim() || user?.email?.split('@')[0] || 'Bạn';
  const accountTierLabel = Boolean(activeSettings.localOnlyLock)
    ? 'Local Mode'
    : currentPlan === 'ULTRA_PRO'
      ? 'Ultra Pro'
      : currentPlan === 'PRO'
        ? 'Pro'
        : 'Free';
  const roleBadgeLabel = activeSettings.customRoleTitle?.trim() || getStudioExtensionCopy(lang).persona.roles[activeSettings.profession];
  const isNightShift = isCrossMidnightShift(activeSettings.workStartHour, activeSettings.workEndHour);
  const showDesktopChat = activeTab === 'today' && desktopView === 'ai';
  const showDesktopTasks = activeTab === 'today' && desktopView === 'today';
  const mobileDrawerDest: MobileDrawerDestination = activeTab === 'admin' ? 'admin' : activeTab === 'calendar' ? 'calendar' : activeTab === 'settings' ? 'settings' : mobileDockTab === 'ai' ? 'ai' : 'schedule';

  const openSettingsTab = (tab: SettingsTabId) => {
    setSettingsTabRequest((prev) => ({ tab, seq: prev.seq + 1 }));
    setActiveTab('settings');
    setDesktopView('settings');
    setMobileDockTab('settings');
  };

  const handleJumpToPinnedMessage = async (item: PinnedMessageItem) => {
    setActiveTab('today');
    setDesktopView('ai');
    setMobileDockTab('ai');
    if (item.sessionId && item.sessionId !== activeSessionId) {
      await chatSessions.selectSession(item.sessionId);
    }
    setHighlightedMessageId(item.id);
    if (highlightMsgTimerRef.current) window.clearTimeout(highlightMsgTimerRef.current);
    highlightMsgTimerRef.current = window.setTimeout(() => setHighlightedMessageId(null), 2600);
  };

  const handleTogglePinMessage = (msg: ChatMessage) => {
    const sessTitle = chatSessions.sessions.find((s) => s.id === (msg.sessionId ?? activeSessionId))?.title;
    void togglePinMessage(msg, sessTitle);
  };

  const handleConvertPinnedToTask = async (item: PinnedMessageItem) => {
    const cleanTitle = item.content.replace(/\s+/g, ' ').trim().slice(0, 90) || 'Nhắc việc từ trợ lý';
    await handleCreateTask({
      title: cleanTitle,
      description: 'Tạo từ mục Tin đã nhắc trong AI Companion',
      category: 'PERSONAL',
      priority: 'HIGH',
      dueDate: today,
      dueTime: null,
      isImportantDay: false,
      repeatType: 'NONE',
    });
    triggerNudge('Đã thêm vào lịch hôm nay', cleanTitle);
  };

  const toggleShiftDayNight = () => {
    const nextShift = isNightShift ? SHIFT_PRESETS.DAY : SHIFT_PRESETS.NIGHT;
    void handleUpdateSettings({
      workStartHour: nextShift.workStartHour,
      workEndHour: nextShift.workEndHour,
      ...(isNightShift ? {} : { energyPeak: 'NIGHT_OWL' as const }),
    });
  };

  if (isAuthInitializing && viewMode === 'auto') {
    return (
      <motion.div key="auth-splash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: VIEW_EASE }} className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4">
        <div className="luxury-glass flex items-center gap-3 rounded-3xl px-5 py-3.5">
          <BrandLogo size="md" className="animate-pulse" />
          <div>
            <div className="font-display text-sm font-bold text-[var(--text-primary)]">{t.common.appName}</div>
            <div className="text-xs text-[var(--text-muted)]">{t.common.loadingRestore}</div>
          </div>
        </div>
      </motion.div>
    );
  }

  if (showLanding) {
    return (
      <motion.div data-page-context="Portfolio / Landing" key="landing-view" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: VIEW_EASE }}>
        <LandingShowcase
          canReturnToWorkspace={canReturnToWorkspace}
          activeTheme={activeSettings.theme}
          onSelectTheme={(theme) => { applyThemeToDocument(theme, true); void handleUpdateSettings({ theme }); }}
          onOpenAuth={() => setLandingAuthOpen(true)}
          onEnterWorkspace={enterWorkspaceView}
        />
        <AuthModal open={landingAuthOpen} onClose={() => setLandingAuthOpen(false)} onContinueAsGuest={enterWorkspaceView} />
      </motion.div>
    );
  }

  const activePageContext =
    activeTab === 'settings'
      ? 'Workspace · Settings'
      : activeTab === 'calendar'
        ? 'Workspace · Calendar'
        : desktopView === 'today' || mobileDockTab === 'schedule'
          ? `Workspace · Schedule (${scheduleViewMode})`
          : 'Workspace · AI Assistant';

  return (
    <motion.div data-page-context={activePageContext} key="workspace-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: VIEW_EASE }} className="flex h-dvh flex-col overflow-hidden">
      <MobileFloatingHeader
        profession={activeSettings.profession}
        customRoleTitle={activeSettings.customRoleTitle}
        networkStatus={networkStatus}
        onReconnectNow={reconnectNow}
        onOpenDrawer={() => setMobileDrawerOpen(true)}
        onCreateChat={() => { setActiveTab('today'); setMobileDockTab('ai'); void chatSessions.createSession(user?.uid ?? null); }}
        onSelectProfession={(profession) => handleUpdateSettings({ profession })}
        onOpenStudio={() => setOnboardingOpen(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <DesktopNavRail
          activeView={desktopView}
          activeTool={toolModalTab}
          sidebarOpen={sidebarOpen}
          currentPlan={currentPlan}
          isAdmin={Boolean(user && isAdmin)}
          adminBadgeCount={adminBadgeCount}
          onOpenPlanUpgrade={openUpgradeModal}
          onSelectView={(view) => {
            if (view !== 'ai') setSidebarOpen(false);
            handleDesktopRailView(view);
          }}
          onToggleSidebar={() => {
            if (desktopView !== 'ai' || toolModalTab !== null) {
              setToolModalTab(null);
              handleDesktopRailView('ai');
              setSidebarOpen(true);
            } else {
              setSidebarOpen((v) => !v);
            }
          }}
          onOpenTool={(tool) => {
            setSidebarOpen(false);
            setToolModalTab(tool);
          }}
        />

        <DesktopSessionSidebar
          open={sidebarOpen && desktopView === 'ai' && !toolModalTab}
          sessions={chatSessions.sessions}
          activeSessionId={activeSessionId}
          disabled={isAgentExecuting}
          userDisplayName={userDisplayName}
          userPhotoUrl={user?.photoURL ?? null}
          accountTierLabel={accountTierLabel}
          currentPlan={currentPlan}
          onOpenPlanUpgrade={openUpgradeModal}
          onCreateSession={async () => { setActiveTab('today'); setMobileDockTab('ai'); setDesktopView('ai'); await chatSessions.createSession(user?.uid ?? null); }}
          onSelectSession={async (id) => { setActiveTab('today'); setMobileDockTab('ai'); setDesktopView('ai'); await chatSessions.selectSession(id); }}
          onRenameSession={chatSessions.renameSession}
          onDeleteSession={async (id) => { await chatSessions.deleteSession(id); void refreshPinned(); }}
          onToggleSettingsPopover={() => setSettingsPopoverOpen((v) => !v)}
          pinnedMessages={pinnedMessages}
          onJumpToPinnedMessage={(item) => void handleJumpToPinnedMessage(item)}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <LuxuryHeader
            activeTab={activeTab}
            onChangeTab={handleHeaderTabChange}
            networkStatus={networkStatus}
            onReconnectNow={reconnectNow}
            hasPendingUpdate={Boolean(pendingUpdate)}
            onApplyUpdate={applyUpdateNow}
            professionLabel={roleBadgeLabel}
            userDisplayName={userDisplayName}
            workStartHour={activeSettings.workStartHour}
            workEndHour={activeSettings.workEndHour}
            localOnlyLock={Boolean(activeSettings.localOnlyLock)}
            currentPlan={currentPlan}
            onOpenPlanUpgrade={openUpgradeModal}
            onOpenDailyRitual={() => setDailyRitualOpen(true)}
          />

          <div className={`mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col px-3 pt-1 sm:px-5 lg:px-6 lg:py-4 ${activeTab === 'today' && mobileDockTab === 'ai' ? 'overflow-hidden pb-1' : 'mobile-scroll-touch overflow-y-auto pb-8 lg:overflow-hidden lg:pb-4'}`}>
            <div className="shrink-0">
              <IosInstallAndPushBanner />
              {activeTab === 'today' && (
                <OnboardingChecklist
                  scopeKey={user?.uid ?? 'guest'}
                  hasNightOrConfiguredShift={isNightShift || activeSettings.workStartHour !== '09:00' || activeSettings.workEndHour !== '18:00'}
                  hasAiMessages={messages.length > 0}
                  hasFocusedOnce={hasFocusedOnce}
                  onToggleShift={toggleShiftDayNight}
                  onOpenAi={() => handleDockSelect('ai')}
                  onStartQuickFocus={startDeepWork}
                />
              )}
            </div>

            {activeTab === 'today' && (
              <main className="flex min-h-0 flex-1 flex-col">
                <div className={`${mobileDockTab === 'ai' ? 'animate-fade-slide-in flex min-h-0 flex-1 flex-col' : 'hidden'} ${showDesktopChat ? 'animate-fade-slide-in lg:mx-auto lg:flex lg:min-h-0 lg:w-full lg:max-w-4xl lg:flex-1 lg:flex-col' : 'lg:hidden'}`}>
                  <CompanionChatCard
                    vibe={activeSettings.aiVibe} companionName={activeSettings.companionName}
                    companionPersona={activeSettings.companionPersona} userAddressing={activeSettings.userAddressing}
                    userDisplayName={userDisplayName}
                    workStartHour={activeSettings.workStartHour}
                    workEndHour={activeSettings.workEndHour}
                    profession={activeSettings.profession} customRoleTitle={activeSettings.customRoleTitle}
                    aiProvider={activeSettings.aiProvider} providerStatus={providerStatus}
                    expandSignal={expandChatSignal} messages={messages} streamingText={streamingText} followUpChips={followUpChips}
                    sessions={chatSessions.sessions} activeSessionId={activeSessionId}
                    celebrateTrigger={celebrateTrigger} externalTyping={false} hideDesktopHistory
                    guestLimitReached={guestLimitReached}
                    prefillDraft={prefillDraft}
                    prefillSeq={prefillSeq}
                    canWebScan={entitlements.canWebScan}
                    planGateNotice={gateNotice}
                    onDismissGateNotice={() => setGateNotice(null)}
                    reasoningMode={reasoningMode}
                    aiUsage={aiUsage}
                    usageLoading={usageLoading}
                    quotaNotice={quotaNotice}
                    onSelectReasoningMode={setReasoningMode}
                    onRefreshUsage={refreshAiUsage}
                    onDismissQuotaNotice={() => setQuotaNotice(null)}
                    onOpenPlanUpgrade={openUpgradeModal}
                    onOpenAuthForLimit={() => window.dispatchEvent(new CustomEvent('pp:open-auth-modal'))}
                    onOpenLiveVoice={() => { unlockSpeechAndAudio(); setLiveVoiceOpen(true); }}
                    onTriggerStudioCard={(cardId) => {
                      if (cardId === 'disk') setToolModalTab('disk');
                      else if (cardId === 'audit') setToolModalTab('audit');
                    }}
                    isAgentExecuting={isAgentExecuting} localFallbackMode={localFallbackMode} onToggleLocalMode={setLocalFallbackMode} agentStage={agentStage} liveSteps={liveSteps} thinkingStartedAt={thinkingStartedAt}
                    latestReceipt={latestReceipt} appliedPlanIds={appliedPlanIds}
                    onChangeProvider={(aiProvider) => handleUpdateSettings({ aiProvider })}
                    onSelectCompanion={(companionName) => void handleUpdateSettings({ companionName })}
                    onOpenStudio={() => setOnboardingOpen(true)}
                    onSendMessage={handleSendMessage} onRegenerateMessage={handleRegenerateMessage} onEditAndResend={handleEditAndResend}
                    onSelectSession={chatSessions.selectSession} onCreateSession={async () => { await chatSessions.createSession(user?.uid ?? null); }}
                    onRenameSession={chatSessions.renameSession} onDeleteSession={async (id) => { await chatSessions.deleteSession(id); void refreshPinned(); }}
                    onAbortAgent={handleAbortAgent} onUndoAgent={handleUndoAgent} onClearMessages={async () => { await handleClearMessages(); void refreshPinned(); }}
                    onBatchAddTasks={handleApplyAiSchedule}
                    onViewSchedule={() => navigateToSchedule('timeline')}
                    pinnedMessages={pinnedMessages}
                    highlightedMessageId={highlightedMessageId}
                    onTogglePinMessage={handleTogglePinMessage}
                    onUnpinMessage={(id) => void unpinMessage(id)}
                    onJumpToPinnedMessage={(item) => void handleJumpToPinnedMessage(item)}
                    onConvertPinnedToTask={(item) => void handleConvertPinnedToTask(item)}
                  />
                </div>

                <div className={`${mobileDockTab === 'schedule' ? 'animate-fade-slide-in block' : 'hidden'} ${showDesktopTasks ? 'animate-fade-slide-in lg:mx-auto lg:block lg:h-full lg:w-full lg:max-w-6xl lg:overflow-y-auto lg:pr-1 custom-scrollbar' : 'lg:hidden'}`}>
                  <TaskListCard
                    tasks={activeTasks} defaultDate={today}
                    profession={activeSettings.profession} customRoleTitle={activeSettings.customRoleTitle}
                    energyPeak={activeSettings.energyPeak} breakPreference={activeSettings.breakPreference}
                    dailyFocusGoal={activeSettings.dailyFocusGoal} dailyBriefingNote={activeSettings.dailyBriefingNote}
                    workStartHour={activeSettings.workStartHour} workEndHour={activeSettings.workEndHour}
                    settings={activeSettings}
                    viewMode={scheduleViewMode} onChangeViewMode={setScheduleViewMode} highlightedTaskIds={highlightedTaskIds}
                    canMultiDayAutoSchedule={entitlements.canMultiDayAutoSchedule}
                    canExportReport={entitlements.canExportReport}
                    onOpenPlanUpgrade={openUpgradeModal}
                    onMultiDayAutoSchedule={() => {
                      void apiFetch('/api/ai/auto-schedule', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ dueDate: today, multiDay: true }),
                      }).then(async (res) => {
                        if (res.status === 403) {
                          const err = (await res.json().catch(() => ({}))) as { error?: string };
                          triggerGateError('FEATURE_REQUIRES_ULTRA', err.error || 'Yêu cầu Ultra Pro.', 'ULTRA_PRO');
                          openUpgradeModal('ULTRA_PRO');
                          return;
                        }
                        await syncNow();
                        triggerNudge('Đã xếp lịch đa ngày', 'Lịch trình đã được tối ưu theo quỹ giờ trống.');
                      });
                    }}
                    onExportReport={() => {
                      void apiFetch('/api/billing/export-report').then(async (res) => {
                        if (res.status === 403) {
                          const err = (await res.json().catch(() => ({}))) as { error?: string };
                          triggerGateError('FEATURE_REQUIRES_ULTRA', err.error || 'Yêu cầu Ultra Pro.', 'ULTRA_PRO');
                          openUpgradeModal('ULTRA_PRO');
                          return;
                        }
                        if (!res.ok) return;
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `pixel-planner-report-${today}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      });
                    }}
                    onFocusTask={openFocusForTask} onQuickCreateDate={(d) => setCreateDateModal(d)} onOpenBrainDump={() => setBrainDumpOpen(true)}
                    onOpenAi={() => handleDockSelect('ai')}
                    onToggle={handleToggleTask} onToggleImportant={handleToggleImportant} onEdit={setEditingTask} onDelete={handleDeleteTask} onReorder={handleReorderTasks}
                    onRescheduleTask={(task, nextDueTime, nextDurationMin) => void handleRescheduleTaskTime(task, nextDueTime, nextDurationMin)}
                  />
                </div>
              </main>
            )}

            {activeTab === 'calendar' && (
              <main className="animate-fade-slide-in min-h-0 flex-1 overflow-y-auto custom-scrollbar">
                <Suspense fallback={null}>
                  <CalendarView tasks={activeTasks} importantTasks={activeImportantTasks} onOpenCreateForDate={(d) => setCreateDateModal(d)} onToggleTask={handleToggleTask} onEditTask={setEditingTask} onDeleteTask={handleDeleteTask} />
                </Suspense>
              </main>
            )}

            {activeTab === 'settings' && (
              <main className="animate-fade-slide-in mobile-scroll-touch min-h-0 flex-1 overflow-x-hidden overflow-y-auto pt-2 custom-scrollbar">
                <Suspense fallback={null}>
                  <Settings
                    settings={activeSettings}
                    requestedTab={settingsTabRequest.tab}
                    requestedTabSeq={settingsTabRequest.seq}
                    onUpdate={handleUpdateSettings}
                    onSyncAll={syncNow}
                    onOpenLanding={openLandingView}
                  />
                </Suspense>
              </main>
            )}

            {activeTab === 'admin' && user && isAdmin && (
              <main className="animate-fade-slide-in mobile-scroll-touch min-h-0 flex-1 overflow-x-hidden overflow-y-auto pt-2 custom-scrollbar">
                <Suspense fallback={null}>
                  <AdminOpsDashboard
                    adminEmail={user.email || ''}
                    onBadgeCountChange={setAdminBadgeCount}
                    onUnauthorized={() => {
                      if (typeof window !== 'undefined') window.history.replaceState({}, '', '/?view=workspace');
                      setActiveTab('today');
                      setDesktopView('ai');
                      setMobileDockTab('ai');
                    }}
                  />
                </Suspense>
              </main>
            )}
          </div>
        </div>
      </div>

      <DesktopStatusBar
        workStartHour={activeSettings.workStartHour}
        workEndHour={activeSettings.workEndHour}
        networkStatus={networkStatus}
        activeTheme={activeSettings.theme}
        onToggleThemeMode={handleToggleLightDark}
        otaCheckStatus={checkStatus}
        onCheckForUpdate={() => void checkNow()}
      />

      <MobileNavDrawer
        open={mobileDrawerOpen}
        activeDestination={mobileDrawerDest}
        activeTheme={activeSettings.theme}
        sessions={chatSessions.sessions}
        activeSessionId={activeSessionId}
        pendingCount={pendingCount}
        isAdmin={Boolean(user && isAdmin)}
        adminBadgeCount={adminBadgeCount}
        onClose={() => setMobileDrawerOpen(false)}
        onNavigate={handleMobileDrawerNavigate}
        onOpenBrainDump={() => setBrainDumpOpen(true)}
        onOpenTool={setToolModalTab}
        onOpenNotifications={() => setToolModalTab('notifications')}
        onToggleTheme={handleToggleLightDark}
        onOpenQuickMenu={() => setSettingsPopoverOpen(true)}
        userDisplayName={userDisplayName}
        userPhotoUrl={user?.photoURL ?? null}
        accountTierLabel={accountTierLabel}
        currentPlan={currentPlan}
        isStudentVerified={Boolean(billingSummary?.isStudentVerified)}
        onOpenPlanUpgrade={openUpgradeModal}
        onOpenProductFeedback={() => setFeedbackOpen(true)}
        onCreateSession={async () => { await chatSessions.createSession(user?.uid ?? null); }}
        onSelectSession={chatSessions.selectSession}
        onRenameSession={chatSessions.renameSession}
        onDeleteSession={chatSessions.deleteSession}
      />

      {/* Unified Portal for both Mobile Bottom Sheet & Desktop Popover (always z-999 above z-998 backdrop) */}
      <RailSettingsPopover
        open={settingsPopoverOpen}
        sidebarOpen={sidebarOpen}
        isDark={activeSettings.theme === 'OBSIDIAN_DARK'}
        isNightShift={isNightShift}
        localOnlyLock={Boolean(activeSettings.localOnlyLock)}
        onClose={() => setSettingsPopoverOpen(false)}
        onOpenSettingsTab={openSettingsTab}
        onToggleShiftMode={toggleShiftDayNight}
        onOpenDailyRitual={() => setDailyRitualOpen(true)}
        onToggleThemeMode={handleToggleLightDark}
        onOpenNotifications={() => setToolModalTab('notifications')}
        onOpenCommandPalette={() => setCommandPaletteSignal((n) => n + 1)}
        onToggleLocalLock={() => void handleUpdateSettings({ localOnlyLock: !activeSettings.localOnlyLock })}
        onOpenWhatsNew={() => setWhatsNewOpen(true)}
        onOpenBillingHistory={() => void loadHistory()}
        onOpenProductFeedback={() => setFeedbackOpen(true)}
        isStudentVerified={Boolean(billingSummary?.isStudentVerified)}
      />

      <WhatsNewModal open={whatsNewOpen} onClose={() => setWhatsNewOpen(false)} />

      <WorkspaceToolsModal
        activeTab={toolModalTab}
        tasks={activeTasks}
        canWebScan={entitlements.canWebScan}
        onClose={() => setToolModalTab(null)}
        onChangeTab={setToolModalTab}
        onSendAuditPrompt={async (prompt) => { setActiveTab('today'); setDesktopView('ai'); setMobileDockTab('ai'); await handleSendMessage(prompt, null); }}
        onDeleteTask={handleDeleteTask}
        onTriggerInAppTestNudge={(title, body) => triggerNudge(title, body)}
      />

      <InAppNudgeToast nudge={nudge} onDismiss={dismissNudge} onFocusTask={openFocusForTask} />
      <RescheduleUndoToast toast={rescheduleToast} onDismiss={dismissRescheduleToast} />
      <TwoFactorGateModal />
      <CommandPaletteHost actions={paletteActions} openSignal={commandPaletteSignal} />
      <MobileFloatingAiBar visible={false} busy={isAgentExecuting} onSend={(text) => handleSendMessage(text, null)} onOpenAiTab={() => handleDockSelect('ai')} onOpenLiveVoice={() => { unlockSpeechAndAudio(); setLiveVoiceOpen(true); }} />
      <Suspense fallback={null}>
        {liveVoiceOpen && (
          <VoiceLiveOverlay
            open={liveVoiceOpen}
            companionName={activeSettings.companionName || 'Claude'}
            latestAssistantReply={[...messages].reverse().find((m) => m.role === 'assistant')?.content ?? ''}
            isBusy={isAgentExecuting}
            shiftBriefText={buildShiftBriefing(activeTasks, activeSettings, today).spokenSummary}
            onClose={() => setLiveVoiceOpen(false)}
            onSendVoiceTurn={async (text) => {
              await handleSendMessage(text, null, { voiceMode: true });
              return [...messagesRef.current].reverse().find((m) => m.role === 'assistant')?.content ?? '';
            }}
          />
        )}
        {brainDumpOpen && (
          <BrainDumpModal
            open={brainDumpOpen}
            tasks={activeTasks}
            settings={activeSettings}
            onClose={() => setBrainDumpOpen(false)}
            onApplyBatch={async (candidates) => {
              await handleBatchAddPlanTasks(candidates);
              navigateToSchedule('timeline', 'Đã áp dụng Brain Dump', 'Đã xếp các việc mới vào trang Lịch trình.');
            }}
          />
        )}
      </Suspense>
      <DashboardModals
        today={today} activeSettings={activeSettings} activeTasks={activeTasks}
        editingTask={editingTask} createDateModal={createDateModal} focusTask={focusTask} dailyRitualOpen={dailyRitualOpen} onboardingOpen={onboardingOpen}
        onCloseEdit={() => setEditingTask(null)} onSaveEdit={handleEditSave} onCloseCreate={() => setCreateDateModal(null)} onCreateTask={handleCreateTask}
        onCloseFocus={() => setFocusTask(null)}
        onWrapUpFocus={(completedTask) => {
          const next = activeTasks
            .filter((tk) => !tk.isCompleted && tk.id !== completedTask.id)
            .sort((a, b) => (a.dueDate + (a.dueTime ?? '99:99')).localeCompare(b.dueDate + (b.dueTime ?? '99:99')))[0];
          if (next) openFocusForTask(next);
          else setFocusTask(null);
        }}
        onToggleTask={handleToggleTask} onCloseDailyRitual={() => setDailyRitualOpen(false)} onMovePendingToTomorrow={handleReschedulePendingToTomorrow}
        onCompleteOnboarding={async (patch) => { await handleUpdateSettings(patch); setOnboardingOpen(false); trackEvent(ANALYTICS_EVENTS.COMPANION_CONFIGURED, { profession: patch.profession, companion: patch.companionName }); }}
        onDismissOnboarding={async () => { setOnboardingOpen(false); if (!activeSettings.onboardingCompleted) await handleUpdateSettings({ onboardingCompleted: true }); }}
      />

      <PlanUpgradeModal
        open={upgradeModalOpen}
        summary={billingSummary}
        initialPlan={preselectedPlan}
        onClose={() => setUpgradeModalOpen(false)}
        onSelectCheckout={async (plan, cycle) => {
          if (!user) {
            pendingBillingIntentRef.current = { type: 'checkout', plan, cycle };
            setUpgradeModalOpen(false);
            window.dispatchEvent(
              new CustomEvent('pp:open-auth-modal', {
                detail: {
                  reason:
                    'Đăng nhập tài khoản Pixel Planner để đảm bảo gói dịch vụ & hóa đơn của bạn được lưu trữ an toàn và đồng bộ đa thiết bị.',
                },
              })
            );
            return;
          }
          await startCheckout(plan, cycle, 'DEMO_INSTANT');
        }}
        onOpenStudentOffer={() => {
          if (!user) {
            pendingBillingIntentRef.current = { type: 'student' };
            setUpgradeModalOpen(false);
            window.dispatchEvent(
              new CustomEvent('pp:open-auth-modal', {
                detail: {
                  reason:
                    'Đăng nhập tài khoản Pixel Planner để nhận và lưu gói Pro Sinh viên 6 tháng miễn phí vào hồ sơ của bạn.',
                },
              })
            );
            return;
          }
          setUpgradeModalOpen(false);
          setStudentModalOpen(true);
        }}
        onOpenHistory={() => void loadHistory()}
      />

      <StudentOfferModal
        open={studentModalOpen}
        userEmail={user?.email ?? null}
        onClose={() => setStudentModalOpen(false)}
        onSuccess={applyStudentClaimResult}
      />

      <ProductFeedbackModal
        open={feedbackOpen}
        isStudentVerified={Boolean(billingSummary?.isStudentVerified)}
        onClose={() => setFeedbackOpen(false)}
      />

      <CheckoutModal
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onBack={() => {
          const prevPlan = checkoutTarget?.plan ?? 'PRO';
          setCheckoutTarget(null);
          openUpgradeModal(prevPlan);
        }}
        onConfirmPayment={async (orderCode) => {
          await confirmPayment(orderCode);
        }}
      />

      <PaymentSuccessModal
        receipt={successReceipt}
        onClose={() => setSuccessReceipt(null)}
        onOpenHistory={() => void loadHistory()}
      />

      <BillingHistoryModal
        open={historyOpen}
        summary={billingSummary}
        transactions={billingTransactions}
        onClose={() => setHistoryOpen(false)}
        onViewReceipt={inspectTransactionReceipt}
      />

      <AuthModal
        open={workspaceAuthOpen}
        authNotice={workspaceAuthNotice}
        onClose={() => {
          setWorkspaceAuthOpen(false);
          setWorkspaceAuthNotice(null);
        }}
      />
    </motion.div>
  );
}
