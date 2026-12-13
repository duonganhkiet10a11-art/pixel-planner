import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

interface LandingNavbarProps {
  onEnterWorkspace: () => void;
}

export function LandingNavbar({ onEnterWorkspace }: LandingNavbarProps) {
  const { t } = useTranslation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const NAV_LINKS = [
    { id: 'features', label: t.landing.nav.features },
    { id: 'video-demo', label: t.landing.nav.demo },
    { id: 'local-security', label: t.landing.nav.security },
    { id: 'download', label: t.landing.nav.download },
  ] as const;

  const handleNav = (id: string) => {
    setDrawerOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-50 w-full px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 rounded-full border border-[#E8E2D9] bg-white/92 px-3.5 shadow-[0_8px_24px_-12px_rgba(31,27,24,0.12)] backdrop-blur-md sm:h-16 sm:px-5">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex min-w-0 items-center gap-2"
        >
          <BrandLogo size="sm" />
          <span className="font-editorial truncate text-base font-semibold text-[#1F1B18] sm:text-lg">
            Pixel Planner
          </span>
        </a>

        <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className="cursor-pointer whitespace-nowrap text-sm font-medium text-[#6E655F] transition-colors hover:text-[#1F1B18]"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher compact lightSurface className="hidden sm:inline-flex" />

          <button
            type="button"
            data-attr="nav-open-workspace"
            onClick={onEnterWorkspace}
            className="hidden h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-[#D96B38] px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgba(217,107,56,0.5)] transition-colors hover:bg-[#C25928] md:inline-flex"
          >
            {t.landing.nav.openWorkspace}
          </button>

          <button
            type="button"
            aria-label={drawerOpen ? t.landing.nav.closeMenu : t.landing.nav.openMenu}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] transition-colors hover:bg-[#F3ECE4] lg:hidden"
          >
            {drawerOpen ? <X className="h-5 w-5" strokeWidth={1.8} /> : <Menu className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div className="mx-auto mt-2 max-w-5xl space-y-3 rounded-3xl border border-[#E8E2D9] bg-white/95 p-4 shadow-[0_16px_40px_-12px_rgba(31,27,24,0.16)] backdrop-blur-md lg:hidden">
          <div className="flex justify-center sm:hidden">
            <LanguageSwitcher compact lightSurface />
          </div>
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className="flex min-h-[44px] w-full items-center rounded-2xl px-4 text-left text-sm font-medium text-[#1F1B18] transition-colors hover:bg-[#FAF8F5]"
              >
                {link.label}
              </button>
            ))}
          </nav>
          <div className="border-t border-[#E8E2D9] pt-3">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onEnterWorkspace();
              }}
              className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#D96B38] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#C25928]"
            >
              {t.landing.nav.openWorkspace}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
