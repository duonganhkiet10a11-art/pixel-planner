import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AuthModal } from '../auth/AuthModal';
import { LuxuryButton } from '../ui';

export function AuthHeaderControl() {
  const { user, loading, logout } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);

  if (loading) {
    return (
      <div className="ceramic-surface h-11 w-11 animate-pulse rounded-full sm:h-9 sm:w-20" />
    );
  }

  if (user) {
    const displayName =
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'Thành viên';
    const initial = displayName.charAt(0).toUpperCase();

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
        className="!min-w-[44px] !rounded-full !px-2.5 sm:!min-w-0 sm:!px-3.5"
        leftIcon={<LogIn className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" strokeWidth={1.7} />}
      >
        <span className="hidden sm:inline">Đăng nhập</span>
      </LuxuryButton>

      <AuthModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
