import { lazy, Suspense, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { LuxuryButton } from '../ui';
import type { LegalModalTab } from './LegalInfoModal';

const LegalInfoModal = lazy(() =>
  import('./LegalInfoModal').then((m) => ({ default: m.LegalInfoModal }))
);

const FOOTER_LINKS: { id: LegalModalTab; label: string; attr: string }[] = [
  { id: 'terms', label: 'Điều khoản', attr: 'footer-terms' },
  { id: 'privacy', label: 'Chính sách bảo mật', attr: 'footer-privacy' },
  { id: 'contact', label: 'Liên hệ', attr: 'footer-contact' },
];

export function AppFooter({ variant = 'landing' }: { variant?: 'landing' | 'workspace' }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<LegalModalTab>('terms');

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
      <footer className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLogo size="xs" />
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">Pixel Planner</strong>
            <span className="mx-1.5 text-[var(--text-muted)]">·</span>
            <span>© 2026 Pixel Planner<span className="mx-1.5 text-[var(--text-muted)]">·</span>Hiệu lực pháp lý: 09/12/2026<span className="mx-1.5 text-[var(--text-muted)]">·</span>Local-First by design.</span>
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
