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
    <header className="sticky top-0 z-50 w-full border-b border-[#E8E2D9] bg-[#FAF8F5]/92 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] min-w-0 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Pixel Planner (Newsreader Editorial) */}
        <button
          type="button"
          onClick={() => onChangeTab('today')}
          className="flex min-w-0 shrink-0 cursor-pointer items-center gap-2.5 text-left"
        >
          <BrandLogo size="sm" />
          <span className="font-editorial whitespace-nowrap text-lg font-bold tracking-tight text-[#1F1B18] sm:text-xl">
            Pixel Planner
          </span>
        </button>

        {/* Center: Floating Pill Mode Switcher */}
        <nav
          aria-label="Chế độ xem lịch trình"
          className="relative hidden shrink-0 items-center gap-0.5 rounded-full border border-[#E8E2D9] bg-white p-1 shadow-[0_4px_16px_-6px_rgba(31,27,24,0.08)] md:flex"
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
                  active ? 'text-white' : 'text-[#6E655F] hover:text-[#1F1B18]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="header-pill-desktop"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#D96B43] shadow-xs"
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
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D96B43]/25 bg-[#F5EAE2] px-3 text-[11px] font-semibold text-[#D96B43] transition-colors hover:bg-[#EFE0D5]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">{localOnlyLock ? 'Offline Lock Active' : 'Local Lock'}</span>
              <span className="sm:hidden">Local Lock</span>
            </button>

            {fwOpen && (
              <div className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-[#E8E2D9] bg-white p-3.5 text-xs shadow-xl">
                <div className="font-semibold text-[#1F1B18]">
                  {localOnlyLock ? 'Offline Lock đang bật' : 'Tường lửa Local-First sẵn sàng'}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[#6E655F]">
                  <span>Lưu lượng ra Internet:</span>
                  <span className="font-mono-num font-bold text-emerald-700">{fwInfo?.outboundBytes ?? 0} byte</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[#6E655F]">
                  <span>Kết nối ngoài bị chặn:</span>
                  <span className="font-mono-num font-bold text-[#D96B43]">{fwInfo?.blockedCount ?? 0}</span>
                </div>
              </div>
            )}
          </div>

          {onOpenDailyRitual && (
            <button
              type="button"
              onClick={onOpenDailyRitual}
              data-attr="header-daily-ritual"
              className="hidden min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E8E2D9] bg-white px-3.5 text-xs font-semibold text-[#1F1B18] transition-colors hover:border-[#D96B43]/45 sm:inline-flex"
            >
              <MoonStar className="h-3.5 w-3.5 text-[#D96B43]" strokeWidth={1.8} />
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
                ? 'border-[#D96B43] bg-[#D96B43] text-white'
                : 'border-[#E8E2D9] bg-white text-[#1F1B18] hover:border-[#D96B43]/45'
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
