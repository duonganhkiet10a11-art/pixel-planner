import { useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, ListTodo, MoonStar, Settings, ShieldCheck, Timer } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { BrandLogo } from '../common/BrandLogo';
import type { PastelTheme } from '../../types/models';
import { AuthHeaderControl } from './AuthHeaderControl';
import type { ScheduleViewMode } from './TaskListToolbar';

export type DashboardTab = 'today' | 'calendar' | 'settings';

interface LuxuryHeaderProps {
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
  scheduleViewMode?: ScheduleViewMode;
  onChangeScheduleView?: (mode: ScheduleViewMode) => void;
  activeTheme?: PastelTheme;
  onSelectTheme?: (theme: PastelTheme) => void;
  sfxEnabled?: boolean;
  onToggleSfx?: () => void;
  isConnected?: boolean;
  onlineCount?: number;
  syncStatus?: 'synced' | 'syncing' | 'queued';
  professionLabel?: string;
  workWindow?: string;
  localOnlyLock?: boolean;
  onOpenOnboarding?: () => void;
  onOpenLanding?: () => void;
  onOpenDailyRitual?: () => void;
}

const VIEW_SWITCH_ITEMS: { id: ScheduleViewMode; label: string; Icon: typeof ListTodo }[] = [
  { id: 'list', label: 'Danh sách', Icon: ListTodo },
  { id: 'timeline', label: 'Trục giờ', Icon: Timer },
  { id: 'week', label: 'Lịch tuần', Icon: CalendarDays },
];

export function LuxuryHeader({
  activeTab,
  onChangeTab,
  scheduleViewMode = 'timeline',
  onChangeScheduleView,
  localOnlyLock = false,
  onOpenDailyRitual,
}: LuxuryHeaderProps) {
  const [fwOpen, setFwOpen] = useState(false);
  const [fwInfo, setFwInfo] = useState<{ blockedCount: number; outboundBytes: number } | null>(null);

  const toggleFirewallPopover = async () => {
    const next = !fwOpen;
    setFwOpen(next);
    if (next) {
      try {
        const res = await apiFetch('/api/ai/firewall-status');
        if (res.ok) setFwInfo((await res.json()) as { blockedCount: number; outboundBytes: number });
      } catch {
        /* ignore */
      }
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] min-w-0 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Pixel Planner (Newsreader Editorial) */}
        <button
          type="button"
          onClick={() => onChangeTab('today')}
          className="flex min-w-0 shrink-0 cursor-pointer items-center gap-2.5 text-left"
        >
          <BrandLogo size="sm" />
          <span className="font-editorial whitespace-nowrap text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl">
            Pixel Planner
          </span>
        </button>

        {/* Center: Floating Pill Mode Switcher */}
        <nav
          aria-label="Chế độ xem lịch trình"
          className="relative hidden shrink-0 items-center gap-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-[0_4px_16px_-6px_rgba(31,27,24,0.08)] md:flex"
        >
          {VIEW_SWITCH_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === 'today' && scheduleViewMode === id;
            return (
              <button
                key={id}
                type="button"
                data-attr={`header-view-${id}`}
                onClick={() => {
                  if (onChangeScheduleView) onChangeScheduleView(id);
                  else onChangeTab('today');
                }}
                className={`relative flex h-8 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors duration-150 ${
                  active ? 'text-[var(--accent-contrast)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="header-pill-desktop"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--accent-primary)] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: 4 Compact Elements (Offline Lock, Daily Ritual, Settings Icon, Avatar) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="relative">
            <button
              type="button"
              data-attr={localOnlyLock ? 'header-offline-lock-badge' : 'header-local-badge'}
              onClick={() => void toggleFirewallPopover()}
              title="Trạng thái Offline Lock · Bảo mật Local-First"
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--accent-border)] bg-[var(--surface-subtle)] px-3 text-[11px] font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-soft)]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">{localOnlyLock ? 'Offline Lock Active' : 'Local Lock'}</span>
              <span className="sm:hidden">Local Lock</span>
            </button>

            {fwOpen && (
              <div className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-xs shadow-xl">
                <div className="font-semibold text-[var(--text-primary)]">
                  {localOnlyLock ? 'Offline Lock đang bật' : 'Tường lửa Local-First sẵn sàng'}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[var(--text-muted)]">
                  <span>Lưu lượng ra Internet:</span>
                  <span className="font-mono-num font-bold text-[var(--accent-primary)]">{fwInfo?.outboundBytes ?? 0} byte</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[var(--text-muted)]">
                  <span>Kết nối ngoài bị chặn:</span>
                  <span className="font-mono-num font-bold text-[var(--accent-primary)]">{fwInfo?.blockedCount ?? 0}</span>
                </div>
              </div>
            )}
          </div>

          {onOpenDailyRitual && (
            <button
              type="button"
              onClick={onOpenDailyRitual}
              data-attr="header-daily-ritual"
              className="hidden min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] sm:inline-flex"
            >
              <MoonStar className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.8} />
              <span>Tổng kết ngày</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onChangeTab(activeTab === 'settings' ? 'today' : 'settings')}
            data-attr="header-settings-btn"
            aria-label="Cài đặt Workspace"
            title="Cài đặt"
            className={`hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors lg:inline-flex ${
              activeTab === 'settings'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
            }`}
          >
            <Settings className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <AuthHeaderControl />
        </div>
      </div>
    </header>
  );
}
