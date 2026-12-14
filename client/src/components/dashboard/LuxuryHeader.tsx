import { MoonStar, RefreshCw } from 'lucide-react';
import { isElectronApp } from '../../hooks/useAppVersionCheck';
import type { NetworkConnectionState } from '../../hooks/useNetworkStatus';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioExtensionCopy } from '../../i18n/studioExtensionCopy';
import { isCrossMidnightShift } from '../../utils/timeScheduleUtils';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { PlanTierBadge } from '../billing/PlanTierBadge';
import type { PastelTheme, PlanTier } from '../../types/models';
import { AuthHeaderControl } from './AuthHeaderControl';

export type DashboardTab = 'today' | 'calendar' | 'settings' | 'admin';

interface LuxuryHeaderProps {
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
  activeTheme?: PastelTheme;
  onSelectTheme?: (theme: PastelTheme) => void;
  sfxEnabled?: boolean;
  onToggleSfx?: () => void;
  networkStatus?: NetworkConnectionState;
  onReconnectNow?: () => void;
  hasPendingUpdate?: boolean;
  onApplyUpdate?: () => void;
  onlineCount?: number;
  syncStatus?: 'synced' | 'syncing' | 'queued';
  professionLabel?: string;
  userDisplayName?: string;
  workStartHour?: string;
  workEndHour?: string;
  localOnlyLock?: boolean;
  currentPlan?: PlanTier;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onOpenOnboarding?: () => void;
  onOpenLanding?: () => void;
  onOpenDailyRitual?: () => void;
}

export function LuxuryHeader({
  onChangeTab,
  networkStatus = 'online',
  onReconnectNow,
  hasPendingUpdate = false,
  onApplyUpdate,
  professionLabel,
  userDisplayName,
  workStartHour = '09:00',
  workEndHour = '18:00',
  currentPlan = 'FREE',
  onOpenPlanUpgrade,
  onOpenDailyRitual,
}: LuxuryHeaderProps) {
  const { lang, t, fmt } = useTranslation();
  const pCopy = getStudioExtensionCopy(lang).persona;
  const shiftLabel = isCrossMidnightShift(workStartHour, workEndHour) ? pCopy.nightShift : pCopy.dayShift;
  const personaSubtitle = professionLabel ? `${professionLabel} / ${shiftLabel}` : shiftLabel;
  const isDesktopApp = isElectronApp;

  const isNight = isCrossMidnightShift(workStartHour, workEndHour);
  const shiftBadge =
    workStartHour === '06:00' && workEndHour === '23:00'
      ? t.workspace.schedule.shiftDayLabel
      : workStartHour === '18:00' && workEndHour === '06:00'
        ? t.workspace.schedule.shiftNightLabel
        : fmt(isNight ? t.workspace.schedule.shiftCustomNight : t.workspace.schedule.shiftCustomDay, {
            start: workStartHour,
            end: workEndHour,
          });

  const statusDotCls =
    networkStatus === 'local_lock'
      ? 'bg-[var(--accent-primary)]'
      : networkStatus === 'online'
        ? 'bg-emerald-500'
        : networkStatus === 'waking'
          ? 'bg-amber-500 animate-pulse'
          : 'bg-rose-500';

  const statusLabel =
    networkStatus === 'local_lock'
      ? t.common.network.localLock
      : networkStatus === 'online'
        ? t.common.network.connected
        : networkStatus === 'waking'
          ? t.common.network.waking
          : t.common.network.offline;

  return (
    <header
      style={{ zIndex: 30, WebkitAppRegion: isDesktopApp ? 'drag' : undefined } as React.CSSProperties}
      className="sticky top-0 z-30 hidden w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/92 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300 lg:block"
    >
      <div
        className={`mx-auto flex h-12 w-full max-w-[1440px] min-w-0 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 ${
          isDesktopApp ? 'pr-[148px]' : ''
        }`}
      >
        <div
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className="flex min-w-0 items-center gap-3"
        >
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

          <button
            type="button"
            onClick={networkStatus !== 'online' && networkStatus !== 'local_lock' ? onReconnectNow : undefined}
            data-attr="header-shift-status"
            title={networkStatus !== 'online' && networkStatus !== 'local_lock' ? t.common.reconnectNow : undefined}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-medium text-[var(--text-muted)] sm:inline-flex"
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotCls}`} />
            <span>{statusLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--text-primary)]">{shiftBadge}</span>
          </button>
        </div>

        <div
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className="flex shrink-0 items-center gap-2"
        >
          {isElectronApp && hasPendingUpdate && onApplyUpdate && (
            <button
              type="button"
              onClick={onApplyUpdate}
              data-attr="header-restart-update"
              className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#D96B38] px-3 text-[11px] font-semibold text-white shadow-2xs transition-colors hover:bg-[#C25928]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{t.common.restartToUpdate}</span>
            </button>
          )}

          <LanguageSwitcher compact />

          {onOpenDailyRitual && (
            <button
              type="button"
              onClick={onOpenDailyRitual}
              data-attr="header-daily-ritual"
              className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)]"
            >
              <MoonStar className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.8} />
              <span>{t.workspace.nav.shiftSummary}</span>
            </button>
          )}

          {onOpenPlanUpgrade && (
            <PlanTierBadge
              plan={currentPlan}
              onClick={() => onOpenPlanUpgrade(currentPlan === 'FREE' ? 'PRO' : currentPlan)}
            />
          )}

          <AuthHeaderControl compact personaName={userDisplayName} personaSubtitle={personaSubtitle} />
        </div>
      </div>
    </header>
  );
}
