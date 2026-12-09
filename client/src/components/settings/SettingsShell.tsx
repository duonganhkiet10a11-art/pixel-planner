import type { ReactNode } from 'react';
import { BookOpen, Bot, Cloud, Database, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { LuxuryButton } from '../ui';

export type SettingsTabId = 'profile' | 'ai' | 'security' | 'backup';

const SETTINGS_TABS: {
  id: SettingsTabId;
  label: string;
  desc: string;
  Icon: typeof UserCircle2;
}[] = [
  { id: 'profile', label: 'Hồ sơ & Nhịp sống', desc: 'Nghề nghiệp, giờ vàng, giao diện', Icon: UserCircle2 },
  { id: 'ai', label: 'Trợ lý AI & Local', desc: 'Model nội bộ, RAG & khóa ngoại tuyến', Icon: Bot },
  { id: 'security', label: 'Bảo mật & Tài khoản', desc: '2FA TOTP, phiên & vùng nguy hiểm', Icon: ShieldCheck },
  { id: 'backup', label: 'Sao lưu & Thiết bị', desc: 'Snapshot JSON, QR & Push PWA', Icon: Database },
];

export function SettingsShell({
  activeTab,
  onChangeTab,
  localOnlyLock = false,
  onOpenLanding,
  children,
}: {
  activeTab: SettingsTabId;
  onChangeTab: (tab: SettingsTabId) => void;
  localOnlyLock?: boolean;
  onOpenLanding?: () => void;
  children: ReactNode;
}) {
  const { user } = useAuth();

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
      <aside className="min-w-0 lg:sticky lg:top-20 lg:space-y-3">
        <nav
          aria-label="Danh mục cài đặt"
          className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:rounded-2xl lg:border lg:border-[var(--border-hairline)] lg:bg-[var(--surface-elevated)] lg:p-2 lg:shadow-xs"
        >
          {SETTINGS_TABS.map(({ id, label, desc, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-attr={`settings-tab-${id}`}
                onClick={() => onChangeTab(id)}
                className={`tactile-btn flex min-h-[44px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-left transition-colors lg:w-full ${
                  active
                    ? 'tactile-btn-primary'
                    : 'tactile-btn-secondary lg:border-transparent lg:bg-transparent lg:shadow-none lg:hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold leading-tight">{label}</span>
                  <span className={`hidden text-[10px] leading-tight lg:block ${active ? 'opacity-85' : 'text-[var(--text-muted)]'}`}>
                    {desc}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Pinned Sidebar Account & Sync Status Card (matches Figma 240px sidebar) */}
        <div
          data-attr="settings-sidebar-status"
          className="hidden space-y-2 rounded-2xl border border-[#E8E2D9] bg-[#FFFFFF] p-3.5 shadow-2xs lg:block"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              {localOnlyLock ? <ShieldCheck className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {user?.displayName || user?.email || 'Chế độ Khách (Local)'}
              </div>
              <div className="truncate text-[10px] text-[var(--text-muted)]">
                {localOnlyLock ? 'Offline Lock · Chỉ cục bộ' : user ? 'Firebase Cloud Sync' : 'SQLite Cục bộ'}
              </div>
            </div>
          </div>

          {onOpenLanding && (
            <LuxuryButton
              variant="secondary"
              size="sm"
              fullWidth
              onClick={onOpenLanding}
              data-attr="settings-open-showcase"
              leftIcon={<BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
            >
              Xem Portfolio Showcase
            </LuxuryButton>
          )}
        </div>
      </aside>

      <div className="mx-auto w-full min-w-0 max-w-3xl space-y-6">
        {onOpenLanding && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-soft)] px-4 py-2.5 lg:hidden">
            <span className="text-xs text-[var(--text-secondary)]">Trang giới thiệu &amp; Cẩm nang</span>
            <LuxuryButton
              variant="secondary"
              size="sm"
              onClick={onOpenLanding}
              data-attr="settings-open-showcase-mobile"
              leftIcon={<BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
            >
              Xem Showcase
            </LuxuryButton>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
