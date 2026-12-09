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
  syncStatus?: 'synced' | 'syncing' | 'queued';
  professionLabel?: string;
  workWindow?: string;
  onOpenOnboarding?: () => void;
  onOpenLanding?: () => void;
}

const NAV_ITEMS: {
  id: DashboardTab;
  label: string;
  shortLabel?: string;
  Icon: typeof Compass;
}[] = [
  { id: 'today', label: 'Hôm nay', Icon: Compass },
  { id: 'calendar', label: 'Lịch & Ngày quan trọng', shortLabel: 'Lịch', Icon: CalendarDays },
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
  syncStatus = 'synced',
  professionLabel,
  onOpenOnboarding,
  onOpenLanding,
}: LuxuryHeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full overflow-x-clip border-b border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex h-12 w-full max-w-7xl min-w-0 items-center justify-between gap-2 px-3 sm:h-14 sm:px-6 lg:px-8">
        {/* Left: Minimal Brand & Workspace Role */}
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
          </div>
          <span className="font-display shrink-0 whitespace-nowrap text-[13px] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-base">
            Pixel Planner
          </span>

          {professionLabel && onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              title="Đổi vai trò nghề nghiệp & khung giờ"
              className="ceramic-surface hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] xl:inline-flex"
            >
              <Briefcase className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span className="max-w-[96px] truncate">{professionLabel}</span>
            </button>
          )}

          {onOpenLanding && (
            <button
              type="button"
              onClick={onOpenLanding}
              title="Xem trang giới thiệu"
              className="ceramic-surface hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] xl:inline-flex"
            >
              <BookOpen className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span>Giới thiệu</span>
            </button>
          )}
        </div>

        {/* Center: Desktop Nav Pills */}
        <nav
          aria-label="Điều hướng chính"
          className="ceramic-surface relative hidden shrink-0 items-center overflow-hidden rounded-full p-0.5 lg:flex"
        >
          {NAV_ITEMS.map(({ id, label, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`relative flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
                  active ? 'text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="header-pill-desktop"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--accent-primary)] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                <span className="relative z-10">
                  {shortLabel ? (
                    <>
                      <span className="xl:hidden">{shortLabel}</span>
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

        {/* Right: Utilities & Status */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div className="ceramic-surface hidden items-center gap-1 rounded-full px-1.5 py-0.5 md:flex">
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
                    className={`block h-3.5 w-3.5 rounded-full border border-white/60 transition-all duration-200 ${
                      isSelected ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-1 ring-offset-[var(--surface-elevated)]' : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onChangeTab(activeTab === 'calendar' ? 'today' : 'calendar')}
            aria-label="Mở Lịch & Ngày quan trọng"
            title="Lịch & Ngày quan trọng"
            className={`ceramic-surface flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors sm:h-9 sm:w-9 lg:hidden ${
              activeTab === 'calendar' ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <CalendarDays className="h-4 w-4" strokeWidth={1.6} />
          </button>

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
            className="ceramic-surface hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:flex"
          >
            {sfxEnabled ? <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} /> : <VolumeX className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.6} />}
          </button>

          <div
            title={
              syncStatus === 'queued'
                ? 'Đang đợi mạng để đồng bộ thay đổi'
                : syncStatus === 'syncing'
                  ? 'Đang đồng bộ dữ liệu...'
                  : 'Dữ liệu đã đồng bộ'
            }
            className="ceramic-surface flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-medium text-[var(--text-secondary)] sm:h-9 sm:gap-1.5 sm:px-2.5"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                syncStatus === 'queued'
                  ? 'bg-amber-400'
                  : syncStatus === 'syncing'
                    ? 'animate-ping bg-[var(--accent-primary)]'
                    : isConnected
                      ? 'animate-pulse bg-emerald-500'
                      : 'bg-emerald-500'
              }`}
            />
            <span className="hidden sm:inline">
              {syncStatus === 'queued'
                ? 'Đợi mạng'
                : syncStatus === 'syncing'
                  ? 'Đang đồng bộ...'
                  : 'Đã đồng bộ'}
            </span>
            <span className="font-mono-num text-[var(--text-muted)]">· {onlineCount}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
