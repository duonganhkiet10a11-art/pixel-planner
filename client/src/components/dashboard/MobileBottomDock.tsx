import { Bot, CalendarCheck2, SlidersHorizontal } from 'lucide-react';

export type MobileDockTab = 'ai' | 'schedule' | 'settings';

interface MobileBottomDockProps {
  activeTab: MobileDockTab;
  isAgentExecuting: boolean;
  pendingCount: number;
  onSelect: (tab: MobileDockTab) => void;
}

const DOCK_ITEMS: { id: MobileDockTab; label: string; Icon: typeof Bot }[] = [
  { id: 'ai', label: 'Trợ lý AI', Icon: Bot },
  { id: 'schedule', label: 'Lịch trình', Icon: CalendarCheck2 },
  { id: 'settings', label: 'Cài đặt', Icon: SlidersHorizontal },
];

export function MobileBottomDock({
  activeTab,
  isAgentExecuting,
  pendingCount,
  onSelect,
}: MobileBottomDockProps) {
  return (
    <nav
      aria-label="Thanh điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5">
        {DOCK_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl px-1.5 py-1.5 text-[11px] font-semibold transition-all duration-200 sm:text-xs ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]/50 hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span className="whitespace-nowrap">{label}</span>
              {id === 'ai' && isAgentExecuting && (
                <span className="h-2 w-2 shrink-0 animate-ping rounded-full bg-emerald-300" />
              )}
              {id === 'schedule' && pendingCount > 0 && !active && (
                <span className="font-mono-num absolute -top-1 right-1.5 rounded-full bg-[var(--accent-primary)] px-1.5 py-0.2 text-[10px] font-bold leading-tight text-[var(--accent-contrast)] shadow-xs">
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
