import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { CalendarCheck2, Paperclip, Send, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useMobileKeyboardViewport } from '../../hooks/useMobileKeyboardViewport';
import type { MobileDockTab } from './MobileBottomDock';

const MOBILE_MODES: { id: MobileDockTab; label: string; Icon: typeof Sparkles }[] = [
  { id: 'ai', label: 'AI Trợ lý', Icon: Sparkles },
  { id: 'schedule', label: 'Kế hoạch hôm nay', Icon: CalendarCheck2 },
  { id: 'settings', label: 'Cài đặt', Icon: SlidersHorizontal },
];

export function MobileModePillBar({
  activeTab,
  onSelect,
}: {
  activeTab: MobileDockTab;
  onSelect: (tab: MobileDockTab) => void;
}) {
  return (
    <nav aria-label="Chuyển chế độ di động" className="flex items-center justify-between gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-2xs lg:hidden">
      {MOBILE_MODES.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            data-attr={`mobile-mode-${id}`}
            onClick={() => onSelect(id)}
            className={`flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-semibold transition-colors ${
              active ? 'bg-[var(--accent-primary)] px-3 text-[var(--accent-contrast)] shadow-xs' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function MobileFloatingAiBar({
  visible,
  busy,
  onSend,
  onOpenAiTab,
}: {
  visible: boolean;
  busy: boolean;
  onSend: (text: string) => Promise<void>;
  onOpenAiTab: () => void;
}) {
  const [text, setText] = useState('');
  const keyboardOpen = useMobileKeyboardViewport();
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Auto-grow up to 4 visible lines (no horizontal clipping).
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || busy) return;
    setText('');
    onOpenAiTab();
    await onSend(clean);
  };

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] pt-2 transition-transform duration-200 lg:hidden ${
        keyboardOpen ? 'translate-y-0' : 'translate-y-0'
      }`}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mx-auto flex max-w-md items-end gap-2 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 py-1.5 pl-3.5 pr-1.5 shadow-[0_12px_32px_-8px_rgba(31,27,24,0.18)] backdrop-blur-xl"
      >
        <Sparkles className="mb-3 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); }
          }}
          placeholder="Nhắn AI sắp xếp lại lịch..."
          aria-label="Nhắn AI sắp xếp lại lịch"
          data-testid="mobile-ai-input"
          className="min-h-[40px] min-w-0 flex-1 resize-none overflow-y-hidden whitespace-pre-wrap break-words bg-transparent py-2.5 text-sm leading-5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="button"
          onClick={onOpenAiTab}
          aria-label="Mở khung đính kèm tệp và AI"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
        >
          <Paperclip className="h-4 w-4" />
        </button>
        <button
          type="submit"
          disabled={busy}
          aria-label="Gửi lệnh cho AI"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
