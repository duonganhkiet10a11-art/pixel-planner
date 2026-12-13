import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RefreshCw, ShieldCheck, SquarePen } from 'lucide-react';
import type { NetworkConnectionState } from '../../hooks/useNetworkStatus';
import { useTranslation } from '../../i18n/I18nContext';
import type { Profession } from '../../types/models';
import { getProfessionOption, PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

interface MobileFloatingHeaderProps {
  profession: Profession;
  customRoleTitle?: string | null;
  networkStatus: NetworkConnectionState;
  onReconnectNow: () => void;
  onOpenDrawer: () => void;
  onCreateChat: () => void;
  onSelectProfession: (profession: Profession) => Promise<void>;
  onOpenStudio: () => void;
}

const PROFESSION_LIST = Object.values(PROFESSION_OPTIONS);

export function MobileFloatingHeader({
  profession,
  customRoleTitle,
  networkStatus,
  onReconnectNow,
  onOpenDrawer,
  onCreateChat,
  onSelectProfession,
  onOpenStudio,
}: MobileFloatingHeaderProps) {
  const { t } = useTranslation();
  const [roleOpen, setRoleOpen] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const profMeta = getProfessionOption(profession, customRoleTitle);

  useEffect(() => {
    if (!roleOpen && !lockOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setRoleOpen(false);
        setLockOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [roleOpen, lockOpen]);

  const dotCls =
    networkStatus === 'local_lock'
      ? 'bg-[var(--accent-primary)]'
      : networkStatus === 'online'
        ? 'bg-emerald-500'
        : networkStatus === 'waking'
          ? 'bg-amber-400 animate-pulse'
          : 'bg-rose-500';

  const statusTitle =
    networkStatus === 'local_lock'
      ? t.common.network.popoverLocalLock
      : networkStatus === 'online'
        ? t.common.network.popoverConnected
        : networkStatus === 'waking'
          ? t.common.network.popoverWaking
          : t.common.network.popoverOffline;

  return (
    <header
      ref={menuRef}
      data-testid="mobile-floating-header"
      style={{ zIndex: 30 }}
      className="sticky top-0 z-30 shrink-0 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5 lg:hidden"
    >
      <div className="relative mx-auto flex h-12 max-w-lg items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenDrawer}
          data-attr="mobile-drawer-open"
          aria-label={t.landing.nav.openMenu}
          className="luxury-glass flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] active:scale-95"
        >
          <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true">
            <path d="M1.5 2.5H14.5M1.5 9.5H10.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => { setRoleOpen((v) => !v); setLockOpen(false); }}
          data-attr="mobile-role-pill"
          className="luxury-glass inline-flex h-10 min-w-0 max-w-[52%] cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-semibold text-[var(--text-primary)] active:scale-[0.98]"
        >
          <span className="truncate">Pixel AI · {profMeta.shortLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
        </button>

        <div className="luxury-glass flex h-10 shrink-0 items-center gap-2 rounded-full px-2">
          <button
            type="button"
            onClick={onCreateChat}
            data-attr="mobile-new-chat"
            aria-label={t.workspace.nav.newChat}
            title={t.workspace.nav.newChat}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
          >
            <SquarePen className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => { setLockOpen((v) => !v); setRoleOpen(false); }}
            data-attr="mobile-lock-badge"
            aria-label={statusTitle}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 text-[10px] font-semibold text-[var(--accent-primary)]"
          >
            <ShieldCheck className="h-3 w-3 shrink-0" strokeWidth={2} />
            <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
          </button>
        </div>

        {roleOpen && (
          <div className="absolute left-1/2 top-12 z-50 w-64 -translate-x-1/2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t.workspace.nav.quickRoleSwitch}
            </div>
            {PROFESSION_LIST.map((item) => {
              const active = profession === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setRoleOpen(false);
                    void onSelectProfession(item.id);
                  }}
                  className={`flex min-h-[38px] w-full cursor-pointer items-center justify-between rounded-xl px-2.5 text-left text-xs ${
                    active ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]' : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <span className="truncate">{item.shortLabel}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => { setRoleOpen(false); onOpenStudio(); }}
              className="mt-1 flex min-h-[36px] w-full cursor-pointer items-center justify-center rounded-xl border-t border-[var(--border-hairline)] pt-1 text-[11px] font-semibold text-[var(--accent-primary)]"
            >
              {t.workspace.nav.openStudio}
            </button>
          </div>
        )}

        {lockOpen && (
          <div className="absolute right-0 top-12 z-50 w-64 space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs shadow-xl">
            <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${dotCls}`} />
              <span>{statusTitle}</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {t.common.network.popoverDesc}
            </p>
            {networkStatus !== 'online' && networkStatus !== 'local_lock' && (
              <button
                type="button"
                data-attr="mobile-reconnect-now"
                onClick={onReconnectNow}
                className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 text-[11px] font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.common.reconnectNow}</span>
              </button>
            )}
            <div className="border-t border-[var(--border-hairline)] pt-2">
              <LanguageSwitcher compact className="w-full justify-between" />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
