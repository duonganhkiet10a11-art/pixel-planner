import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Compass, Gauge, Lock, Sparkles, UploadCloud, X, Zap } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import { getBillingCopy } from '../i18n/billingCopy';
import { fmtCopy, getStudioCopy } from '../i18n/studioCopy';
import { useChatAttachment } from '../hooks/useChatAttachment';
import { useLocalVoice } from '../hooks/useLocalVoice';
import type { PlanGateNotice } from '../hooks/useBilling';
import type { AgentStage } from '../hooks/useWorkspaceActions';
import { getStudioExtensionCopy } from '../i18n/studioExtensionCopy';
import type {
  AIProvider, AIVibe, AgentReceipt, AiProviderStatusMap, AiUsageSnapshot, ChatMessage, ChatSession, ExecutionStepItem, ParsedAttachment, PinnedMessageItem, PlanTier, Profession, QuotaExhaustedNotice, ReasoningModeId,
} from '../types/models';
import { getProfessionOption } from '../utils/professionPrompts';
import { AiCompanionStage } from './AiCompanionStage';
import { AgentActionReceipt } from './companion/AgentConsoleBar';
import { ChatHistoryDrawer } from './companion/ChatHistoryDrawer';
import { ChatInputForm, ChatMessageStream } from './companion/ChatWidgets';
import { PinnedRemindersBar } from './companion/PinnedRemindersBar';
import { ProactiveStudioCanvas } from './companion/ProactiveStudioCanvas';
import type { PlanTaskCandidate } from './companion/ResearchSourceCard';

interface CompanionChatCardProps {
  vibe?: AIVibe; companionName: string; companionPersona?: string; userAddressing?: string;
  userDisplayName?: string; workStartHour?: string; workEndHour?: string;
  profession?: Profession; customRoleTitle?: string | null; aiProvider: AIProvider; providerStatus: AiProviderStatusMap;
  expandSignal?: number; messages: ChatMessage[]; streamingText?: string; followUpChips?: string[];
  sessions: ChatSession[]; activeSessionId: string | null; celebrateTrigger: number; externalTyping?: boolean;
  isAgentExecuting: boolean; agentStage: AgentStage; liveSteps?: ExecutionStepItem[]; thinkingStartedAt?: number | null;
  localFallbackMode?: boolean; onToggleLocalMode?: (enabled: boolean) => void;
  latestReceipt: AgentReceipt | null;
  appliedPlanIds?: Record<string, boolean>;
  hideDesktopHistory?: boolean;
  guestLimitReached?: boolean;
  prefillDraft?: string | null;
  prefillSeq?: number;
  canWebScan?: boolean;
  planGateNotice?: PlanGateNotice | null;
  onDismissGateNotice?: () => void;
  reasoningMode?: ReasoningModeId;
  aiUsage?: AiUsageSnapshot;
  usageLoading?: boolean;
  quotaNotice?: QuotaExhaustedNotice | null;
  onSelectReasoningMode?: (mode: ReasoningModeId) => void;
  onRefreshUsage?: () => Promise<void> | void;
  onDismissQuotaNotice?: () => void;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onOpenAuthForLimit?: () => void;
  onOpenLiveVoice?: () => void;
  onTriggerStudioCard?: (cardId: 'schedule' | 'disk' | 'audit', autoPrompt?: string) => void;
  onChangeProvider: (provider: AIProvider) => Promise<void>; onSelectCompanion?: (name: string) => void;
  onOpenStudio: () => void; onSendMessage: (content: string, attachment?: ParsedAttachment | null) => Promise<void>;
  onRegenerateMessage: (assistantMessageId: string, promptContent: string) => Promise<void>;
  onEditAndResend: (userMessageId: string, nextContent: string) => Promise<void>;
  onSelectSession: (id: string) => Promise<void>; onCreateSession: () => Promise<void>;
  onRenameSession: (id: string, title: string) => Promise<void>; onDeleteSession: (id: string) => Promise<void>;
  onAbortAgent: () => Promise<void>; onUndoAgent: () => Promise<void>; onClearMessages: () => Promise<void>;
  onBatchAddTasks?: (tasks: PlanTaskCandidate[], messageId?: string) => Promise<void>;
  onViewSchedule?: () => void;
  pinnedMessages?: PinnedMessageItem[];
  highlightedMessageId?: string | null;
  onTogglePinMessage?: (msg: ChatMessage) => void;
  onUnpinMessage?: (messageId: string) => void;
  onJumpToPinnedMessage?: (item: PinnedMessageItem) => void;
  onConvertPinnedToTask?: (item: PinnedMessageItem) => void;
}

const CHIP_ICONS = [CalendarPlus, Zap, Compass, Sparkles] as const;

export function CompanionChatCard({
  companionName, userDisplayName = 'Bạn', workStartHour = '09:00', workEndHour = '18:00',
  profession, customRoleTitle, aiProvider, providerStatus, messages,
  streamingText = '', followUpChips = [], sessions, activeSessionId, celebrateTrigger,
  externalTyping = false, isAgentExecuting, liveSteps = [], thinkingStartedAt = null,
  localFallbackMode = false, onToggleLocalMode,
  latestReceipt, appliedPlanIds = {},
  hideDesktopHistory = false,
  guestLimitReached = false,
  prefillDraft = null,
  prefillSeq = 0,
  canWebScan = true,
  planGateNotice = null,
  onDismissGateNotice,
  reasoningMode = 'MEDIUM',
  aiUsage,
  usageLoading = false,
  quotaNotice = null,
  onSelectReasoningMode,
  onRefreshUsage,
  onDismissQuotaNotice,
  onOpenPlanUpgrade,
  onOpenAuthForLimit,
  onOpenLiveVoice, onTriggerStudioCard,
  onChangeProvider, onSelectCompanion, onOpenStudio, onSendMessage, onRegenerateMessage,
  onEditAndResend, onSelectSession, onCreateSession, onRenameSession, onDeleteSession,
  onAbortAgent, onUndoAgent, onClearMessages, onBatchAddTasks, onViewSchedule,
  pinnedMessages = [],
  highlightedMessageId = null,
  onTogglePinMessage,
  onUnpinMessage,
  onJumpToPinnedMessage,
  onConvertPinnedToTask,
}: CompanionChatCardProps) {
  const { lang } = useTranslation();
  const cCopy = getStudioCopy(lang).chat;
  const offCopy = getStudioExtensionCopy(lang).offline;
  const billingCopy = getBillingCopy(lang);
  const [isChatTyping, setIsChatTyping] = useState(false);
  const [showChipsOverride, setShowChipsOverride] = useState(false);
  const [historyDesktopOpen, setHistoryDesktopOpen] = useState(false);
  const [historyMobileOpen, setHistoryMobileOpen] = useState(false);
  const [focusInputSignal, setFocusInputSignal] = useState(0);
  const [hiddenReceiptId, setHiddenReceiptId] = useState<string | null>(null);
  const prevBusyRef = useRef(isAgentExecuting);
  const sendLockRef = useRef(false);
  const professionMeta = getProfessionOption(profession, customRoleTitle, lang);
  const displayName = companionName.trim() || 'An';
  const hasUserStarted = messages.some((m) => m.role === 'user');
  const isEmptyStage = messages.length === 0 && !streamingText && !isAgentExecuting;
  const showChips = !hasUserStarted || showChipsOverride;
  const { speakingId, speak } = useLocalVoice();

  useEffect(() => {
    if (prevBusyRef.current && !isAgentExecuting) {
      setFocusInputSignal((n) => n + 1);
    }
    prevBusyRef.current = isAgentExecuting;
  }, [isAgentExecuting]);

  const receiptId = latestReceipt?.id ?? null;
  useEffect(() => {
    if (!receiptId) return undefined;
    const timer = window.setTimeout(() => setHiddenReceiptId(receiptId), 6000);
    return () => window.clearTimeout(timer);
  }, [receiptId]);
  const visibleReceipt = receiptId && hiddenReceiptId === receiptId ? null : latestReceipt;

  const handleBatchApply = async (tasks: PlanTaskCandidate[], messageId?: string) => {
    if (!onBatchAddTasks) return;
    try {
      await onBatchAddTasks(tasks, messageId);
    } finally {
      setFocusInputSignal((n) => n + 1);
    }
  };

  const handleUndo = async () => {
    try {
      await onUndoAgent();
    } finally {
      setFocusInputSignal((n) => n + 1);
    }
  };

  const { pendingAttachment, isParsingFile, parsingFileName, attachmentError, isDragActive, processSelectedFile, clearAttachment, dragHandlers } =
    useChatAttachment({ activeSessionId, disabled: isAgentExecuting });

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && !pendingAttachment) || isAgentExecuting || sendLockRef.current) return;
    sendLockRef.current = true;
    try {
      const attachmentToSend = pendingAttachment;
      clearAttachment();
      setIsChatTyping(false);
      setShowChipsOverride(false);
      await onSendMessage(trimmed, attachmentToSend);
    } finally {
      sendLockRef.current = false;
    }
  };

  const handleToggleHistory = () => {
    const isDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
    if (isDesktop && !hideDesktopHistory) setHistoryDesktopOpen((v) => !v);
    else setHistoryMobileOpen((v) => !v);
  };

  const handleRegenerate = (assistantMessageId: string) => {
    if (isAgentExecuting) return;
    const idx = messages.findIndex((m) => m.id === assistantMessageId);
    let promptText = '';
    for (let i = idx - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') { promptText = messages[i].content; break; }
    }
    if (!promptText && messages[idx]) promptText = messages[idx].content;
    if (promptText) void onRegenerateMessage(assistantMessageId, promptText);
  };

  const composerProps = {
    companionName: displayName,
    disabled: isAgentExecuting,
    autoFocusSignal: focusInputSignal,
    pendingAttachment,
    isParsingFile,
    parsingFileName,
    attachmentError,
    aiProvider,
    onChangeProvider: (p: AIProvider) => void onChangeProvider(p),
    onOpenLiveVoice,
    onPickFile: (f: File) => void processSelectedFile(f),
    onRemoveAttachment: clearAttachment,
    onAbort: () => void onAbortAgent(),
    onNewSession: () => void onCreateSession(),
    onTypingChange: setIsChatTyping,
    onSubmitText: sendText,
    prefillDraft,
    prefillSeq,
    canWebScan,
    reasoningMode,
    aiUsage,
    usageLoading,
    onSelectReasoningMode,
    onRefreshUsage,
    onOpenPlanUpgrade,
    onSelectCompanion,
  };

  const renderQuotaEmptyBanner = () =>
    quotaNotice ? (
      <div
        data-testid="quota-exhausted-banner"
        className="w-full max-w-2xl rounded-2xl border border-[#C85A28]/40 bg-[#FAF7F2] p-4 shadow-xs dark:border-[#C85A28]/45 dark:bg-[#1C1917]"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C85A28]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#C85A28]">
              <Gauge className="h-3 w-3" strokeWidth={1.75} />
              <span>
                {quotaNotice.limitType === 'WEEKLY'
                  ? 'Hạn mức tuần'
                  : quotaNotice.limitType === 'MODE'
                    ? 'Chế độ cao cấp'
                    : 'Hạn mức 5 tiếng'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-primary)]">{quotaNotice.message}</p>
          </div>
          {onDismissQuotaNotice && (
            <button
              type="button"
              onClick={onDismissQuotaNotice}
              aria-label="Đóng thông báo hạn mức"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="quota-upgrade-btn"
            onClick={() => onOpenPlanUpgrade?.(quotaNotice.requiredPlan)}
            className="cursor-pointer rounded-xl bg-[#C85A28] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#B24E20]"
          >
            Nâng cấp gói để mở khóa ngay
          </button>
          {quotaNotice.canFallbackLow && onSelectReasoningMode && (
            <button
              type="button"
              data-testid="quota-fallback-low-btn"
              onClick={() => {
                onSelectReasoningMode('LOW');
                onDismissQuotaNotice?.();
              }}
              className="cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C85A28]"
            >
              Chuyển sang chế độ tiết kiệm (Low)
            </button>
          )}
        </div>
      </div>
    ) : null;

  const renderPlanGateBanner = () =>
    planGateNotice ? (
      <div
        data-testid="plan-gate-banner"
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#C85A28]/40 bg-[#FAF7F2] px-3.5 py-2.5 text-xs shadow-xs dark:border-[#C85A28]/45 dark:bg-[#1C1917]"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C85A28]" strokeWidth={1.75} />
          <span className="leading-relaxed text-[var(--text-primary)]">{planGateNotice.message}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-attr="plan-gate-upgrade-btn"
            onClick={() => onOpenPlanUpgrade?.(planGateNotice.requiredPlan)}
            className="cursor-pointer rounded-xl bg-[#C85A28] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#B24E20]"
          >
            {billingCopy.touchpoints.gateActionBtn}
          </button>
          {onDismissGateNotice && (
            <button
              type="button"
              onClick={onDismissGateNotice}
              aria-label="Đóng thông báo"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    ) : null;

  const handleStudioCardClick = (cardId: 'schedule' | 'disk' | 'audit', autoPrompt?: string) => {
    if (cardId === 'schedule' && autoPrompt) {
      void sendText(autoPrompt);
      return;
    }
    onTriggerStudioCard?.(cardId, autoPrompt);
  };

  return (
    <section
      aria-label="AI Companion Studio"
      data-attr="companion-studio-card"
      {...dragHandlers}
      className="relative flex h-full min-h-0 w-full min-w-0 max-w-full flex-col gap-2 overflow-hidden bg-transparent p-0 transition-colors duration-200 lg:h-[calc(100dvh-7.25rem)] lg:max-h-[calc(100dvh-7.25rem)] lg:rounded-3xl lg:border lg:border-[var(--border-hairline)] lg:bg-[var(--bg-surface)] lg:p-5 lg:shadow-[0_12px_32px_-12px_rgba(31,27,24,0.06)]"
    >
      {isDragActive && (
        <div className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--accent-primary)] bg-[var(--surface-subtle)]/90 px-6 text-center backdrop-blur-xs">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm">
            <UploadCloud className="h-6 w-6" />
          </span>
          <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
            {cCopy.dragTitle}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {fmtCopy(cCopy.dragDesc, { name: displayName })}
          </p>
        </div>
      )}

      {/* Compact Studio Header (collapses to slim 1-line bar when chat has messages) */}
      <div className="shrink-0 border-b border-[var(--border-hairline)] pb-2">
        {isEmptyStage ? (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-editorial hidden text-xl font-semibold text-[var(--text-primary)] lg:block sm:text-2xl">
                AI Companion Studio
              </h2>
              <p className="mt-0.5 hidden text-xs text-[var(--text-muted)] lg:block">
                {cCopy.studioSub}
              </p>
              <div className="flex items-center gap-2 lg:hidden">
                <span className="font-editorial text-base font-semibold text-[var(--text-primary)]">
                  AI Companion Studio
                </span>
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                  {displayName}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {onToggleLocalMode && (
                <button
                  type="button"
                  disabled={isAgentExecuting}
                  data-attr="companion-local-mode-btn"
                  aria-pressed={localFallbackMode}
                  onClick={() => onToggleLocalMode(!localFallbackMode)}
                  className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                    localFallbackMode
                      ? 'bg-[#D96B38] text-white shadow-xs'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#D96B38] hover:text-[#D96B38]'
                  }`}
                >
                  <span>{offCopy.localModeChip}</span>
                </button>
              )}
              <AiCompanionStage
                companionName={displayName}
                profession={profession}
                professionLabel={professionMeta.shortLabel}
                aiProvider={aiProvider}
                providerStatus={providerStatus}
                isUserTyping={isChatTyping || externalTyping}
                isAiThinking={isAgentExecuting}
                celebrateTrigger={celebrateTrigger}
                hasMessages={messages.length > 0}
                onToggleHistory={handleToggleHistory}
                onChangeProvider={(p) => void onChangeProvider(p)}
                onOpenStudio={onOpenStudio}
                onClearMessages={() => void onClearMessages()}
              />
            </div>
          </div>
        ) : (
          <div data-testid="compact-studio-bar" className="flex h-8 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                AI Companion Studio
              </span>
              <span className="hidden text-xs text-[var(--text-muted)] sm:inline">·</span>
              <span className="hidden truncate text-[11px] font-medium text-[var(--text-muted)] sm:inline">
                {displayName} ({professionMeta.shortLabel})
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {onToggleLocalMode && (
                <button
                  type="button"
                  disabled={isAgentExecuting}
                  data-attr="companion-local-mode-btn"
                  aria-pressed={localFallbackMode}
                  onClick={() => onToggleLocalMode(!localFallbackMode)}
                  className={`inline-flex min-h-[26px] cursor-pointer items-center gap-1 rounded-full px-2.5 text-[10.5px] font-semibold transition-colors ${
                    localFallbackMode
                      ? 'bg-[#D96B38] text-white shadow-xs'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#D96B38] hover:text-[#D96B38]'
                  }`}
                >
                  <span>{offCopy.localModeChip}</span>
                </button>
              )}
              <AiCompanionStage
                companionName={displayName}
                profession={profession}
                professionLabel={professionMeta.shortLabel}
                aiProvider={aiProvider}
                providerStatus={providerStatus}
                isUserTyping={isChatTyping || externalTyping}
                isAiThinking={isAgentExecuting}
                celebrateTrigger={celebrateTrigger}
                hasMessages={messages.length > 0}
                onToggleHistory={handleToggleHistory}
                onChangeProvider={(p) => void onChangeProvider(p)}
                onOpenStudio={onOpenStudio}
                onClearMessages={() => void onClearMessages()}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 gap-3 overflow-hidden">
        <ChatHistoryDrawer
          openDesktop={hideDesktopHistory ? false : historyDesktopOpen}
          openMobile={historyMobileOpen}
          sessions={sessions}
          activeSessionId={activeSessionId}
          disabled={isAgentExecuting}
          onCloseMobile={() => setHistoryMobileOpen(false)}
          onSelectSession={onSelectSession}
          onCreateSession={onCreateSession}
          onRenameSession={onRenameSession}
          onDeleteSession={onDeleteSession}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden">
          {pinnedMessages.length > 0 && onJumpToPinnedMessage && onUnpinMessage && (
            <PinnedRemindersBar
              pinnedMessages={pinnedMessages}
              onJumpToMessage={onJumpToPinnedMessage}
              onUnpinMessage={onUnpinMessage}
              onConvertToTask={onConvertPinnedToTask}
            />
          )}
          {isEmptyStage ? (
            <>
              {/* Desktop Proactive Studio Stage */}
              <div className="relative hidden min-h-0 flex-1 flex-col items-center justify-center gap-5 px-4 lg:flex bg-[radial-gradient(circle_at_50%_40%,rgba(217,107,56,0.09),transparent_64%)]">
                <ProactiveStudioCanvas
                  userDisplayName={userDisplayName}
                  workStartHour={workStartHour}
                  workEndHour={workEndHour}
                  disabled={isAgentExecuting}
                  canWebScan={canWebScan}
                  onOpenPlanUpgrade={onOpenPlanUpgrade}
                  onTriggerCard={handleStudioCardClick}
                />

                {renderPlanGateBanner() && <div className="w-full max-w-2xl">{renderPlanGateBanner()}</div>}
                {renderQuotaEmptyBanner()}

                <div className="w-full max-w-2xl">
                  <ChatInputForm {...composerProps} variant="centered-pill" />
                </div>

                <div className="no-scrollbar flex w-full max-w-3xl flex-nowrap items-center justify-start gap-1.5 overflow-x-auto pb-0.5 lg:justify-center" aria-label={cCopy.chipsAria}>
                  {professionMeta.promptChips.map((chip, idx) => {
                    const ChipIcon = CHIP_ICONS[idx % CHIP_ICONS.length];
                    return (
                      <button
                        key={chip}
                        type="button"
                        disabled={isAgentExecuting}
                        onClick={() => void sendText(chip)}
                        className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 px-3 py-1 text-[11.5px] font-medium text-[var(--text-primary)] transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[#D96B38] hover:bg-[#D96B38]/[0.06] active:scale-[0.985] disabled:opacity-45"
                      >
                        <ChipIcon className="h-3.5 w-3.5 shrink-0 text-[#D96B38]" strokeWidth={1.75} />
                        <span>{chip}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mobile Edge-to-Edge Empty Stream */}
              <div className="flex min-h-0 flex-1 flex-col lg:hidden">
                <ChatMessageStream
                  messages={messages}
                  streamingText={streamingText}
                  followUpChips={followUpChips}
                  companionName={displayName}
                  greeting={professionMeta.greeting}
                  disabled={isAgentExecuting}
                  liveSteps={liveSteps}
                  thinkingStartedAt={thinkingStartedAt}
                  onAbort={() => void onAbortAgent()}
                  userDisplayName={userDisplayName}
                  workStartHour={workStartHour}
                  workEndHour={workEndHour}
                  onTriggerStudioCard={handleStudioCardClick}
                  appliedPlanIds={appliedPlanIds}
                  receiptKey={latestReceipt?.id ?? ''}
                  onRegenerate={handleRegenerate}
                  onEditResend={(uid, txt) => void onEditAndResend(uid, txt)}
                  onQuickPrompt={(txt) => void sendText(txt)}
                  onBatchAddTasks={handleBatchApply}
                  onViewSchedule={onViewSchedule}
                  speakingId={speakingId}
                  onToggleSpeak={(id, text) => speak(text, id)}
                  guestLimitReached={guestLimitReached}
                  onOpenAuthForLimit={onOpenAuthForLimit}
                  canWebScan={canWebScan}
                  quotaNotice={quotaNotice}
                  onDismissQuotaNotice={onDismissQuotaNotice}
                  onFallbackLowMode={onSelectReasoningMode ? () => onSelectReasoningMode('LOW') : undefined}
                  onOpenPlanUpgrade={onOpenPlanUpgrade}
                  onTogglePin={onTogglePinMessage}
                  highlightedMessageId={highlightedMessageId}
                />
              </div>
            </>
          ) : (
            <ChatMessageStream
              messages={messages}
              streamingText={streamingText}
              followUpChips={followUpChips}
              companionName={displayName}
              greeting={professionMeta.greeting}
              disabled={isAgentExecuting}
              liveSteps={liveSteps}
              thinkingStartedAt={thinkingStartedAt}
              onAbort={() => void onAbortAgent()}
              userDisplayName={userDisplayName}
              workStartHour={workStartHour}
              workEndHour={workEndHour}
              onTriggerStudioCard={handleStudioCardClick}
              appliedPlanIds={appliedPlanIds}
              receiptKey={latestReceipt?.id ?? ''}
              onRegenerate={handleRegenerate}
              onEditResend={(uid, txt) => void onEditAndResend(uid, txt)}
              onQuickPrompt={(txt) => void sendText(txt)}
              onBatchAddTasks={handleBatchApply}
              onViewSchedule={onViewSchedule}
              speakingId={speakingId}
              onToggleSpeak={(id, text) => speak(text, id)}
              guestLimitReached={guestLimitReached}
              onOpenAuthForLimit={onOpenAuthForLimit}
              canWebScan={canWebScan}
              quotaNotice={quotaNotice}
              onDismissQuotaNotice={onDismissQuotaNotice}
              onFallbackLowMode={onSelectReasoningMode ? () => onSelectReasoningMode('LOW') : undefined}
              onOpenPlanUpgrade={onOpenPlanUpgrade}
              onTogglePin={onTogglePinMessage}
              highlightedMessageId={highlightedMessageId}
            />
          )}

          {/* Bottom Composer (pinned on mobile always, pinned on desktop when chat has messages) */}
          <div className={`${isEmptyStage ? 'lg:hidden' : ''} shrink-0 space-y-2 pt-2 pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:border-t lg:border-[var(--border-hairline)] lg:bg-[var(--bg-surface)] lg:pb-0`}>
            {renderPlanGateBanner()}
            <AgentActionReceipt receipt={visibleReceipt} disabled={isAgentExecuting} onUndo={() => void handleUndo()} onViewSchedule={onViewSchedule} />

            {showChips ? (
              <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-0.5 lg:flex-wrap lg:overflow-x-visible" aria-label={cCopy.chipsAria}>
                {professionMeta.promptChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isAgentExecuting}
                    onClick={() => void sendText(chip)}
                    className="min-h-[34px] shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowChipsOverride(true)}
                  className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#D96B38] hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{cCopy.chipsAria}</span>
                </button>
              </div>
            )}

            <ChatInputForm {...composerProps} />
          </div>
        </div>
      </div>
    </section>
  );
}
