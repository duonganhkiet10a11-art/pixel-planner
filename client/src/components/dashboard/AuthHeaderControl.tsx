import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AuthModal } from '../auth/AuthModal';

export function AuthHeaderControl() {
  const { user, loading, logout } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);

  if (loading) {
    return (
      <div className="ceramic-surface h-7 w-16 animate-pulse rounded-full sm:h-9 sm:w-20" />
    );
  }

  if (user) {
    const displayName =
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'Thành viên';
    const initial = displayName.charAt(0).toUpperCase();

    return (
      <div className="ceramic-surface flex h-7 shrink-0 items-center gap-1 rounded-full pl-1 pr-1.5 sm:h-9 sm:gap-2 sm:pl-1.5 sm:pr-2.5">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="h-5 w-5 shrink-0 rounded-full object-cover sm:h-6 sm:w-6"
          />
        ) : (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[10px] font-bold text-[var(--accent-contrast)] sm:h-6 sm:w-6 sm:text-xs">
            {initial}
          </span>
        )}
        <span className="hidden max-w-[96px] truncate text-xs font-medium text-[var(--text-primary)] sm:inline">
          {displayName}
        </span>
        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="inline-flex h-6 items-center gap-1 rounded-full px-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-rose-600 sm:h-7 sm:px-2"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
          <span className="hidden md:inline">Đăng xuất</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        aria-label="Đăng nhập"
        title="Đăng nhập & Đồng bộ"
        className="ceramic-surface inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] sm:h-9 sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs"
      >
        <LogIn className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" strokeWidth={1.6} />
        <span className="hidden sm:inline">Đăng nhập</span>
      </button>

      <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
