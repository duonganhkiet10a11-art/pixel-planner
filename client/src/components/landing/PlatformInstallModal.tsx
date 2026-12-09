import { useEffect, useState } from 'react';
import { Check, Copy, Download, Laptop, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

export type InstallPlatformTab = 'windows' | 'iphone' | 'android';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PLATFORM_GUIDES: Record<
  InstallPlatformTab,
  {
    label: string;
    badge: string;
    steps: Array<{ title: string; detail: string }>;
  }
> = {
  windows: {
    label: 'Windows',
    badge: '.exe / Edge & Chrome PWA',
    steps: [
      {
        title: 'Bước 1: Cài đặt nhanh dưới dạng ứng dụng Desktop',
        detail: 'Mở Pixel Planner bằng Microsoft Edge hoặc Google Chrome, bấm biểu tượng Cài đặt (ô có mũi tên) ở góc phải thanh địa chỉ.',
      },
      {
        title: 'Bước 2: Ghim Taskbar & chạy độc lập',
        detail: 'Chọn "Cài đặt (Install)" để mở cửa sổ riêng như ứng dụng Windows .exe, hỗ trợ phím tắt & lưu dữ liệu cục bộ.',
      },
    ],
  },
  iphone: {
    label: 'iPhone',
    badge: 'iOS Safari PWA',
    steps: [
      {
        title: 'Bước 1: Mở bằng trình duyệt Safari trên iPhone',
        detail: 'Nhấn biểu tượng Chia sẻ (Share — ô vuông có mũi tên hướng lên) ở thanh điều hướng phía dưới màn hình.',
      },
      {
        title: 'Bước 2: Chọn "Thêm vào MH chính" (Add to Home Screen)',
        detail: 'Bấm Thêm để có biểu tượng Pixel Planner toàn màn hình và nhận thông báo nhắc việc Web Push.',
      },
    ],
  },
  android: {
    label: 'Android',
    badge: '.apk / Chrome PWA',
    steps: [
      {
        title: 'Bước 1: Mở menu ⋮ trên Google Chrome',
        detail: 'Chạm nút 3 chấm ở góc trên bên phải khi đang mở Pixel Planner trên điện thoại Android.',
      },
      {
        title: 'Bước 2: Chọn "Cài đặt ứng dụng" (Install App)',
        detail: 'Xác nhận cài đặt để tạo ứng dụng độc lập ngoài màn hình chính, hỗ trợ đồng bộ realtime & nhắc việc.',
      },
    ],
  },
};

export function PlatformInstallModal({
  open,
  initialTab,
  onClose,
}: {
  open: boolean;
  initialTab: InstallPlatformTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<InstallPlatformTab>(initialTab);
  const [copied, setCopied] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!open) return null;

  const active = PLATFORM_GUIDES[tab];
  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://pixel-planner-153.web.app';

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="platform-install-title"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-4 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg space-y-4 rounded-3xl border border-[#E8E2D9] bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <h3 id="platform-install-title" className="font-editorial text-xl font-semibold text-[#1F1B18]">
                Cài đặt Pixel Planner
              </h3>
              <p className="text-xs text-[#6E655F]">{active.badge}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn cài đặt"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#6E655F] hover:bg-[#FAF8F5] hover:text-[#1F1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FAF8F5] p-1">
          {(['windows', 'iphone', 'android'] as const).map((key) => {
            const selected = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  selected ? 'bg-[#D96B43] text-white shadow-xs' : 'text-[#6E655F] hover:text-[#1F1B18]'
                }`}
              >
                {key === 'windows' ? <Laptop className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
                <span>{PLATFORM_GUIDES[key].label}</span>
              </button>
            );
          })}
        </div>

        {deferredPrompt && tab !== 'iphone' && (
          <button
            type="button"
            onClick={() => void handleNativeInstall()}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D96B43] px-4 text-xs font-semibold text-white hover:bg-[#C55B34]"
          >
            <Download className="h-4 w-4" />
            <span>Cài đặt ngay lên thiết bị này</span>
          </button>
        )}

        <div className="space-y-2.5">
          {active.steps.map((s, idx) => (
            <div key={s.title} className="flex items-start gap-3 rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#F5EAE2] text-[#D96B43]">
                {idx === 0 ? <Share className="h-3.5 w-3.5" /> : <PlusSquare className="h-3.5 w-3.5" />}
              </span>
              <div className="text-xs leading-relaxed">
                <div className="font-semibold text-[#1F1B18]">{s.title}</div>
                <p className="mt-0.5 text-[#6E655F]">{s.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <div className="font-mono-num min-w-0 flex-1 truncate rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#6E655F]">
            {appUrl}
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#D96B43]/40 bg-white px-4 text-xs font-semibold text-[#1F1B18] hover:border-[#D96B43]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#D96B43]" />}
            <span>{copied ? 'Đã chép' : 'Copy link'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
