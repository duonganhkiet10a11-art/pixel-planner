import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  ChevronRight,
  Keyboard,
  Lock,
  Moon,
  MoonStar,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import type { SettingsTabId } from '../settings/SettingsShell';

export interface RailSettingsPopoverProps {
  open: boolean;
  isDark: boolean;
  isNightShift: boolean;
  localOnlyLock: boolean;
  sidebarOpen?: boolean;
  onClose: () => void;
  onOpenSettingsTab: (tab: SettingsTabId) => void;
  onToggleShiftMode: () => void;
  onOpenDailyRitual: () => void;
  onToggleThemeMode: () => void;
  onOpenNotifications: () => void;
  onOpenCommandPalette: () => void;
  onToggleLocalLock: () => void;
  onOpenWhatsNew: () => void;
}

function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return isMobile;
}

export function RailSettingsPopover({
  open,
  isDark,
  isNightShift,
  localOnlyLock,
  sidebarOpen = false,
  onClose,
  onOpenSettingsTab,
  onToggleShiftMode,
  onOpenDailyRitual,
  onToggleThemeMode,
  onOpenNotifications,
  onOpenCommandPalette,
  onToggleLocalLock,
  onOpenWhatsNew,
}: RailSettingsPopoverProps) {
  const isMobile = useIsMobileViewport();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const rowCls =
    'flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-canvas)]';

  const menuSections = (
    <>
      <div className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Tài khoản &amp; Ca làm việc
      </div>
      <button type="button" data-attr="popover-profile" onClick={() => { onOpenSettingsTab('profile'); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <UserCircle2 className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Hồ sơ nghề nghiệp</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>
      <button type="button" data-attr="popover-toggle-shift" onClick={() => { onToggleShiftMode(); onClose(); }} className={rowCls}>
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <MoonStar className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span className="whitespace-nowrap">Chuyển Ca Ngày / Ca Đêm</span>
        </span>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
          {isNightShift ? 'Ca Đêm' : 'Ca Ngày'}
        </span>
      </button>
      <button type="button" data-attr="popover-daily-ritual" onClick={() => { onOpenDailyRitual(); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Tổng kết cuối ca</span>
        </span>
      </button>

      <div className="my-1.5 h-px bg-[var(--border-hairline)]" />

      <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Giao diện &amp; Công cụ
      </div>
      <button type="button" data-attr="popover-toggle-theme" onClick={onToggleThemeMode} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          {isDark ? <Moon className="h-4 w-4 text-amber-400" strokeWidth={1.75} /> : <Sun className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />}
          <span>Giao diện</span>
        </span>
        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
          {isDark ? 'Obsidian' : 'Kem Ấm'}
        </span>
      </button>
      <button type="button" data-attr="popover-notifications" onClick={() => { onOpenNotifications(); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Bell className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Âm thanh &amp; Thông báo</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>
      <button type="button" data-attr="popover-shortcuts" onClick={() => { onClose(); onOpenCommandPalette(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Keyboard className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Phím tắt hệ thống</span>
        </span>
        <kbd className="font-mono-num rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
          Ctrl+K
        </kbd>
      </button>

      <div className="my-1.5 h-px bg-[var(--border-hairline)]" />

      <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Dữ liệu &amp; Bảo mật
      </div>
      <button type="button" role="switch" aria-checked={localOnlyLock} data-attr="popover-local-lock" onClick={onToggleLocalLock} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Chế độ Local Lock</span>
        </span>
        <span className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${localOnlyLock ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]'}`}>
          <span className={`h-4 w-4 rounded-full bg-white shadow-2xs transition-transform ${localOnlyLock ? 'translate-x-4' : 'translate-x-0'}`} />
        </span>
      </button>
      <button type="button" data-attr="popover-e2ee" onClick={() => { onOpenSettingsTab('security'); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Lock className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Sao lưu &amp; Mã hóa E2EE</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>
      <button type="button" data-attr="popover-whats-new" onClick={() => { onClose(); onOpenWhatsNew(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Có gì mới (v{__APP_VERSION__})</span>
        </span>
      </button>
      <button
        type="button"
        data-attr="popover-full-settings"
        onClick={() => { onOpenSettingsTab('profile'); onClose(); }}
        className="mt-1 flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:border-[var(--accent-border)]"
      >
        <span className="inline-flex items-center gap-2">
          <Settings2 className="h-4 w-4" strokeWidth={1.8} />
          <span>Mở Cài đặt đầy đủ...</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </>
  );

  // Mobile (<768px): Portal Bottom Sheet above everything
  if (isMobile) {
    return createPortal(
      <>
        <div
          style={{ zIndex: 998 }}
          className="animate-backdrop-fade fixed inset-0 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu Hồ sơ và Cài đặt nhanh"
          data-testid="mobile-settings-bottom-sheet"
          style={{ zIndex: 999 }}
          onClick={(e) => e.stopPropagation()}
          className="animate-sheet-slide-up fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 text-xs text-[var(--text-primary)] shadow-2xl"
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--border-strong)]" />
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
            <span className="font-display text-sm font-bold text-[var(--text-primary)]">Hồ sơ &amp; Cài đặt nhanh</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {menuSections}
        </div>
      </>,
      document.body
    );
  }

  // Desktop / Tablet (>=768px): Portal both backdrop (z-998) and popover (z-999) into document.body
  return createPortal(
    <>
      <div style={{ zIndex: 998 }} className="animate-backdrop-fade fixed inset-0 bg-black/15" onClick={onClose} />
      <div
        role="menu"
        aria-label="Menu Cài đặt nhanh Gemini"
        data-testid="rail-settings-popover"
        style={{ zIndex: 999 }}
        onClick={(e) => e.stopPropagation()}
        className={`animate-popover-origin fixed max-h-[75dvh] origin-bottom-left overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/98 p-2 text-xs shadow-2xl backdrop-blur-xl ${
          sidebarOpen ? 'bottom-[82px] left-[66px] w-[264px]' : 'bottom-14 left-[64px] w-[292px]'
        }`}
      >
        {menuSections}
      </div>
    </>,
    document.body
  );
}
