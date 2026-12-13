import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AuthModal } from '../auth/AuthModal';
import { LuxuryButton } from '../ui';

export function AuthHeaderControl({ compact = false }: { compact?: boolean }) {
  const { user, loading, logout } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className={compact ? 'ceramic-surface h-8 w-8 animate-pulse rounded-full' : 'ceramic-surface h-11 w-11 animate-pulse rounded-full sm:h-9 sm:w-20'} />
    );
  }

  if (user) {
    const displayName =
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'Thành viên';
    const initial = displayName.charAt(0).toUpperCase();

    if (compact) {
      return (
        <div className="relative">
          <button
            type="button"
            data-attr="header-avatar-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={`Tài khoản ${displayName}`}
            title={displayName}
            className="flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[var(--border-hairline)] bg-[var(--accent-primary)] text-xs font-bold text-[var(--accent-contrast)] shadow-2xs transition-transform hover:scale-105"
          >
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
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-10 z-50 w-52 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-xs shadow-xl">
                <div className="border-b border-[var(--border-hairline)] px-2.5 py-2">
                  <div className="truncate font-semibold text-[var(--text-primary)]">{displayName}</div>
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
                  <span>Đăng xuất</span>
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

  return (
    <>
      <LuxuryButton
        variant="secondary"
        size="sm"
        onClick={() => setModalOpen(true)}
        aria-label="Đăng nhập"
        title="Đăng nhập & Đồng bộ"
        data-attr="header-login-btn"
        className="!min-h-[34px] !rounded-full !px-3.5"
        leftIcon={<LogIn className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />}
      >
        <span>Đăng nhập</span>
      </LuxuryButton>

      <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
