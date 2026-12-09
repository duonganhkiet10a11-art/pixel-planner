import type { ReactNode } from 'react';
import { BookOpen, Bot, Cloud, Database, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { LuxuryButton } from '../ui';

export type SettingsTabId = 'profile' | 'ai' | 'security' | 'backup';

const SETTINGS_TABS: {
  id: SettingsTabId;
  label: string;
  Icon: typeof UserCircle2;
}[] = [
  { id: 'profile', label: 'Hồ sơ & Nhịp sống', Icon: UserCircle2 },
  { id: 'ai', label: 'Trợ lý AI & Local', Icon: Bot },
  { id: 'security', label: 'Bảo mật & Tài khoản', Icon: ShieldCheck },
  { id: 'backup', label: 'Sao lưu & Thiết bị', Icon: Database },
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
      <aside className="flex min-w-0 flex-col justify-between gap-4 rounded-3xl border border-[#E8E2D9] bg-white p-4 shadow-[0_12px_32px_-12px_rgba(31,27,24,0.06)] lg:sticky lg:top-20 lg:min-h-[540px]">
        <div className="space-y-4">
          <div className="hidden items-center gap-2.5 border-b border-[#EFE9E1] pb-3 lg:flex">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <div className="font-editorial truncate text-base font-semibold text-[#1F1B18]">Pixel Planner</div>
              <div className="truncate text-[10px] text-[#6E655F]">Sống có kế hoạch, mỗi ngày</div>
            </div>
          </div>

          <h2 className="font-editorial px-1 text-2xl font-semibold text-[#1F1B18]">Cài đặt</h2>

          <nav aria-label="Danh mục cài đặt" className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SETTINGS_TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-attr={`settings-tab-${id}`}
                  onClick={() => onChangeTab(id)}
                  className={`flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 text-left text-xs font-semibold transition-colors lg:w-full ${
                    active
                      ? 'bg-[#D96B43] text-white shadow-[0_8px_18px_-6px_rgba(217,107,67,0.45)]'
                      : 'text-[#6E655F] hover:bg-[#FAF8F5] hover:text-[#1F1B18]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Pinned Sidebar Status Card */}
        <div data-attr="settings-sidebar-status" className="hidden space-y-2.5 border-t border-[#EFE9E1] pt-3 lg:block">
          <div className="flex items-center gap-2.5 rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] p-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 truncate text-xs font-semibold text-[#1F1B18]">
                {localOnlyLock ? <ShieldCheck className="h-3.5 w-3.5 text-[#D96B43]" /> : <Cloud className="h-3.5 w-3.5 text-[#6E655F]" />}
                <span className="truncate">{localOnlyLock ? 'Offline Lock đang bật' : 'Đã đồng bộ Local & Cloud'}</span>
              </div>
              <div className="truncate text-[10px] text-[#6E655F]">
                {user?.email || 'Offline Lock sẵn sàng'}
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
              leftIcon={<BookOpen className="h-3.5 w-3.5 text-[#D96B43]" />}
            >
              Xem Portfolio Showcase
            </LuxuryButton>
          )}
        </div>
      </aside>

      <div className="mx-auto w-full min-w-0 max-w-4xl space-y-6">
        {onOpenLanding && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E8E2D9] bg-white px-4 py-2.5 lg:hidden">
            <span className="text-xs text-[#6E655F]">Trang giới thiệu &amp; Cẩm nang</span>
            <LuxuryButton
              variant="secondary"
              size="sm"
              onClick={onOpenLanding}
              data-attr="settings-open-showcase-mobile"
              leftIcon={<BookOpen className="h-3.5 w-3.5 text-[#D96B43]" />}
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
