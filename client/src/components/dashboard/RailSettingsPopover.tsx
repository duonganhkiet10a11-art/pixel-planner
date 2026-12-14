import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  ChevronRight,
  Keyboard,
  Lock,
  MessageSquarePlus,
  Moon,
  MoonStar,
  Receipt,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../../i18n/panelsCopy';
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
  onOpenProductFeedback?: () => void;
  onOpenBillingHistory?: () => void;
  isStudentVerified?: boolean;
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
  onOpenProductFeedback,
  onOpenBillingHistory,
  isStudentVerified = false,
}: RailSettingsPopoverProps) {
  const { lang, t } = useTranslation();
  const pc = getPanelsCopy(lang);
  const pop = pc.popover;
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
        {pop.secAccount}
      </div>
      <button type="button" data-attr="popover-profile" onClick={() => { onOpenSettingsTab('profile'); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <UserCircle2 className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{pop.profile}</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>
      <button type="button" data-attr="popover-toggle-shift" onClick={() => { onToggleShiftMode(); onClose(); }} className={rowCls}>
        <span className="inline-flex min-w-0 items-center gap-2.5">
          <MoonStar className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span className="whitespace-nowrap">{pop.toggleShift}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
          {isNightShift ? pc.shift.nightName : pc.shift.dayName}
        </span>
      </button>
      <button type="button" data-attr="popover-daily-ritual" onClick={() => { onOpenDailyRitual(); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{pop.dailyRitual}</span>
        </span>
      </button>

      <div className="my-1.5 h-px bg-[var(--border-hairline)]" />

      <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        {pop.secAppearance}
      </div>
      <button type="button" data-attr="popover-toggle-theme" onClick={onToggleThemeMode} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          {isDark ? <Moon className="h-4 w-4 text-amber-400" strokeWidth={1.75} /> : <Sun className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />}
          <span>{pop.theme}</span>
        </span>
        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
          {isDark ? t.common.themes.dark : t.common.themes.light}
        </span>
      </button>
      <button type="button" data-attr="popover-notifications" onClick={() => { onOpenNotifications(); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Bell className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{pop.notifications}</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>
      <button type="button" data-attr="popover-shortcuts" onClick={() => { onClose(); onOpenCommandPalette(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Keyboard className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{pop.shortcuts}</span>
        </span>
        <kbd className="font-mono-num rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
          Ctrl+K
        </kbd>
      </button>

      <div className="my-1.5 h-px bg-[var(--border-hairline)]" />

      <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
        {pop.secSecurity}
      </div>
      <button type="button" role="switch" aria-checked={localOnlyLock} data-attr="popover-local-lock" onClick={onToggleLocalLock} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{pop.localLock}</span>
        </span>
        <span className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${localOnlyLock ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]'}`}>
          <span className={`h-4 w-4 rounded-full bg-white shadow-2xs transition-transform ${localOnlyLock ? 'translate-x-4' : 'translate-x-0'}`} />
        </span>
      </button>
      <button type="button" data-attr="popover-e2ee" onClick={() => { onOpenSettingsTab('security'); onClose(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Lock className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{pop.e2ee}</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>
      <button type="button" data-attr="popover-whats-new" onClick={() => { onClose(); onOpenWhatsNew(); }} className={rowCls}>
        <span className="inline-flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>{fmtCopy(pop.whatsNew, { version: __APP_VERSION__ })}</span>
        </span>
      </button>
      {onOpenBillingHistory && (
        <button type="button" data-attr="popover-billing-history" onClick={() => { onClose(); onOpenBillingHistory(); }} className={rowCls}>
          <span className="inline-flex items-center gap-2.5">
            <Receipt className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
            <span>Lịch sử thanh toán</span>
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        </button>
      )}
      {onOpenProductFeedback && (
        <button
          type="button"
          data-attr="popover-product-feedback"
          data-testid="open-product-feedback-btn"
          onClick={() => { onClose(); onOpenProductFeedback(); }}
          className={`${rowCls} ${isStudentVerified ? 'border border-[#C85A28]/30 bg-[#C85A28]/8' : ''}`}
        >
          <span className="inline-flex items-center gap-2.5">
            <MessageSquarePlus className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
            <span>Góp ý cải thiện</span>
          </span>
          {isStudentVerified && (
            <span className="rounded-full bg-[#C85A28]/15 px-2 py-0.5 text-[10px] font-bold text-[#C85A28]">
              Pro SV
            </span>
          )}
        </button>
      )}
      <button
        type="button"
        data-attr="popover-full-settings"
        onClick={() => { onOpenSettingsTab('profile'); onClose(); }}
        className="mt-1 flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:border-[var(--accent-border)]"
      >
        <span className="inline-flex items-center gap-2">
          <Settings2 className="h-4 w-4" strokeWidth={1.8} />
          <span>{pop.fullSettings}</span>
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
          aria-label={pop.mobileTitle}
          data-testid="mobile-settings-bottom-sheet"
          style={{ zIndex: 999 }}
          onClick={(e) => e.stopPropagation()}
          className="animate-sheet-slide-up fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 text-xs text-[var(--text-primary)] shadow-2xl"
        >
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--border-strong)]" />
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
            <span className="font-display text-sm font-bold text-[var(--text-primary)]">{pop.mobileTitle}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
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
        aria-label="Menu Cài đặt nhanh Pixel Planner"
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
