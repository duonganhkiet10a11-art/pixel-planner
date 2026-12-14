import { useEffect, useState } from 'react';
import { ChevronDown, LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../i18n/I18nContext';
import { AuthModal } from '../auth/AuthModal';
import { LuxuryButton } from '../ui';

export function AuthHeaderControl({
  compact = false,
  personaName,
  personaSubtitle,
}: {
  compact?: boolean;
  personaName?: string;
  personaSubtitle?: string;
}) {
  const { user, loading, logout } = useAuth();
  const { lang } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onOpenAuth = (ev: Event) => {
      const reason = (ev as CustomEvent<{ reason?: string }> | undefined)?.detail?.reason;
      setAuthNotice(typeof reason === 'string' && reason.trim() ? reason : null);
      setModalOpen(true);
    };
    window.addEventListener('pp:open-auth-modal', onOpenAuth);
    return () => window.removeEventListener('pp:open-auth-modal', onOpenAuth);
  }, []);

  const logoutLabel = lang === 'ja' ? 'ログアウト' : lang === 'en' ? 'Sign out' : 'Đăng xuất';
  const loginLabel = lang === 'ja' ? 'ログイン' : lang === 'en' ? 'Sign in' : 'Đăng nhập';

  if (loading) {
    return (
      <div className={compact ? 'ceramic-surface h-8 w-8 animate-pulse rounded-full' : 'ceramic-surface h-11 w-11 animate-pulse rounded-full sm:h-9 sm:w-20'} />
    );
  }

  if (user) {
    const displayName =
      personaName?.trim() ||
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'Member';
    const initial = displayName.charAt(0).toUpperCase();

    if (compact) {
      return (
        <div className="relative">
          <button
            type="button"
            data-attr="header-avatar-btn"
            data-testid="header-user-persona-badge"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={displayName}
            title={personaSubtitle ? `${displayName} · ${personaSubtitle}` : displayName}
            className="inline-flex h-8 max-w-[260px] cursor-pointer items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-2.5 text-xs text-[var(--text-primary)] shadow-2xs transition-colors hover:border-[#D96B38]"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#D96B38] text-[11px] font-bold text-white">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initial}</span>
              )}
            </span>
            <span className="hidden min-w-0 items-center gap-1.5 sm:inline-flex">
              <span className="max-w-[92px] truncate font-semibold text-[var(--text-primary)]">{displayName}</span>
              {personaSubtitle && (
                <span className="max-w-[130px] truncate rounded-full bg-[#D96B38]/12 px-2 py-0.5 text-[10px] font-semibold text-[#D96B38]">
                  {personaSubtitle}
                </span>
              )}
            </span>
            <ChevronDown className="hidden h-3 w-3 shrink-0 text-[var(--text-muted)] sm:block" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-10 z-50 w-56 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-xs text-[var(--text-primary)] shadow-xl">
                <div className="border-b border-[var(--border-hairline)] px-2.5 py-2">
                  <div className="truncate font-semibold text-[var(--text-primary)]">{displayName}</div>
                  {personaSubtitle && <div className="truncate text-[10px] font-semibold text-[#D96B38]">{personaSubtitle}</div>}
                  {user.email && <div className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout();
                  }}
                  className="mt-1 flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 font-semibold text-[var(--danger-fg)] hover:bg-[var(--danger-bg)]"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                  <span>{logoutLabel}</span>
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    return (
      <div className="ceramic-surface flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full pl-1.5 pr-1.5 sm:min-h-[36px] sm:gap-2 sm:pl-1.5 sm:pr-2">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="h-6 w-6 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[11px] font-bold text-[var(--accent-contrast)]">
            {initial}
          </span>
        )}
        <span className="hidden max-w-[96px] truncate text-xs font-medium text-[var(--text-primary)] sm:inline">
          {displayName}
        </span>
        <LuxuryButton
          variant="danger"
          size="sm"
          onClick={() => void logout()}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="!min-h-[44px] !min-w-[44px] !rounded-full !px-2 !text-[11px] sm:!min-h-[28px] sm:!min-w-0"
          leftIcon={<LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />}
        >
          <span className="hidden md:inline">Đăng xuất</span>
        </LuxuryButton>
      </div>
    );
  }

  const guestName = personaName?.trim() || 'Guest';
  const guestInitial = guestName.charAt(0).toUpperCase();

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          aria-label={loginLabel}
          title={personaSubtitle ? `${guestName} · ${personaSubtitle}` : loginLabel}
          data-attr="header-login-btn"
          data-testid="header-user-persona-badge"
          className="inline-flex h-8 max-w-[260px] cursor-pointer items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-2.5 text-xs text-[var(--text-primary)] shadow-2xs transition-colors hover:border-[#D96B38]"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D96B38] text-[11px] font-bold text-white">
            {guestInitial}
          </span>
          <span className="hidden min-w-0 items-center gap-1.5 sm:inline-flex">
            <span className="max-w-[92px] truncate font-semibold text-[var(--text-primary)]">{guestName}</span>
            {personaSubtitle && (
              <span className="max-w-[130px] truncate rounded-full bg-[#D96B38]/12 px-2 py-0.5 text-[10px] font-semibold text-[#D96B38]">
                {personaSubtitle}
              </span>
            )}
          </span>
          <LogIn className="h-3 w-3 shrink-0 text-[#D96B38]" strokeWidth={1.9} />
        </button>
      ) : (
        <LuxuryButton
          variant="secondary"
          size="sm"
          onClick={() => setModalOpen(true)}
          aria-label={loginLabel}
          title={loginLabel}
          data-attr="header-login-btn"
          className="!min-h-[34px] !rounded-full !px-3.5"
          leftIcon={<LogIn className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />}
        >
          <span>{loginLabel}</span>
        </LuxuryButton>
      )}

      <AuthModal
        open={modalOpen}
        authNotice={authNotice}
        onClose={() => {
          setModalOpen(false);
          setAuthNotice(null);
        }}
      />
    </>
  );
}
