import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ShieldCheck, SquarePen } from 'lucide-react';
import type { Profession } from '../../types/models';
import { getProfessionOption, PROFESSION_OPTIONS } from '../../utils/professionPrompts';

interface MobileFloatingHeaderProps {
  profession: Profession;
  customRoleTitle?: string | null;
  isConnected: boolean;
  localOnlyLock: boolean;
  onOpenDrawer: () => void;
  onCreateChat: () => void;
  onSelectProfession: (profession: Profession) => Promise<void>;
  onOpenStudio: () => void;
}

const PROFESSION_LIST = Object.values(PROFESSION_OPTIONS);

export function MobileFloatingHeader({
  profession,
  customRoleTitle,
  isConnected,
  localOnlyLock,
  onOpenDrawer,
  onCreateChat,
  onSelectProfession,
  onOpenStudio,
}: MobileFloatingHeaderProps) {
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

  return (
    <header
      ref={menuRef}
      data-testid="mobile-floating-header"
      style={{ zIndex: 30 }}
      className="sticky top-0 z-30 shrink-0 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5 lg:hidden"
    >
      <div className="relative mx-auto flex h-12 max-w-lg items-center justify-between gap-2">
        {/* Left: Circular 2-bar Drawer Trigger */}
        <button
          type="button"
          onClick={onOpenDrawer}
          data-attr="mobile-drawer-open"
          aria-label="Mở menu điều hướng và lịch sử"
          className="luxury-glass flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] active:scale-95"
        >
          <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true">
            <path d="M1.5 2.5H14.5M1.5 9.5H10.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>

        {/* Center: Compact Role Selector Pill */}
        <button
          type="button"
          onClick={() => { setRoleOpen((v) => !v); setLockOpen(false); }}
          data-attr="mobile-role-pill"
          className="luxury-glass inline-flex h-10 min-w-0 max-w-[54%] cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-semibold text-[var(--text-primary)] active:scale-[0.98]"
        >
          <span className="truncate">Pixel AI · {profMeta.shortLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
        </button>

        {/* Right: Pill Cluster (New Chat + Lock/Network Badge) */}
        <div className="luxury-glass flex h-10 shrink-0 items-center gap-1 rounded-full px-1.5">
          <button
            type="button"
            onClick={onCreateChat}
            data-attr="mobile-new-chat"
            aria-label="Tạo cuộc trò chuyện mới"
            title="Chat mới"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
          >
            <SquarePen className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => { setLockOpen((v) => !v); setRoleOpen(false); }}
            data-attr="mobile-lock-badge"
            aria-label="Trạng thái bảo mật & kết nối"
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 text-[10px] font-semibold text-[var(--accent-primary)]"
          >
            <ShieldCheck className="h-3 w-3 shrink-0" strokeWidth={2} />
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                localOnlyLock
                  ? 'bg-[var(--accent-primary)]'
                  : isConnected
                    ? 'bg-emerald-500'
                    : 'bg-amber-400'
              }`}
            />
          </button>
        </div>

        {/* Role Quick Switcher Popover */}
        {roleOpen && (
          <div className="absolute left-1/2 top-12 z-50 w-64 -translate-x-1/2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Đổi nhanh vai trò AI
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
              Mở Studio cá nhân hóa
            </button>
          </div>
        )}

        {/* Network/Lock Status Popover */}
        {lockOpen && (
          <div className="absolute right-0 top-12 z-50 w-56 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs shadow-xl">
            <div className="font-semibold text-[var(--text-primary)]">
              {localOnlyLock ? 'Offline Lock đang bật' : isConnected ? 'Đã kết nối Realtime' : 'Chế độ Local-First'}
            </div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Dữ liệu được mã hóa &amp; lưu trữ an toàn trên thiết bị của bạn.
            </p>
          </div>
        )}
      </div>
    </header>
  );
}
