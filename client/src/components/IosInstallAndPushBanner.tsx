import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, PlusSquare, Share, X } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import {
  getCurrentPushSubscription,
  isPushSupported,
  subscribeToPush,
} from '../utils/pushManager';
import { ShimmerButton } from './ui';

type BannerMode = 'NONE' | 'IOS_INSTALL' | 'IOS_ENABLE_PUSH';

const VISIT_COUNT_KEY = 'pp_visit_count_v1';
const IOS_DISMISSED_KEY = 'pp_ios_install_dismissed_v1';

function detectIosAndStandalone(): { isIOS: boolean; isStandalone: boolean } {
  if (typeof window === 'undefined') {
    return { isIOS: false, isStandalone: false };
  }
  const ua = window.navigator.userAgent;
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
  const isStandalone =
    navStandalone === true || window.matchMedia('(display-mode: standalone)').matches;

  return { isIOS, isStandalone };
}

export function IosInstallAndPushBanner() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<BannerMode>('NONE');
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(IOS_DISMISSED_KEY) === '1') return;
    } catch { /* noop */ }

    const { isIOS, isStandalone } = detectIosAndStandalone();
    if (!isIOS) return;

    if (!isStandalone) {
      try {
        const visits = Number(window.localStorage.getItem(VISIT_COUNT_KEY) || '0') + 1;
        window.localStorage.setItem(VISIT_COUNT_KEY, String(visits));
        // Show install prompt cleanly on the 2nd visit onward
        if (visits >= 2) setMode('IOS_INSTALL');
      } catch {
        setMode('IOS_INSTALL');
      }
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
    try { window.localStorage.setItem(IOS_DISMISSED_KEY, '1'); } catch { /* noop */ }
  };

  const handleEnablePush = () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    void subscribeToPush()
      .then(() => {
        setFeedback(t.workspace.iosBanner.pushSuccess);
        window.setTimeout(() => setMode('NONE'), 1800);
      })
      .catch((err: unknown) => {
        setFeedback(err instanceof Error ? err.message : t.workspace.iosBanner.pushSubtitle);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  if (dismissed || mode === 'NONE') return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        data-testid="ios-pwa-banner"
        className={
          mode === 'IOS_INSTALL'
            ? 'luxury-glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-3xl px-4 py-3 shadow-xl lg:hidden'
            : 'luxury-glass relative rounded-3xl px-4 py-3.5 sm:px-5'
        }
      >
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.common.close}
          className="absolute right-3 top-3 cursor-pointer rounded-full p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        {mode === 'IOS_INSTALL' && (
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Share className="h-4 w-4" />
            </div>
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">{t.workspace.iosBanner.installLead} </span>
              {t.workspace.iosBanner.installStep1} {' -> '}
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)]">
                <PlusSquare className="h-3.5 w-3.5" />
                {t.workspace.iosBanner.installStep2}
              </span>{' '}
              {t.workspace.iosBanner.installTail}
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
                <div className="text-xs font-semibold text-[var(--text-primary)]">{t.workspace.iosBanner.pushTitle}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{feedback ?? t.workspace.iosBanner.pushSubtitle}</div>
              </div>
            </div>

            <ShimmerButton
              type="button"
              disabled={busy}
              onClick={handleEnablePush}
              className="w-full px-4 py-2 text-xs sm:w-auto"
            >
              <BellRing className="h-3.5 w-3.5" strokeWidth={1.6} />
              {busy ? t.workspace.iosBanner.pushBusy : t.workspace.iosBanner.pushBtn}
            </ShimmerButton>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
