import { memo, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send, Sparkles } from 'lucide-react';
import type { ChatMessage } from '../../types/models';
import { shouldPlayKeyTap, soundManager } from '../../utils/soundManager';
import { ShimmerButton } from '../ui';

export const ChatMessageStream = memo(function ChatMessageStream({
  messages,
}: {
  messages: ChatMessage[];
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  return (
    <div
      ref={scrollRef}
      data-lenis-prevent
      className="max-h-[210px] min-h-[110px] space-y-2 overflow-y-auto pr-1"
    >
      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        const isPraise = msg.triggerType === 'TASK_PRAISE';
        return (
          <div
            key={msg.id}
            className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                isUser
                  ? 'rounded-br-md bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                  : isPraise
                    ? 'rounded-bl-md border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'rounded-bl-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)]'
              }`}
            >
              {isPraise && (
                <div className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  <Sparkles className="h-3 w-3" />
                  Khen thưởng hoàn thành
                </div>
              )}
              <div>{msg.content}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
});

export function ChatInputForm({
  companionName,
  disabled,
  onTypingChange,
  onSubmitText,
}: {
  companionName: string;
  disabled: boolean;
  onTypingChange: (typing: boolean) => void;
  onSubmitText: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);

  useEffect(() => {
    const onGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === '/' && !inField) {
        e.preventDefault();
        inputRef.current?.focus();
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

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (shouldPlayKeyTap(e)) soundManager.playKeyTapInstant();
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    const hasText = val.trim().length > 0;
    setTypingState(hasText);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (hasText) {
      typingTimeoutRef.current = window.setTimeout(() => setTypingState(false), 900);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || disabled) return;
    setDraft('');
    setTypingState(false);
    await onSubmitText(trimmed);
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex min-w-0 items-center gap-2">
      <input
        ref={inputRef}
        type="text"
        disabled={disabled}
        value={draft}
        onKeyDown={handleKeyDown}
        onChange={(e) => handleDraftChange(e.target.value)}
        placeholder={
          disabled
            ? `${companionName} đang thực thi lệnh, vui lòng chờ...`
            : `Trò chuyện hoặc giao việc cho ${companionName}... (Ctrl+K)`
        }
        className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[40px]"
      />
      <ShimmerButton
        type="submit"
        disabled={!draft.trim() || disabled}
        className="min-h-[44px] min-w-[44px] shrink-0 px-3.5 sm:min-h-[40px]"
        aria-label="Gửi lệnh cho AI Agent"
      >
        <Send className="h-4 w-4" />
      </ShimmerButton>
    </form>
  );
}
