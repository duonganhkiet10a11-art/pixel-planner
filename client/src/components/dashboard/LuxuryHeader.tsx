import { motion } from 'framer-motion';
import { BookOpen, Briefcase, CalendarDays, Compass, SlidersHorizontal, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { PASTEL_THEMES } from '../../styles/themes';
import type { PastelTheme } from '../../types/models';
import { soundManager } from '../../utils/soundManager';
import { AuthHeaderControl } from './AuthHeaderControl';
import { PwaInstallControl } from './PwaInstallControl';

export type DashboardTab = 'today' | 'calendar' | 'settings';

interface LuxuryHeaderProps {
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
  activeTheme: PastelTheme;
  onSelectTheme: (theme: PastelTheme) => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  isConnected: boolean;
  onlineCount: number;
  professionLabel?: string;
  workWindow?: string;
  onOpenOnboarding?: () => void;
  onOpenLanding?: () => void;
}

const NAV_ITEMS: {
  id: DashboardTab;
  label: string;
  mobileLabel?: string;
  Icon: typeof Compass;
}[] = [
  { id: 'today', label: 'Hôm nay', Icon: Compass },
  {
    id: 'calendar',
    label: 'Lịch & Ngày quan trọng',
    mobileLabel: 'Lịch',
    Icon: CalendarDays,
  },
  { id: 'settings', label: 'Cài đặt', Icon: SlidersHorizontal },
];

export function LuxuryHeader({
  activeTab,
  onChangeTab,
  activeTheme,
  onSelectTheme,
  sfxEnabled,
  onToggleSfx,
  isConnected,
  onlineCount,
  professionLabel,
  workWindow,
  onOpenOnboarding,
  onOpenLanding,
}: LuxuryHeaderProps) {
  const renderNavPills = (compactMobile = false) => (
    <nav
      aria-label="Điều hướng chính"
      className={`ceramic-surface relative flex items-center overflow-hidden rounded-full p-0.5 ${
        compactMobile ? 'min-w-0 flex-1' : 'hidden shrink-0 lg:flex'
      }`}
    >
      {NAV_ITEMS.map(({ id, label, mobileLabel, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChangeTab(id)}
            className={`relative flex items-center justify-center whitespace-nowrap rounded-full font-semibold transition-colors duration-150 ${
              compactMobile
                ? 'min-h-[36px] flex-1 gap-1 px-1.5 py-1 text-[11px]'
                : 'h-9 gap-1.5 px-3.5 text-xs'
            } ${
              active
                ? 'text-[var(--accent-contrast)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={compactMobile ? 'header-pill-mobile' : 'header-pill-desktop'}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[var(--accent-primary)] shadow-xs"
              />
            )}
            <Icon
              className={`relative z-10 shrink-0 ${
                compactMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'
              }`}
              strokeWidth={1.6}
            />
            <span className="relative z-10">
              {mobileLabel ? (
                <>
                  <span className="xl:hidden">{mobileLabel}</span>
                  <span className="hidden xl:inline">{label}</span>
                </>
              ) : (
                label
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );

  const renderSwatches = (compactMobile = false) => (
    <div
      className={`ceramic-surface flex shrink-0 items-center rounded-full ${
        compactMobile ? 'gap-0 px-1 py-0.5' : 'gap-1 px-2 py-1'
      }`}
    >
      {(Object.keys(PASTEL_THEMES) as PastelTheme[]).map((themeKey) => {
        const theme = PASTEL_THEMES[themeKey];
        const isSelected = activeTheme === themeKey;
        return (
          <button
            key={themeKey}
            type="button"
            title={theme.label}
            aria-label={`Chọn màu ${theme.label}`}
            onClick={() => onSelectTheme(themeKey)}
            className="flex h-6 w-6 items-center justify-center rounded-full"
          >
            <span
              style={{ backgroundColor: theme.swatches[2] }}
              className={`block rounded-full border border-white/60 transition-all duration-200 ${
                compactMobile ? 'h-3 w-3' : 'h-3.5 w-3.5'
              } ${
                isSelected
                  ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-1 ring-offset-[var(--surface-elevated)]'
                  : 'opacity-75 hover:scale-105 hover:opacity-100'
              }`}
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Slim Primary Bar: h-14 (56px) on mobile, h-16 (64px) on sm+ */}
        <div className="flex h-14 min-w-0 items-center justify-between gap-1.5 sm:h-16 sm:gap-3">
          {/* Left: Brand Mark */}
          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/60 bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs sm:h-8 sm:w-8">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            </div>
            <span className="font-display whitespace-nowrap text-[13px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-base">
              Pixel Planner
            </span>
            {professionLabel && onOpenOnboarding && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                title="Đổi vai trò nghề nghiệp & khung giờ"
                className="ceramic-surface hidden items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] xl:inline-flex"
              >
                <Briefcase className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.6} />
                <span className="max-w-[110px] truncate">{professionLabel}</span>
              </button>
            )}
            {onOpenLanding && (
              <button
                type="button"
                onClick={onOpenLanding}
                title="Xem trang giới thiệu sản phẩm"
                className="ceramic-surface hidden items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] xl:inline-flex"
              >
                <BookOpen className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.6} />
                <span>Giới thiệu</span>
              </button>
            )}
          </div>

          {/* Center: Desktop Nav Pills */}
          {renderNavPills(false)}

          {/* Right: Swatches (Desktop) + Auth + Tải App + SFX + Online Status */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <div className="hidden lg:block">{renderSwatches(false)}</div>

            <AuthHeaderControl />

            <PwaInstallControl />

            <button
              type="button"
              onClick={() => {
                void soundManager.unlockAudioContext();
                onToggleSfx();
              }}
              aria-label="Bật tắt âm thanh SFX"
              title={sfxEnabled ? 'Tắt âm thanh SFX' : 'Bật âm thanh SFX'}
              className="ceramic-surface flex h-9 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:w-9"
            >
              {sfxEnabled ? (
                <Volume2
                  className="h-3.5 w-3.5 text-[var(--accent-primary)] sm:h-4 sm:w-4"
                  strokeWidth={1.6}
                />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)] sm:h-4 sm:w-4" strokeWidth={1.6} />
              )}
            </button>

            <div className="ceramic-surface flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-[11px] font-medium text-[var(--text-secondary)] sm:gap-1.5 sm:px-3 sm:text-xs">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="font-mono-num">
                {isConnected ? (
                  <>
                    {onlineCount}
                    <span className="hidden sm:inline"> online</span>
                  </>
                ) : (
                  <span className="hidden sm:inline">Đang nối lại</span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Mobile/Tablet Secondary Micro-Strip */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)]/60 py-1.5 lg:hidden">
          {renderNavPills(true)}
          {renderSwatches(true)}
        </div>
        {professionLabel && onOpenOnboarding && (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)]/45 py-1 xl:hidden">
            <span className="min-w-0 truncate text-[11px] text-[var(--text-muted)]">
              <span className="hidden sm:inline">Workspace: </span>
              <span className="font-semibold text-[var(--text-secondary)]">{professionLabel}</span>
              {workWindow ? ` · ${workWindow}` : ''}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenLanding && (
                <button
                  type="button"
                  onClick={onOpenLanding}
                  className="ceramic-surface inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                >
                  <BookOpen className="h-3 w-3" strokeWidth={1.6} />
                  <span>Giới thiệu</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-primary)] transition-opacity hover:opacity-85"
              >
                <Briefcase className="h-3 w-3" strokeWidth={1.6} />
                <span>Đổi ngành</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
