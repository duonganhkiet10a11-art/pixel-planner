import { memo, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send, Sparkles } from 'lucide-react';
import type { AIVibe, ChatMessage } from '../../types/models';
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
      className="max-h-[200px] min-h-[110px] space-y-2 overflow-y-auto pr-1"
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
              className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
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
  vibe,
  disabled,
  onTypingChange,
  onSubmitText,
}: {
  vibe: AIVibe;
  disabled: boolean;
  onTypingChange: (typing: boolean) => void;
  onSubmitText: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const typingTimeoutRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  const setTypingState = (active: boolean) => {
    if (wasTypingRef.current !== active) {
      wasTypingRef.current = active;
      onTypingChange(active);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (shouldPlayKeyTap(e)) {
      soundManager.playKeyTapInstant();
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    const hasText = val.trim().length > 0;
    setTypingState(hasText);
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    if (hasText) {
      typingTimeoutRef.current = window.setTimeout(() => {
        setTypingState(false);
      }, 900);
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
    <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2">
      <input
        type="text"
        value={draft}
        onKeyDown={handleKeyDown}
        onChange={(e) => handleDraftChange(e.target.value)}
        placeholder={
          vibe === 'GYMER_BRO'
            ? 'Nhắn cho PT của bạn...'
            : 'Nhắn cho Dev bro của bạn...'
        }
        className="min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
      />
      <ShimmerButton
        type="submit"
        disabled={!draft.trim() || disabled}
        className="shrink-0 px-3.5"
        aria-label="Gửi tin nhắn"
      >
        <Send className="h-4 w-4" />
      </ShimmerButton>
    </form>
  );
}
