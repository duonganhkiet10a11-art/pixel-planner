import { useState, type FormEvent } from 'react';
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
    <nav aria-label="Chuyển chế độ di động" className="flex items-center justify-between gap-1 rounded-full border border-[#E8E2D9] bg-white p-1 shadow-2xs lg:hidden">
      {MOBILE_MODES.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            data-attr={`mobile-mode-${id}`}
            onClick={() => onSelect(id)}
            className={`flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-semibold transition-colors ${
              active ? 'bg-[#D96B43] px-3 text-white shadow-xs' : 'text-[#6E655F] hover:text-[#1F1B18]'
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
        className="mx-auto flex max-w-md items-center gap-2 rounded-full border border-[#E8E2D9] bg-white/95 py-1.5 pl-3.5 pr-1.5 shadow-[0_12px_32px_-8px_rgba(31,27,24,0.18)] backdrop-blur-xl"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-[#D96B43]" />
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhắn AI sắp xếp lại lịch..."
          aria-label="Nhắn AI sắp xếp lại lịch"
          className="min-h-[40px] min-w-0 flex-1 bg-transparent text-sm text-[#1F1B18] placeholder:text-[#6E655F] focus:outline-none"
        />
        <button
          type="button"
          onClick={onOpenAiTab}
          aria-label="Mở khung đính kèm tệp và AI"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6E655F] hover:bg-[#FAF8F5]"
        >
          <Paperclip className="h-4 w-4" />
        </button>
        <button
          type="submit"
          disabled={busy}
          aria-label="Gửi lệnh cho AI"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#D96B43] text-white shadow-xs transition-colors hover:bg-[#C55B34] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
