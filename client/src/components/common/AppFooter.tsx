import { lazy, Suspense, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { LuxuryButton } from '../ui';
import type { LegalModalTab } from './LegalInfoModal';

const LegalInfoModal = lazy(() =>
  import('./LegalInfoModal').then((m) => ({ default: m.LegalInfoModal }))
);

const FOOTER_LINKS: { id: LegalModalTab; label: string; attr: string }[] = [
  { id: 'about', label: 'Giới thiệu', attr: 'footer-about' },
  { id: 'privacy', label: 'Quyền riêng tư', attr: 'footer-privacy' },
  { id: 'terms', label: 'Điều khoản sử dụng', attr: 'footer-terms' },
  { id: 'feedback', label: 'Góp ý, báo lỗi', attr: 'footer-feedback' },
];

export function AppFooter({ variant = 'landing' }: { variant?: 'landing' | 'workspace' }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<LegalModalTab>('about');

  const openTab = (tab: LegalModalTab) => {
    setActiveTab(tab);
    setModalOpen(true);
  };

  const spacingClass =
    variant === 'workspace'
      ? 'mx-auto w-full max-w-7xl px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-2 sm:px-6 lg:px-8 lg:pb-6'
      : 'w-full pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]';

  return (
    <div className={spacingClass}>
      <footer className="flex flex-col gap-3 border-t border-[#E8E2D9] pt-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-2xs">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} />
          </span>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">Pixel Planner</strong>
            <span className="mx-1.5 text-[var(--text-muted)]">·</span>
            <span>© 2026 Pixel Planner — Trợ lý Lịch trình &amp; AI Cá nhân</span>
          </p>
        </div>

        <nav aria-label="Thông tin pháp lý và hỗ trợ" className="flex flex-wrap items-center gap-2">
          {FOOTER_LINKS.map((item) => (
            <LuxuryButton
              key={item.id}
              variant="ghost"
              size="sm"
              data-attr={item.attr}
              onClick={() => openTab(item.id)}
              className="!px-2.5 !text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {item.label}
            </LuxuryButton>
          ))}
        </nav>
      </footer>

      {modalOpen && (
        <Suspense fallback={null}>
          <LegalInfoModal
            open={modalOpen}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onClose={() => setModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
