import { memo, useEffect, useRef, useState } from 'react';
import { ArrowDown, Check, CheckCircle2, Clock, Copy, Gauge, Lock, LogIn, Pencil, Pin, RefreshCw, Send, Sparkles, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getStudioCopy } from '../../i18n/studioCopy';
import { getStudioExtensionCopy } from '../../i18n/studioExtensionCopy';
import type { ChatMessage, ExecutionStepItem, PlanTier, QuotaExhaustedNotice } from '../../types/models';
import { getOutboxSyncState, OUTBOX_CHANGE_EVENT, OUTBOX_SYNCED_EVENT } from '../../utils/offlineOutbox';
import { AiThinkingTimeline } from './AiThinkingTimeline';
import { AttachmentChip, parseAttachmentMeta } from './AttachmentChip';
import { MarkdownMessage } from './MarkdownMessage';
import { ProactiveStudioCanvas } from './ProactiveStudioCanvas';
import {
  extractPlanTasksFromMarkdown,
  parseMessageReceiptMeta,
  ResearchSourceBar,
  type PlanTaskCandidate,
} from './ResearchSourceCard';
export { ChatInputForm } from './ChatInputForm';

export const ChatMessageStream = memo(function ChatMessageStream({
  messages,
  streamingText = '',
  followUpChips = [],
  companionName = 'Claude',
  greeting,
  disabled = false,
  liveSteps = [],
  thinkingStartedAt = null,
  onAbort,
  userDisplayName = 'Bạn',
  workStartHour = '09:00',
  workEndHour = '18:00',
  onTriggerStudioCard,
  appliedPlanIds = {},
  onRegenerate,
  onEditResend,
  onQuickPrompt,
  onBatchAddTasks,
  onViewSchedule,
  speakingId = null,
  onToggleSpeak,
  receiptKey = '',
  guestLimitReached = false,
  onOpenAuthForLimit,
  canWebScan = true,
  quotaNotice = null,
  onDismissQuotaNotice,
  onFallbackLowMode,
  onOpenPlanUpgrade,
  onTogglePin,
  highlightedMessageId = null,
}: {
  messages: ChatMessage[];
  streamingText?: string;
  followUpChips?: string[];
  companionName?: string;
  greeting?: string;
  disabled?: boolean;
  liveSteps?: ExecutionStepItem[];
  thinkingStartedAt?: number | null;
  onAbort?: () => void;
  userDisplayName?: string;
  workStartHour?: string;
  workEndHour?: string;
  onTriggerStudioCard?: (cardId: 'schedule' | 'disk' | 'audit', autoPrompt?: string) => void;
  appliedPlanIds?: Record<string, boolean>;
  onRegenerate?: (assistantMessageId: string) => void;
  onEditResend?: (userMessageId: string, nextContent: string) => void;
  onQuickPrompt?: (text: string) => void;
  onBatchAddTasks?: (tasks: PlanTaskCandidate[], messageId?: string) => Promise<void>;
  onViewSchedule?: () => void;
  speakingId?: string | null;
  onToggleSpeak?: (id: string, text: string) => void;
  receiptKey?: string;
  guestLimitReached?: boolean;
  onOpenAuthForLimit?: () => void;
  canWebScan?: boolean;
  quotaNotice?: QuotaExhaustedNotice | null;
  onDismissQuotaNotice?: () => void;
  onFallbackLowMode?: () => void;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onTogglePin?: (msg: ChatMessage) => void;
  highlightedMessageId?: string | null;
}) {
  const { lang } = useTranslation();
  const cCopy = getStudioCopy(lang).chat;
  const extCopy = getStudioExtensionCopy(lang);
  const offCopy = extCopy.offline;
  const guestCopy = extCopy.guestLimit;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [, setOutboxTick] = useState(0);

  useEffect(() => {
    const bump = () => setOutboxTick((v) => v + 1);
    window.addEventListener(OUTBOX_CHANGE_EVENT, bump);
    window.addEventListener(OUTBOX_SYNCED_EVENT, bump);
    return () => {
      window.removeEventListener(OUTBOX_CHANGE_EVENT, bump);
      window.removeEventListener(OUTBOX_SYNCED_EVENT, bump);
    };
  }, []);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  };

  useEffect(() => {
    if (!highlightedMessageId) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const el = container.querySelector<HTMLElement>(`[data-msg-id="${CSS.escape(highlightedMessageId)}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedMessageId, messages.length]);

  useEffect(() => {
    if (highlightedMessageId) return;
    scrollToBottom('smooth');
  }, [highlightedMessageId, messages.length, messages[messages.length - 1]?.id, streamingText, receiptKey]);

  const handleStreamScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distFromBottom > 72);
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    });
  };

  const commitEdit = (id: string) => {
    const clean = editDraft.trim();
    setEditingId(null);
    if (clean && onEditResend) onEditResend(id, clean);
  };

  const lastMsg = messages[messages.length - 1];
  const lastRole = String(lastMsg?.role || '').toLowerCase();
  const hasLiveStreamBubble = disabled && messages.some((m) => m.id.startsWith('stream-') && m.content.trim().length > 0);
  const showFollowUps = !disabled && !streamingText && !hasLiveStreamBubble && Boolean(lastMsg) && lastRole !== 'user' && followUpChips.length > 0;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={scrollContainerRef}
        onScroll={handleStreamScroll}
        data-lenis-prevent
        className="custom-scrollbar mobile-scroll-touch min-h-0 flex-1 space-y-3.5 overflow-y-auto pb-3 pr-1"
      >
      {messages.length === 0 && !streamingText && !disabled && (
        onTriggerStudioCard ? (
          <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center px-2 py-4">
            <ProactiveStudioCanvas
              userDisplayName={userDisplayName}
              workStartHour={workStartHour}
              workEndHour={workEndHour}
              disabled={disabled}
              canWebScan={canWebScan}
              onOpenPlanUpgrade={onOpenPlanUpgrade}
              onTriggerCard={onTriggerStudioCard}
            />
          </div>
        ) : (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 px-4 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D96B38]/12 text-[#D96B38]">
              <Sparkles className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
              {fmtCopy(cCopy.readyMobile, { name: companionName })}
            </div>
            <p className="max-w-sm text-xs leading-[1.6] text-[var(--text-muted)]">
              {greeting || cCopy.emptyGreeting}
            </p>
          </div>
        )
      )}

      {messages.map((msg) => {
        const roleLower = String(msg.role || 'assistant').toLowerCase();
        const isUser = roleLower === 'user';
        const rawText =
          (msg as unknown as { content?: unknown; text?: unknown; message?: unknown }).content ??
          (msg as unknown as { text?: unknown }).text ??
          (msg as unknown as { message?: unknown }).message;
        const msgContent = typeof rawText === 'string' ? rawText : rawText != null ? String(rawText) : '';
        const isPraise = msg.triggerType === 'TASK_PRAISE';
        const isLiveStreamEmpty = !isUser && disabled && msg.id.startsWith('stream-') && !msgContent.trim();
        if (isLiveStreamEmpty) return null;
        const isHighlighted = highlightedMessageId === msg.id;
        const isPinned = Boolean(msg.isPinned);

        if (!isUser && isPraise) {
          return (
            <div key={msg.id} className="flex justify-start">
              <div className="inline-flex max-w-[94%] items-start gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs leading-[1.6] text-[var(--text-primary)]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.8} />
                <span className="min-w-0 break-words whitespace-pre-line">{msgContent}</span>
              </div>
            </div>
          );
        }

        if (isUser) {
          const isEditing = editingId === msg.id;
          const attachmentMeta = parseAttachmentMeta(msg.attachmentMetaJson);
          return (
            <div
              key={msg.id}
              data-msg-id={msg.id}
              data-role="user"
              className={`group flex flex-col items-end gap-1 rounded-2xl transition-all ${
                isHighlighted ? 'ring-2 ring-[#D96B38]/60 ring-offset-2 ring-offset-[var(--bg-canvas)]' : ''
              }`}
            >
              {isEditing ? (
                <div className="w-full max-w-[92%] space-y-2 rounded-2xl border border-[var(--accent-primary)] bg-[var(--surface-elevated)] p-3 shadow-xs">
                  <textarea
                    rows={2}
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setEditingId(null);
                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commitEdit(msg.id); }
                    }}
                    className="w-full resize-none bg-transparent text-sm leading-[1.6] text-[var(--text-primary)] focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-medium sm:min-h-[36px]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Hủy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => commitEdit(msg.id)}
                      className="tactile-btn tactile-btn-primary inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold sm:min-h-[36px]"
                    >
                      <Send className="h-3 w-3" />
                      <span>Lưu &amp; Gửi lại</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="max-w-[88%] break-words whitespace-pre-line rounded-2xl rounded-br-md bg-[#D96B38] px-4 py-2.5 text-sm leading-[1.6] text-white shadow-2xs dark:bg-[#D96B38] dark:text-white">
                    {attachmentMeta && (
                      <div className="mb-1">
                        <AttachmentChip attachment={attachmentMeta} variant="bubble" />
                      </div>
                    )}
                    <span>{msgContent}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {onTogglePin && (
                      <button
                        type="button"
                        onClick={() => onTogglePin(msg)}
                        aria-label={isPinned ? 'Bỏ nhắc tin nhắn' : 'Nhắc / Ghim tin nhắn'}
                        data-testid={`pin-msg-${msg.id}`}
                        className={`tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-medium sm:min-h-[32px] ${
                          isPinned
                            ? 'text-[#D96B38] opacity-100'
                            : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100'
                        }`}
                      >
                        <Pin className="h-3 w-3" strokeWidth={isPinned ? 2.2 : 1.75} />
                        <span>{isPinned ? 'Đã nhắc' : 'Nhắc'}</span>
                      </button>
                    )}
                    {onEditResend && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => { setEditingId(msg.id); setEditDraft(msgContent); }}
                        aria-label="Sửa và gửi lại"
                        className="tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium opacity-80 disabled:opacity-40 sm:min-h-[32px] sm:px-2 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Sửa</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        }

        const receiptMeta = parseMessageReceiptMeta(msg.actionReceiptJson);
        const markdownExtracted = extractPlanTasksFromMarkdown(msgContent);
        const planTasks =
          msg.triggerType !== 'CHAT'
            ? []
            : receiptMeta.proposedTasks !== undefined && receiptMeta.proposedTasks.length > 0
              ? receiptMeta.proposedTasks
              : markdownExtracted.length >= 2 || receiptMeta.intent === 'schedule_action'
                ? markdownExtracted
                : [];
        const displayAssistantText = msgContent.trim()
          ? msgContent
          : receiptMeta.sources.length > 0 || planTasks.length > 0
            ? 'Đã hoàn tất phân tích & đính kèm kết quả bên dưới.'
            : 'Đã ghi nhận phản hồi của trợ lý.';

        const outboxState = getOutboxSyncState(msg.id);
        const isLiveStreamMsg = disabled && msg.id.startsWith('stream-');
        return (
          <div
            key={msg.id}
            data-msg-id={msg.id}
            data-role="assistant"
            className={`group flex flex-col items-start gap-1 rounded-2xl transition-all ${
              isHighlighted ? 'ring-2 ring-[#D96B38]/60 ring-offset-2 ring-offset-[var(--bg-canvas)]' : ''
            }`}
          >
            {receiptMeta.executionSteps && receiptMeta.executionSteps.length > 0 && (
              <AiThinkingTimeline variant="summary" steps={receiptMeta.executionSteps} />
            )}
            {(receiptMeta.providerUsed === 'local-fallback' || receiptMeta.providerUsed === 'offline') && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  data-testid="local-fallback-badge"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  <Zap className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                  <span>{offCopy.localFallbackBadge.replace(/^[⚡]\s*/u, '')}</span>
                </span>
                {outboxState && (
                  <span
                    data-testid="chat-outbox-status"
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                      outboxState === 'synced'
                        ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-[#D96B38]/35 bg-[#D96B38]/12 text-[#D96B38]'
                    }`}
                  >
                    {outboxState === 'synced' ? (
                      <Check className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    ) : (
                      <Clock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    )}
                    <span>{(outboxState === 'synced' ? offCopy.outboxSynced : offCopy.outboxPending).replace(/^[✓⏳]\s*/u, '')}</span>
                  </span>
                )}
              </div>
            )}
            <div className="min-w-0 max-w-[94%] break-words rounded-2xl rounded-bl-md bg-[var(--surface-subtle)] px-4 py-3 text-sm leading-[1.6] text-[var(--text-primary)]">
              <MarkdownMessage content={displayAssistantText} />
              {isLiveStreamMsg && (
                <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[var(--accent-primary)] align-middle" />
              )}
            </div>

            {!isLiveStreamMsg && (
              <ResearchSourceBar
                key={`src-${msg.id}`}
                messageId={msg.id}
                sources={receiptMeta.sources}
                planTasks={planTasks}
                appliedBanner={receiptMeta.appliedBanner}
                isApplied={Boolean(receiptMeta.isApplied || appliedPlanIds[msg.id])}
                disabled={disabled}
                onBatchAddTasks={onBatchAddTasks}
                onViewSchedule={onViewSchedule}
              />
            )}

            {!isLiveStreamMsg && (
            <div className="flex flex-wrap items-center gap-1 px-1 opacity-85 transition-opacity sm:opacity-75 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={() => handleCopy(msg.id, displayAssistantText)}
                aria-label="Sao chép câu trả lời"
                className="tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium sm:min-h-[32px] sm:px-2"
              >
                {copiedId === msg.id ? <><Check className="h-3 w-3 text-[var(--accent-primary)]" /><span className="text-[var(--accent-primary)]">Đã chép</span></> : <><Copy className="h-3 w-3" /><span>Sao chép</span></>}
              </button>

              {onRegenerate && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRegenerate(msg.id)}
                  aria-label="Tạo lại câu trả lời"
                  className="tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium hover:text-[var(--accent-primary)] disabled:opacity-45 sm:min-h-[32px] sm:px-2"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Tạo lại</span>
                </button>
              )}

              {onToggleSpeak && (
                <button
                  type="button"
                  onClick={() => onToggleSpeak(msg.id, displayAssistantText)}
                  aria-label={speakingId === msg.id ? 'Dừng đọc phản hồi' : 'Nghe đọc phản hồi'}
                  className="tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium hover:text-[var(--accent-primary)] sm:min-h-[32px] sm:px-2"
                >
                  {speakingId === msg.id ? (
                    <>
                      <VolumeX className="h-3 w-3 text-rose-500" />
                      <span className="text-rose-500">Dừng đọc</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" />
                      <span>Nghe</span>
                    </>
                  )}
                </button>
              )}

              {onTogglePin && (
                <button
                  type="button"
                  onClick={() => onTogglePin(msg)}
                  aria-label={isPinned ? 'Bỏ nhắc tin nhắn' : 'Nhắc / Ghim tin nhắn'}
                  data-testid={`pin-msg-${msg.id}`}
                  className={`tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-medium sm:min-h-[32px] sm:px-2 ${
                    isPinned
                      ? 'bg-[#D96B38]/12 text-[#D96B38]'
                      : 'hover:text-[var(--accent-primary)]'
                  }`}
                >
                  <Pin className="h-3 w-3" strokeWidth={isPinned ? 2.2 : 1.75} />
                  <span>{isPinned ? 'Đã nhắc' : 'Nhắc'}</span>
                </button>
              )}
            </div>
            )}
          </div>
        );
      })}

      {disabled && !streamingText && !hasLiveStreamBubble && (
        <div className="flex flex-col items-start gap-1 pt-1">
          <AiThinkingTimeline variant="live" steps={liveSteps} startedAt={thinkingStartedAt} onAbort={onAbort} />
        </div>
      )}

      {streamingText && (
        <div className="flex flex-col items-start gap-1">
          <div className="min-w-0 max-w-[94%] break-words rounded-2xl rounded-bl-md bg-[var(--surface-subtle)] px-4 py-3 text-sm leading-[1.6] text-[var(--text-primary)]">
            <MarkdownMessage content={streamingText} />
            <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[var(--accent-primary)] align-middle" />
          </div>
        </div>
      )}

      {showFollowUps && onQuickPrompt && !guestLimitReached && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {followUpChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onQuickPrompt(chip)}
              className="tactile-btn tactile-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium active:scale-[0.98] sm:min-h-[36px]"
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
              <span className="break-words">{chip}</span>
            </button>
          ))}
        </div>
      )}

      {quotaNotice && (
        <div
          data-testid="quota-exhausted-banner"
          className="mt-2 rounded-2xl border border-[#C85A28]/40 bg-[#FAF7F2] p-4 shadow-xs dark:border-[#C85A28]/45 dark:bg-[#1C1917]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1.5">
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
              className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#C85A28] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#B24E20]"
            >
              <span>Nâng cấp gói để mở khóa ngay</span>
            </button>
            {quotaNotice.canFallbackLow && onFallbackLowMode && (
              <button
                type="button"
                data-testid="quota-fallback-low-btn"
                onClick={() => {
                  onFallbackLowMode();
                  onDismissQuotaNotice?.();
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C85A28]"
              >
                <span>Chuyển sang chế độ tiết kiệm (Low)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {guestLimitReached && (
        <div
          data-testid="guest-limit-banner"
          className="mt-2 rounded-2xl border border-[#D96B38]/40 bg-[#D96B38]/[0.08] p-4 shadow-xs"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D96B38]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#D96B38]">
                <Lock className="h-3 w-3" />
                <span>{guestCopy.badge}</span>
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">{guestCopy.title}</div>
              <p className="text-xs leading-[1.6] text-[var(--text-muted)]">{guestCopy.description}</p>
            </div>
            <button
              type="button"
              data-testid="guest-limit-login-btn"
              onClick={() => {
                if (onOpenAuthForLimit) onOpenAuthForLimit();
                else window.dispatchEvent(new CustomEvent('pp:open-auth-modal'));
              }}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D96B38] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#C25928] active:scale-[0.985]"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{guestCopy.loginCta}</span>
            </button>
          </div>
        </div>
      )}
      </div>

      {showScrollDown && (messages.length > 0 || Boolean(streamingText)) && (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          data-attr="chat-scroll-bottom"
          aria-label="Cuộn xuống tin nhắn mới nhất"
          className="absolute bottom-3 left-1/2 z-20 flex h-9 w-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] text-[var(--text-primary)] shadow-md backdrop-blur-md transition-transform hover:scale-105 hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)]"
        >
          <ArrowDown className="h-4 w-4" strokeWidth={2} />
        </button>
      )}
    </div>
  );
});
