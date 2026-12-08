import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, PlusSquare, Share, X } from 'lucide-react';
import {
  getCurrentPushSubscription,
  isPushSupported,
  subscribeToPush,
} from '../utils/pushManager';
import { ShimmerButton } from './ui';

type BannerMode = 'NONE' | 'IOS_INSTALL' | 'IOS_ENABLE_PUSH';

function detectIosAndStandalone(): { isIOS: boolean; isStandalone: boolean } {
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

export function IosInstallAndPushBanner() {
  const [mode, setMode] = useState<BannerMode>('NONE');
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (window.sessionStorage.getItem('ios-banner-dismissed') === '1') {
      return;
    }

    const { isIOS, isStandalone } = detectIosAndStandalone();
    if (!isIOS) return;

    if (!isStandalone) {
      setMode('IOS_INSTALL');
      return;
    }

    if (!isPushSupported()) return;

    void getCurrentPushSubscription().then((sub) => {
      if (!sub || Notification.permission !== 'granted') {
        setMode('IOS_ENABLE_PUSH');
      }
    });
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    window.sessionStorage.setItem('ios-banner-dismissed', '1');
  };

  // Directly bound to user click event to satisfy Apple iOS Push security
  const handleEnablePush = () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    void subscribeToPush()
      .then(() => {
        setFeedback('Đã bật thông báo & lời nhắc trên iPhone!');
        window.setTimeout(() => setMode('NONE'), 1800);
      })
      .catch((err: unknown) => {
        setFeedback(
          err instanceof Error
            ? err.message
            : 'Vui lòng cấp quyền thông báo trong Cài đặt iPhone.'
        );
      })
      .finally(() => {
        setBusy(false);
      });
  };

  if (dismissed || mode === 'NONE') return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="luxury-glass relative rounded-3xl px-4 py-3.5 sm:px-5"
      >
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Ẩn thông báo hướng dẫn"
          className="absolute right-3 top-3 rounded-full p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        {mode === 'IOS_INSTALL' && (
          <div className="flex flex-col gap-2.5 pr-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Share className="h-4 w-4" />
              </div>
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  Cài đặt App trên iPhone:{' '}
                </span>
                Bấm nút <span className="font-semibold">Chia sẻ</span> ở thanh dưới Safari
                {' -> '}Chọn{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)]">
                  <PlusSquare className="h-3.5 w-3.5" />
                  Thêm vào MH chính
                </span>{' '}
                để cài App &amp; nhận lời nhắc mỗi ngày.
              </div>
            </div>
          </div>
        )}

        {mode === 'IOS_ENABLE_PUSH' && (
          <div className="flex flex-col gap-3 pr-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Sẵn sàng nhận lời nhắc thông minh
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {feedback ?? 'Nhận nhắc việc đúng giờ và lời chúc buổi sáng từ AI.'}
                </div>
              </div>
            </div>

            <ShimmerButton
              type="button"
              disabled={busy}
              onClick={handleEnablePush}
              className="w-full px-4 py-2 text-xs sm:w-auto"
            >
              <BellRing className="h-3.5 w-3.5" strokeWidth={1.6} />
              {busy ? 'Đang kích hoạt...' : 'Bật Thông Báo & Lời Nhắc trên iPhone'}
            </ShimmerButton>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
