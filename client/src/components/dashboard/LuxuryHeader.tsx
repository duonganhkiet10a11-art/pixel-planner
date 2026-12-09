import { motion } from 'framer-motion';
import { BookOpen, Briefcase, CalendarDays, ListTodo, MoonStar, ShieldCheck, SlidersHorizontal, Sparkles, Timer, Volume2, VolumeX } from 'lucide-react';
import { PASTEL_THEMES } from '../../styles/themes';
import type { PastelTheme } from '../../types/models';
import { soundManager } from '../../utils/soundManager';
import { LuxuryButton } from '../ui';
import { AuthHeaderControl } from './AuthHeaderControl';
import { PwaInstallControl } from './PwaInstallControl';
import type { ScheduleViewMode } from './TaskListToolbar';

export type DashboardTab = 'today' | 'calendar' | 'settings';

interface LuxuryHeaderProps {
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
  scheduleViewMode?: ScheduleViewMode;
  onChangeScheduleView?: (mode: ScheduleViewMode) => void;
  activeTheme: PastelTheme;
  onSelectTheme: (theme: PastelTheme) => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  isConnected: boolean;
  onlineCount: number;
  syncStatus?: 'synced' | 'syncing' | 'queued';
  professionLabel?: string;
  workWindow?: string;
  localOnlyLock?: boolean;
  onOpenOnboarding?: () => void;
  onOpenLanding?: () => void;
  onOpenDailyRitual?: () => void;
}

const VIEW_SWITCH_ITEMS: {
  id: ScheduleViewMode;
  label: string;
  Icon: typeof ListTodo;
}[] = [
  { id: 'list', label: 'Danh sách', Icon: ListTodo },
  { id: 'timeline', label: 'Trục giờ', Icon: Timer },
  { id: 'week', label: 'Lịch tuần', Icon: CalendarDays },
];

export function LuxuryHeader({
  activeTab,
  onChangeTab,
  scheduleViewMode = 'list',
  onChangeScheduleView,
  activeTheme,
  onSelectTheme,
  sfxEnabled,
  onToggleSfx,
  isConnected,
  onlineCount,
  syncStatus = 'synced',
  professionLabel,
  localOnlyLock = false,
  onOpenOnboarding,
  onOpenLanding,
  onOpenDailyRitual,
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
            <LuxuryButton
              variant="secondary"
              size="sm"
              onClick={onOpenOnboarding}
              title="Đổi vai trò nghề nghiệp & khung giờ"
              className="hidden !min-h-[34px] !rounded-full !px-3 !text-[11px] xl:inline-flex"
              leftIcon={<Briefcase className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.7} />}
            >
              <span className="max-w-[96px] truncate">{professionLabel}</span>
            </LuxuryButton>
          )}

          {onOpenLanding && (
            <LuxuryButton
              variant="ghost"
              size="sm"
              onClick={onOpenLanding}
              title="Xem trang giới thiệu"
              className="hidden !min-h-[34px] !rounded-full !px-3 !text-[11px] 2xl:inline-flex"
              leftIcon={<BookOpen className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.7} />}
            >
              Giới thiệu
            </LuxuryButton>
          )}
        </div>

        {/* Center: Desktop View Switcher (Danh sách | Trục giờ | Lịch tuần) */}
        <nav
          aria-label="Chế độ xem lịch trình"
          className="ceramic-surface relative hidden shrink-0 items-center overflow-hidden rounded-full p-0.5 lg:flex"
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
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Utilities & Status */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div className="ceramic-surface hidden items-center gap-1 rounded-full px-1.5 py-0.5 2xl:flex">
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

          <LuxuryButton
            variant={activeTab === 'calendar' ? 'primary' : 'secondary'}
            size="icon"
            onClick={() => onChangeTab(activeTab === 'calendar' ? 'today' : 'calendar')}
            aria-label="Mở Lịch & Ngày quan trọng"
            title="Lịch tháng & Ngày quan trọng"
            className="!rounded-full"
          >
            <CalendarDays className="h-4 w-4" strokeWidth={1.7} />
          </LuxuryButton>

          {localOnlyLock && (
            <span
              data-attr="header-offline-lock-badge"
              title="Khóa Ngoại Tuyến 100%: chặn Cloud LLM, URL Fetch, Firecrawl & Firestore Sync"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 text-[11px] font-semibold text-emerald-700 sm:px-2.5"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">Offline Lock Active</span>
              <span className="sm:hidden">Lock</span>
            </span>
          )}

          {onOpenDailyRitual && (
            <LuxuryButton
              variant="secondary"
              size="sm"
              onClick={onOpenDailyRitual}
              title="Tổng kết ngày"
              data-attr="header-daily-ritual"
              className="hidden !min-h-[36px] !rounded-full !px-2.5 !text-xs xl:inline-flex"
              leftIcon={<MoonStar className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.7} />}
            >
              <span className="2xl:hidden">Tổng kết</span>
              <span className="hidden 2xl:inline">Tổng kết ngày</span>
            </LuxuryButton>
          )}

          <LuxuryButton
            variant={activeTab === 'settings' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => onChangeTab(activeTab === 'settings' ? 'today' : 'settings')}
            data-attr="header-settings-btn"
            aria-label="Cài đặt Workspace"
            title="Cài đặt"
            className="hidden !min-h-[36px] !rounded-full !px-2.5 !text-xs lg:inline-flex"
            leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.7} />}
          >
            <span className="hidden xl:inline">Cài đặt</span>
          </LuxuryButton>

          <AuthHeaderControl />
          <PwaInstallControl />

          <LuxuryButton
            variant="ghost"
            size="icon"
            onClick={() => {
              void soundManager.unlockAudioContext();
              onToggleSfx();
            }}
            aria-label="Bật tắt âm thanh SFX"
            title={sfxEnabled ? 'Tắt âm thanh SFX' : 'Bật âm thanh SFX'}
            className="hidden !rounded-full sm:inline-flex"
          >
            {sfxEnabled ? <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} /> : <VolumeX className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.7} />}
          </LuxuryButton>

          <div
            title={
              syncStatus === 'queued'
                ? 'Đang đợi mạng để đồng bộ thay đổi'
                : syncStatus === 'syncing'
                  ? 'Đang đồng bộ dữ liệu...'
                  : 'Dữ liệu đã đồng bộ'
            }
            className="ceramic-surface flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium text-[var(--text-secondary)] sm:min-h-[36px] sm:px-3"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                syncStatus === 'queued'
                  ? 'bg-amber-400'
                  : syncStatus === 'syncing'
                    ? 'animate-ping bg-[var(--accent-primary)]'
                    : isConnected
                      ? 'bg-emerald-500'
                      : 'bg-emerald-500'
              }`}
            />
            <span className={localOnlyLock ? 'hidden 2xl:inline' : 'hidden sm:inline'}>
              {syncStatus === 'queued'
                ? 'Đợi mạng'
                : syncStatus === 'syncing'
                  ? 'Đang đồng bộ...'
                  : localOnlyLock
                    ? 'Chỉ cục bộ'
                    : 'Đã đồng bộ'}
            </span>
            <span className={`font-mono-num text-[var(--text-muted)] ${localOnlyLock ? 'hidden sm:inline' : ''}`}>· {onlineCount}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
