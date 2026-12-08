import { memo, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Check, CheckCircle2, Copy, Lock, RefreshCw, Send, Sparkles, Square } from 'lucide-react';
import type { ChatMessage } from '../../types/models';
import { ShimmerButton } from '../ui';
import { MarkdownMessage } from './MarkdownMessage';

export const ChatMessageStream = memo(function ChatMessageStream({
  messages,
  companionName = 'Claude',
  greeting,
  disabled = false,
  onRegenerate,
}: {
  messages: ChatMessage[];
  companionName?: string;
  greeting?: string;
  disabled?: boolean;
  onRegenerate?: (assistantMessageId: string) => void;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, messages[messages.length - 1]?.id]);

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    });
  };

  return (
    <div
      data-lenis-prevent
      className="min-h-[260px] flex-1 space-y-3 overflow-y-auto pr-1 lg:min-h-[360px]"
    >
      {messages.length === 0 && (
        <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 px-4 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Sparkles className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
            {companionName} đang sẵn sàng lắng nghe
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
            {greeting || 'Nhắn một việc bạn muốn sắp xếp hoặc chọn nhanh gợi ý bên dưới.'}
          </p>
        </div>
      )}

      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        const isPraise = msg.triggerType === 'TASK_PRAISE';

        if (!isUser && isPraise) {
          return (
            <div key={msg.id} className="flex justify-start">
              <div className="inline-flex max-w-[92%] items-start gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2 text-xs leading-relaxed text-[var(--text-primary)]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={1.8} />
                <span className="whitespace-pre-line">{msg.content}</span>
              </div>
            </div>
          );
        }

        if (isUser) {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="max-w-[88%] whitespace-pre-line rounded-2xl rounded-br-md bg-[var(--accent-primary)] px-4 py-2.5 text-sm leading-relaxed text-[var(--accent-contrast)] shadow-xs">
                {msg.content}
              </div>
            </div>
          );
        }

        return (
          <div key={msg.id} className="group flex flex-col items-start gap-1">
            <div className="max-w-[94%] rounded-2xl rounded-bl-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-3 text-sm text-[var(--text-primary)] shadow-2xs">
              <MarkdownMessage content={msg.content} />
            </div>

            <div className="flex items-center gap-1 px-1 opacity-85 transition-opacity sm:opacity-70 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={() => handleCopy(msg.id, msg.content)}
                aria-label="Sao chép câu trả lời"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] sm:min-h-[26px]"
              >
                {copiedId === msg.id ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    <span className="text-emerald-600">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>

              {onRegenerate && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRegenerate(msg.id)}
                  aria-label="Tạo lại câu trả lời"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--accent-primary)] disabled:opacity-45 sm:min-h-[26px]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Tạo lại</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
});

export function ChatInputForm({
  companionName,
  disabled,
  onAbort,
  onTypingChange,
  onSubmitText,
}: {
  companionName: string;
  disabled: boolean;
  onAbort?: () => void;
  onTypingChange: (typing: boolean) => void;
  onSubmitText: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  useEffect(() => {
    const onGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        textareaRef.current?.focus();
      } else if (e.key === '/' && !inField) {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', onGlobalKeyDown);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const setTypingState = (active: boolean) => {
    if (wasTypingRef.current !== active) {
      wasTypingRef.current = active;
      onTypingChange(active);
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    resizeTextarea();
    const hasText = val.trim().length > 0;
    setTypingState(hasText);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (hasText) {
      typingTimeoutRef.current = window.setTimeout(() => setTypingState(false), 900);
    }
  };

  const submitNow = async () => {
    const trimmed = draft.trim();
    if (!trimmed || disabled) return;
    setDraft('');
    setTypingState(false);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    await onSubmitText(trimmed);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitNow();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitNow();
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-2xl border bg-[var(--surface-elevated)] p-2 shadow-xs transition-colors ${
        disabled
          ? 'border-[var(--accent-primary)]/40 bg-[var(--surface-elevated)]/85'
          : 'border-[var(--border-hairline)] focus-within:border-[var(--accent-primary)]'
      }`}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        disabled={disabled}
        value={draft}
        onKeyDown={handleKeyDown}
        onChange={(e) => handleDraftChange(e.target.value)}
        placeholder={
          disabled
            ? `${companionName} đang thực thi tác vụ lịch...`
            : `Nhắn cho ${companionName}... (Enter gửi · Shift+Enter xuống dòng)`
        }
        className="max-h-[132px] min-h-[40px] w-full resize-none bg-transparent px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
      />

      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          {disabled ? (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
              <Lock className="h-3 w-3" />
              Execution Lock đang bật
            </span>
          ) : (
            <span className="truncate">Ctrl+K để tập trung · Tự đồng bộ lịch</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {disabled && onAbort ? (
            <button
              type="button"
              onClick={onAbort}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500 hover:text-white sm:min-h-[38px]"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Dừng</span>
            </button>
          ) : (
            <ShimmerButton
              type="submit"
              disabled={!draft.trim() || disabled}
              className="min-h-[44px] min-w-[44px] rounded-xl px-3.5 text-xs sm:min-h-[38px]"
              aria-label="Gửi lệnh cho AI Agent"
            >
              <Send className="h-3.5 w-3.5" />
            </ShimmerButton>
          )}
        </div>
      </div>
    </form>
  );
}
