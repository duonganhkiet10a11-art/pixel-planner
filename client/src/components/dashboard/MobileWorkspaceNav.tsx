import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AudioLines, Mic, MicOff, Plus, Send } from 'lucide-react';
import { useLocalVoice } from '../../hooks/useLocalVoice';

export function MobileFloatingAiBar({
  visible,
  busy,
  onSend,
  onOpenAiTab,
  onOpenLiveVoice,
}: {
  visible: boolean;
  busy: boolean;
  onSend: (text: string) => Promise<void>;
  onOpenAiTab: () => void;
  onOpenLiveVoice?: () => void;
}) {
  const [text, setText] = useState('');
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { isListening, toggleListening } = useLocalVoice({
    onTranscript: (spoken) => setText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken)),
  });

  useLayoutEffect(() => {
    const el = taRef.current;
    if (!el) return;
    const cs = window.getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || 20;
    const max = Math.round(lh * 4 + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0));
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }, [text, visible]);

  if (!visible) return null;

  const hasText = text.trim().length > 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || busy) return;
    setText('');
    onOpenAiTab();
    await onSend(clean);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] pt-2 lg:hidden">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mx-auto flex max-w-md items-end gap-1.5 rounded-[28px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 p-1.5 shadow-[0_12px_32px_-8px_rgba(31,27,24,0.18)] backdrop-blur-xl"
      >
        <button
          type="button"
          onClick={onOpenAiTab}
          aria-label="Mở khung đính kèm tệp và AI"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-canvas)] text-[var(--text-primary)]"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
        </button>
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); }
          }}
          placeholder="Nhắn AI sắp xếp lịch..."
          aria-label="Nhắn AI sắp xếp lịch"
          data-testid="mobile-ai-input"
          className="min-h-[40px] min-w-0 flex-1 resize-none overflow-y-hidden whitespace-pre-wrap break-words bg-transparent px-1 py-2 text-sm leading-5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        {hasText ? (
          <button
            type="submit"
            disabled={busy}
            aria-label="Gửi lệnh cho AI"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleListening}
              aria-label={isListening ? 'Dừng ghi âm' : 'Nói bằng giọng nói'}
              className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full ${
                isListening ? 'bg-rose-500 text-white' : 'bg-[var(--bg-canvas)] text-[var(--text-primary)]'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenLiveVoice ?? toggleListening}
              aria-label="Live Voice"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            >
              <AudioLines className="h-4 w-4" />
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
