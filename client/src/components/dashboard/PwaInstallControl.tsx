import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { LuxuryButton } from '../ui';
import { PlatformInstallModal, type InstallPlatformTab } from '../landing/PlatformInstallModal';

function detectContext(): { tab: InstallPlatformTab; isStandalone: boolean } {
  if (typeof window === 'undefined') return { tab: 'windows', isStandalone: false };
  const ua = window.navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalone = nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  return { tab: isIOS ? 'iphone' : /Android/i.test(ua) ? 'android' : 'windows', isStandalone };
}

export function PwaInstallControl() {
  const [{ tab, isStandalone }, setCtx] = useState(detectContext);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    const refresh = () => setCtx(detectContext());
    const onInstalled = () => { setOpen(false); setCtx((p) => ({ ...p, isStandalone: true })); };
    mq.addEventListener('change', refresh);
    window.addEventListener('appinstalled', onInstalled);
    return () => { mq.removeEventListener('change', refresh); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (isStandalone) return null;

  return (
    <>
      <LuxuryButton
        variant="secondary"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label="Tải App về máy"
        title="Cài đặt Pixel Planner như ứng dụng"
        className="!min-w-[44px] !rounded-full !px-2.5 sm:!min-w-0 sm:!px-3.5"
        leftIcon={<Download className="h-4 w-4 shrink-0 text-[var(--accent-primary)] sm:h-3.5 sm:w-3.5" strokeWidth={1.7} />}
      >
        <span className="hidden sm:inline">Tải App</span>
      </LuxuryButton>


      <PlatformInstallModal open={open} initialTab={tab} onClose={() => setOpen(false)} />
    </>
  );
}