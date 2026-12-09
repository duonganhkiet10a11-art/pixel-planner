import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, MonitorDown, PlusSquare, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function detectInstallContext(): { isIOS: boolean; isStandalone: boolean } {
  if (typeof window === 'undefined') {
    return { isIOS: false, isStandalone: false };
  }
  const ua = window.navigator.userAgent;
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1);
  const navStandalone = (
    window.navigator as Navigator & { standalone?: boolean }
  ).standalone;
  const isStandalone =
    navStandalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;

  return { isIOS, isStandalone };
}

export function PwaInstallControl() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [{ isIOS, isStandalone }, setCtx] = useState(() =>
    detectInstallContext()
  );
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCtx(detectInstallContext());

    const mq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = () => {
      setCtx(detectInstallContext());
    };
    mq.addEventListener('change', handleDisplayChange);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowGuideModal(false);
      setCtx((prev) => ({ ...prev, isStandalone: true }));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      mq.removeEventListener('change', handleDisplayChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isStandalone) return null;

  const handleInstallClick = () => {
    setShowGuideModal(true);
  };

  const handleNativePrompt = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      setShowGuideModal(false);
      setCtx((prev) => ({ ...prev, isStandalone: true }));
    }
  };

  const handleCopyUrl = async () => {
    const shareUrl = window.location.origin;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label="Tải App về máy"
        title="Cài đặt Pixel Planner như ứng dụng"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] sm:h-9 sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs"
      >
        <Download className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" strokeWidth={1.6} />
        <span className="hidden sm:inline">Tải App</span>
      </button>

      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/35 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => setShowGuideModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="luxury-glass w-full max-w-md space-y-4 rounded-3xl p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/icons/apple-touch-icon.png?v=2"
                    alt="Pixel Planner Icon"
                    className="h-11 w-11 shrink-0 rounded-2xl border border-[var(--border-hairline)] shadow-xs"
                  />
                  <div>
                    <h2
                      id="pwa-install-title"
                      className="font-display text-base font-bold text-[var(--text-primary)]"
                    >
                      Cài đặt Pixel Planner
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      {isIOS
                        ? 'Thêm vào màn hình chính iPhone / iPad'
                        : 'Cài đặt ứng dụng trên iPhone hoặc Máy tính'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  aria-label="Đóng hướng dẫn tải app"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>

              {deferredPrompt && (
                <button
                  type="button"
                  onClick={() => void handleNativePrompt()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-contrast)] shadow-xs transition-opacity hover:opacity-90"
                >
                  <Download className="h-4 w-4" strokeWidth={1.7} />
                  <span>Cài đặt nhanh lên thiết bị này</span>
                </button>
              )}

              <div className="space-y-2.5">
                <div className="ceramic-surface flex items-start gap-3 rounded-2xl p-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <Share className="h-4 w-4" strokeWidth={1.6} />
                  </div>
                  <div className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <div className="font-semibold text-[var(--text-primary)]">
                      Bước 1: Mở menu Chia sẻ trên Safari
                    </div>
                    Bấm biểu tượng <span className="font-semibold">Chia sẻ (Share)</span> ở thanh dưới cùng của trình duyệt Safari.
                  </div>
                </div>

                <div className="ceramic-surface flex items-start gap-3 rounded-2xl p-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <PlusSquare className="h-4 w-4" strokeWidth={1.6} />
                  </div>
                  <div className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <div className="font-semibold text-[var(--text-primary)]">
                      Bước 2: Chọn &quot;Thêm vào MH chính&quot;
                    </div>
                    Cuộn xuống và chọn <span className="font-semibold">Thêm vào MH chính</span> rồi bấm <span className="font-semibold">Thêm</span>.
                  </div>
                </div>

                {!isIOS && (
                  <div className="ceramic-surface flex items-start gap-3 rounded-2xl p-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                      <MonitorDown className="h-4 w-4" strokeWidth={1.6} />
                    </div>
                    <div className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      <div className="font-semibold text-[var(--text-primary)]">
                        Trên Windows (Chrome / Edge) &amp; Android
                      </div>
                      Windows: bấm biểu tượng cài đặt ở góc phải thanh URL để ghim Desktop. Android: mở menu ⋮ trên Chrome → chọn <span className="font-semibold">Cài đặt ứng dụng</span>.
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <div className="min-w-0 flex-1 truncate rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 font-mono-num text-xs text-[var(--text-secondary)]">
                  {typeof window !== 'undefined' ? window.location.origin : ''}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
