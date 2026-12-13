import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

const NAV_LINKS = [
  { id: 'features', label: 'Tính năng' },
  { id: 'video-demo', label: 'Demo v1.0.2' },
  { id: 'local-security', label: 'Bảo mật 3 lớp' },
  { id: 'download', label: 'Tải ứng dụng' },
] as const;

interface LandingNavbarProps {
  onEnterWorkspace: () => void;
}

export function LandingNavbar({ onEnterWorkspace }: LandingNavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNav = (id: string) => {
    setDrawerOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-50 w-full px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between rounded-full border border-[#E8E2D9] bg-white/90 px-4 shadow-[0_8px_24px_-12px_rgba(31,27,24,0.12)] backdrop-blur-md sm:h-16 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex min-w-0 items-center gap-2.5"
        >
          <BrandLogo size="sm" />
          <span className="font-editorial truncate text-lg font-semibold text-[#1F1B18]">
            Pixel Planner
          </span>
        </a>

        <nav aria-label="Điều hướng chính" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className="cursor-pointer text-sm font-medium text-[#6E655F] transition-colors hover:text-[#1F1B18]"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-attr="nav-open-workspace"
            onClick={onEnterWorkspace}
            className="hidden h-10 cursor-pointer items-center justify-center rounded-full bg-[#D96B43] px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgba(217,107,67,0.5)] transition-colors hover:bg-[#C55B34] md:inline-flex"
          >
            Mở Workspace
          </button>

          <button
            type="button"
            aria-label={drawerOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] transition-colors hover:bg-[#F3ECE4] md:hidden"
          >
            {drawerOpen ? <X className="h-5 w-5" strokeWidth={1.8} /> : <Menu className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div className="mx-auto mt-2 max-w-5xl rounded-3xl border border-[#E8E2D9] bg-white/95 p-4 shadow-[0_16px_40px_-12px_rgba(31,27,24,0.16)] backdrop-blur-md md:hidden">
          <nav aria-label="Menu di động" className="flex flex-col gap-1">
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
          <div className="mt-3 border-t border-[#E8E2D9] pt-3">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onEnterWorkspace();
              }}
              className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#D96B43] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#C55B34]"
            >
              Mở Workspace
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
