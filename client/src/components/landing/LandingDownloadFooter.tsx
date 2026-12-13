import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Code2, Copy, Download, MessageCircle } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import type { LegalModalTab } from '../common/LegalInfoModal';
import { GITHUB_REPO_URL } from '../../config/appLinks';
import type { InstallPlatformTab } from './PlatformInstallModal';
import { DOWNLOAD_TARGETS } from './downloadLinks';

const LegalInfoModal = lazy(() =>
  import('../common/LegalInfoModal').then((m) => ({ default: m.LegalInfoModal }))
);

const ZALO_PHONE_RAW = '0354279780';
const ZALO_PHONE_DISPLAY = '0354 279 780';
const ZALO_URL = 'https://zalo.me/0354279780';

function WindowsIcon() {
  return (
    <svg className="h-10 w-10 text-[#1D74D8]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 5.5L10.5 4.4V11.5H3V5.5ZM11.5 4.3L21 3V11.5H11.5V4.3ZM3 12.5H10.5V19.6L3 18.5V12.5ZM11.5 12.5H21V21L11.5 19.7V12.5Z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg className="h-10 w-10 text-[#1F1B18]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function AndroidIcon() {
  return (
    <svg className="h-10 w-10 text-[#68A83B]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 00-.83.22l-1.88 3.24a11.43 11.43 0 00-8.94 0L5.65 5.67a.643.643 0 00-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 001 18h22a10.78 10.78 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z" />
    </svg>
  );
}

const PLATFORMS: Array<{
  id: InstallPlatformTab;
  title: string;
  badge: string;
  renderIcon: () => ReactNode;
}> = [
  { id: 'windows', title: 'Windows', badge: '.exe', renderIcon: WindowsIcon },
  { id: 'iphone', title: 'iPhone', badge: 'iOS', renderIcon: AppleIcon },
  { id: 'android', title: 'Android', badge: '.apk', renderIcon: AndroidIcon },
];

export function LandingDownloadFooter({
  onSelectPlatform,
}: {
  onSelectPlatform: (tab: InstallPlatformTab) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalModalTab>('terms');
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const handleCopyPhone = async () => {
    await navigator.clipboard?.writeText(ZALO_PHONE_RAW).catch(() => {});
    setCopied(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const openLegal = (tab: LegalModalTab) => {
    setLegalTab(tab);
    setLegalOpen(true);
  };

  return (
    <section id="download" className="mx-auto w-full max-w-5xl scroll-mt-24 px-4 pb-10 sm:px-6">
      {/* Download Heading */}
      <div className="mx-auto max-w-2xl space-y-2.5 text-center">
        <div className="flex items-center justify-center gap-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#6E655F]">
          <span className="h-px w-10 bg-[#D9CFC2]" />
          <span>Sẵn sàng đồng hành cùng bạn</span>
          <span className="h-px w-10 bg-[#D9CFC2]" />
        </div>
        <h2 className="font-editorial text-4xl font-semibold text-[#1F1B18] sm:text-5xl">
          Tải Pixel Planner
        </h2>
        <p className="text-sm text-[#6E655F]">
          Có mặt trên các nền tảng phổ biến. Tải về và bắt đầu tổ chức cuộc sống theo cách của bạn.
        </p>
      </div>

      {/* 3 Platform Download Cards */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        {PLATFORMS.map((p) => (
          <div
            key={p.id}
            className="editorial-card flex flex-col items-center justify-between gap-4 p-6 text-center"
          >
            <div className="flex flex-col items-center gap-2.5">
              {p.renderIcon()}
              <div className="font-editorial text-2xl font-semibold text-[#1F1B18]">
                {p.title}
              </div>
              <span className="font-mono-num rounded-full bg-[#F3ECE4] px-3 py-0.5 text-xs font-medium text-[#6E655F]">
                {p.badge}
              </span>
            </div>

            <div className="w-full space-y-2">
              <a
                href={DOWNLOAD_TARGETS[p.id].href}
                download={DOWNLOAD_TARGETS[p.id].filename}
                data-attr={`download-${p.id}`}
                {...(DOWNLOAD_TARGETS[p.id].external ? { rel: 'noopener noreferrer' } : {})}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D96B43] px-4 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(217,107,67,0.45)] transition-colors hover:bg-[#C55B34]"
              >
                <Download className="h-4 w-4" strokeWidth={1.8} />
                <span>Tải xuống</span>
              </a>
              <p className="font-mono-num text-[11px] text-[#6E655F]">{DOWNLOAD_TARGETS[p.id].meta}</p>
              <button
                type="button"
                data-attr={`download-${p.id}-guide`}
                onClick={() => onSelectPlatform(p.id)}
                className="min-h-[32px] cursor-pointer text-xs text-[#6E655F] underline decoration-[#D9CFC2] underline-offset-4 hover:text-[#D96B43]"
              >
                {DOWNLOAD_TARGETS[p.id].secondaryLabel}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Open-Source & Zalo Support Banners */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#E8E2D9] bg-white px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#1F1B18] text-white">
            <Code2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#1F1B18]">Pixel Planner Open Source (MIT License)</div>
            <p className="text-xs text-[#6E655F]">Kiểm tra mã nguồn đầy đủ, tự host backend &amp; đóng góp trên GitHub.</p>
          </div>
        </div>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-attr="download-github-repo"
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#1F1B18] bg-[#1F1B18] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#332D29]"
        >
          <Code2 className="h-4 w-4" />
          <span>Mã nguồn mở trên GitHub</span>
        </a>
      </div>

      {/* Zalo Support Banner */}
      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#E8E2D9] bg-[#F5EAE2] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0068FF] text-sm font-extrabold tracking-tight text-white shadow-xs">
            Zalo
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-base font-bold text-[#1F1B18]">
              Hỗ trợ qua Zalo:{' '}
              <button
                type="button"
                onClick={() => void handleCopyPhone()}
                title="Bấm để chép SĐT 0354279780"
                className="font-mono-num cursor-pointer underline decoration-[#D96B43]/50 underline-offset-4 hover:text-[#D96B43]"
              >
                {ZALO_PHONE_DISPLAY}
              </button>
            </div>
            <p className="text-xs text-[#6E655F]">
              Chúng tôi luôn sẵn sàng hỗ trợ bạn trong quá trình sử dụng Pixel Planner
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-attr="support-copy-phone"
            onClick={() => void handleCopyPhone()}
            aria-label="Chép số điện thoại Zalo 0354 279 780"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E8E2D9] bg-white px-3.5 text-xs font-semibold text-[#1F1B18] transition-colors hover:border-[#D96B43]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#D96B43]" />}
            <span>{copied ? 'Đã chép' : 'Chép SĐT'}</span>
          </button>

          <a
            href={ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-attr="support-zalo-link"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D96B43]/50 bg-white px-4 text-xs font-semibold text-[#D96B43] transition-colors hover:bg-[#D96B43] hover:text-white"
          >
            <MessageCircle className="h-4 w-4" strokeWidth={1.8} />
            <span>Chat Zalo</span>
          </a>
        </div>
      </div>

      {/* Minimal Footer */}
      <footer className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[#E8E2D9] pt-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <span className="font-editorial text-lg font-semibold text-[#1F1B18]">Pixel Planner</span>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <nav aria-label="Thông tin pháp lý" className="flex flex-wrap items-center gap-3 text-xs text-[#6E655F]">
            <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer" data-attr="footer-github" className="min-h-[36px] inline-flex items-center font-semibold text-[#D96B43] hover:underline">
              Mã nguồn mở trên GitHub
            </a>
            <span aria-hidden="true" className="text-[#D9CFC2]">|</span>
            <button type="button" data-attr="footer-terms" onClick={() => openLegal('terms')} className="min-h-[36px] cursor-pointer hover:text-[#1F1B18]">
              Điều khoản
            </button>
            <span aria-hidden="true" className="text-[#D9CFC2]">|</span>
            <button type="button" data-attr="footer-privacy" onClick={() => openLegal('privacy')} className="min-h-[36px] cursor-pointer hover:text-[#1F1B18]">
              Chính sách bảo mật
            </button>
            <span aria-hidden="true" className="text-[#D9CFC2]">|</span>
            <button type="button" data-attr="footer-contact" onClick={() => openLegal('contact')} className="min-h-[36px] cursor-pointer hover:text-[#1F1B18]">
              Liên hệ
            </button>
          </nav>
          <p className="text-xs text-[#6E655F]">
            © 2026 Pixel Planner · Hiệu lực pháp lý: 09/12/2026 · Local-First by design.
          </p>
        </div>
      </footer>

      {legalOpen && (
        <Suspense fallback={null}>
          <LegalInfoModal
            open={legalOpen}
            activeTab={legalTab}
            onSelectTab={setLegalTab}
            onClose={() => setLegalOpen(false)}
          />
        </Suspense>
      )}
    </section>
  );
}
