import { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, CalendarDays, ListTodo, MoonStar, ShieldCheck, SlidersHorizontal, Timer, Volume2, VolumeX } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { BrandLogo } from '../common/BrandLogo';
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
  const [fwOpen, setFwOpen] = useState(false);
  const [fwInfo, setFwInfo] = useState<{ blockedCount: number; outboundBytes: number } | null>(null);

  const toggleFirewallPopover = async () => {
    const next = !fwOpen;
    setFwOpen(next);
    if (next) {
      try {
        const res = await apiFetch('/api/ai/firewall-status');
        if (res.ok) setFwInfo((await res.json()) as { blockedCount: number; outboundBytes: number });
      } catch { /* ignore */ }
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full overflow-x-clip border-b border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-300">
      <div className="mx-auto flex h-14 w-full max-w-7xl min-w-0 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Pixel Planner */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <BrandLogo size="sm" />
          <span className="font-editorial shrink-0 whitespace-nowrap text-base font-semibold text-[var(--text-primary)] sm:text-lg">
            Pixel Planner
          </span>

          {professionLabel && onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              title="Đổi vai trò nghề nghiệp & khung giờ"
              className="hidden h-7 items-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/40 hover:text-[var(--text-primary)] 2xl:inline-flex"
            >
              <span className="max-w-[100px] truncate">{professionLabel}</span>
            </button>
          )}

          {onOpenLanding && (
            <LuxuryButton
              variant="ghost"
              size="sm"
              onClick={onOpenLanding}
              title="Xem trang giới thiệu"
              className="hidden !min-h-[32px] !rounded-full !px-2.5 !text-[11px] 2xl:inline-flex"
              leftIcon={<BookOpen className="h-3 w-3 text-[var(--accent-primary)]" strokeWidth={1.7} />}
            >
              Giới thiệu
            </LuxuryButton>
          )}
        </div>

        {/* Center: Floating Pill Switcher (Danh sách | Trục giờ | Lịch tuần) */}
        <nav
          aria-label="Chế độ xem lịch trình"
          className="relative hidden shrink-0 items-center gap-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-1 shadow-2xs lg:flex"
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
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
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
            className="hidden !rounded-full sm:inline-flex"
          >
            <CalendarDays className="h-4 w-4" strokeWidth={1.7} />
          </LuxuryButton>

          {localOnlyLock ? (
            <div className="relative">
              <button
                type="button"
                data-attr="header-offline-lock-badge"
                onClick={() => void toggleFirewallPopover()}
                title="Tường lửa Offline Lock: 0 byte ra ngoài — bấm xem bộ đếm chặn"
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D96B43]/30 bg-[#F5EAE2] px-2.5 text-[11px] font-semibold text-[#D96B43]"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span className="hidden sm:inline">Offline Lock Active · 0B</span>
                <span className="sm:hidden">Local Lock</span>
              </button>
              {fwOpen && (
                <div className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-[#E8E2D9] bg-white p-3 text-xs shadow-xl">
                  <div className="font-semibold text-[#1F1B18]">Tường lửa Tầng Mạng</div>
                  <div className="mt-1 flex items-center justify-between text-[#6E655F]">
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
          ) : (
            <span
              data-attr="header-local-badge"
              title="Kiến trúc Local-First · Dữ liệu lưu an toàn trên thiết bị"
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] sm:hidden"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.8} />
              <span>Local Lock</span>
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
          <div className="hidden sm:inline-flex">
            <PwaInstallControl />
          </div>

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
            title={syncStatus === 'queued' ? 'Đang đợi mạng để đồng bộ thay đổi' : syncStatus === 'syncing' ? 'Đang đồng bộ dữ liệu...' : 'Dữ liệu đã đồng bộ'}
            className="ceramic-surface hidden min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium text-[var(--text-secondary)] 2xl:flex"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${syncStatus === 'queued' ? 'bg-amber-400' : syncStatus === 'syncing' ? 'animate-ping bg-[var(--accent-primary)]' : isConnected ? 'bg-emerald-500' : 'bg-emerald-500'}`} />
            <span className="font-mono-num text-[var(--text-muted)]">{onlineCount}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
