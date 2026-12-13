import { MoonStar } from 'lucide-react';
import { getShiftBadgeLabel } from '../../utils/timeScheduleUtils';
import { BrandLogo } from '../common/BrandLogo';
import type { PastelTheme } from '../../types/models';
import { AuthHeaderControl } from './AuthHeaderControl';

export type DashboardTab = 'today' | 'calendar' | 'settings';

interface LuxuryHeaderProps {
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
  activeTheme?: PastelTheme;
  onSelectTheme?: (theme: PastelTheme) => void;
  sfxEnabled?: boolean;
  onToggleSfx?: () => void;
  isConnected?: boolean;
  onlineCount?: number;
  syncStatus?: 'synced' | 'syncing' | 'queued';
  professionLabel?: string;
  workStartHour?: string;
  workEndHour?: string;
  localOnlyLock?: boolean;
  onOpenOnboarding?: () => void;
  onOpenLanding?: () => void;
  onOpenDailyRitual?: () => void;
}

export function LuxuryHeader({
  onChangeTab,
  isConnected = true,
  localOnlyLock = false,
  workStartHour = '09:00',
  workEndHour = '18:00',
  onOpenDailyRitual,
}: LuxuryHeaderProps) {
  const shiftBadge = getShiftBadgeLabel(workStartHour, workEndHour);

  return (
    <header
      style={{ zIndex: 30 }}
      className="sticky top-0 z-30 hidden w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300 lg:block"
    >
      <div className="mx-auto flex h-14 w-full max-w-[1440px] min-w-0 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Pixel Planner + Connection/Shift Pill */}
        <div className="flex min-w-0 items-center gap-3">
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

          <span
            data-attr="header-shift-status"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-medium text-[var(--text-muted)] sm:inline-flex"
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                localOnlyLock ? 'bg-[var(--accent-primary)]' : isConnected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{localOnlyLock ? 'Local Lock' : isConnected ? 'Connected' : 'Local'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--text-primary)]">{shiftBadge}</span>
          </span>
        </div>

        {/* Right: Minimal 2-item cluster (Tổng kết ca + Đăng nhập / Avatar 32px) */}
        <div className="flex shrink-0 items-center gap-2">
          {onOpenDailyRitual && (
            <button
              type="button"
              onClick={onOpenDailyRitual}
              data-attr="header-daily-ritual"
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)]"
            >
              <MoonStar className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.8} />
              <span>Tổng kết ca</span>
            </button>
          )}

          <AuthHeaderControl compact />
        </div>
      </div>
    </header>
  );
}
