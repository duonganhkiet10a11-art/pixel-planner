import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Lock, Send, Square } from 'lucide-react';
import { ShimmerButton } from '../ui';

export function ChatInputForm({
  companionName,
  disabled,
  onAbort,
  onNewSession,
  onTypingChange,
  onSubmitText,
}: {
  companionName: string;
  disabled: boolean;
  onAbort?: () => void;
  onNewSession?: () => void;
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
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        onNewSession?.();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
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
  }, [onNewSession]);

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
    if (hasText) typingTimeoutRef.current = window.setTimeout(() => setTypingState(false), 900);
  };

  const submitNow = async () => {
    const trimmed = draft.trim();
    if (!trimmed || disabled) return;
    setDraft('');
    setTypingState(false);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    await onSubmitText(trimmed);
  };

  const handleSubmit = async (e: FormEvent) => { e.preventDefault(); await submitNow(); };
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submitNow(); }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-2xl border bg-[var(--surface-elevated)] p-2.5 shadow-xs transition-colors ${
        disabled ? 'border-[var(--accent-primary)]/40 bg-[var(--surface-elevated)]/85' : 'border-[var(--border-hairline)] focus-within:border-[var(--accent-primary)]'
      }`}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        disabled={disabled}
        value={draft}
        onKeyDown={handleKeyDown}
        onChange={(e) => handleDraftChange(e.target.value)}
        placeholder={disabled ? `${companionName} đang phản hồi...` : `Nhắn cho ${companionName}... (Ctrl+K)`}
        className="max-h-[132px] min-h-[40px] w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-[1.6] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
      />
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          {disabled ? (
            <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
              <Lock className="h-3 w-3 shrink-0" />
              <span className="truncate">Execution Lock đang bật</span>
            </span>
          ) : (
            <span className="truncate">Ctrl+Shift+O chat mới · Ctrl+K focus</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {disabled && onAbort ? (
            <button
              type="button"
              onClick={onAbort}
              className="inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500 hover:text-white sm:min-h-[38px]"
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
