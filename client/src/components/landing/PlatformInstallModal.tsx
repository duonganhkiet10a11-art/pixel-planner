import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Laptop, Smartphone, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { PRODUCTION_APP_URL } from '../../config/appLinks';
import { useTranslation } from '../../i18n/I18nContext';
import { AndroidPanel, IphonePanel, WindowsPanel } from './InstallPlatformPanels';

export type InstallPlatformTab = 'windows' | 'iphone' | 'android';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const TABS: Record<InstallPlatformTab, { label: string }> = {
  windows: { label: 'Windows' },
  iphone: { label: 'iPhone' },
  android: { label: 'Android' },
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
  const { t } = useTranslation();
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(PRODUCTION_APP_URL).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="platform-install-title"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-3 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#E6DFD5] bg-[#FAF8F5] text-[#1C1917] shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 p-4 pb-2 sm:p-5 sm:pb-2">
          <div className="flex items-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <h3 id="platform-install-title" className="font-editorial text-xl font-semibold text-[#1C1917]">
                {t.landing.download.modalTitle}
              </h3>
              <p className="text-xs text-[#6E655F]">{t.landing.download.modalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#6E655F] hover:bg-[#F3EFEA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2 px-4 sm:px-5">
          {(Object.keys(TABS) as InstallPlatformTab[]).map((key) => {
            const selected = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`install-tab-${key}`}
                onClick={() => setTab(key)}
                className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-[#D96B38] text-white shadow-xs'
                    : 'border border-[#E6DFD5] bg-[#F3EFEA] text-[#5C544E] hover:text-[#1C1917]'
                }`}
              >
                {key === 'windows' ? <Laptop className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
                {TABS[key].label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {deferredPrompt && tab !== 'iphone' && (
            <button
              type="button"
              onClick={() => void handleNativeInstall()}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--accent-primary)] px-4 text-xs font-semibold text-[var(--accent-primary)]"
            >
              <Download className="h-4 w-4" />
              {t.landing.download.modalTitle}
            </button>
          )}

          {tab === 'windows' && <WindowsPanel />}
          {tab === 'iphone' && <IphonePanel />}
          {tab === 'android' && <AndroidPanel />}

          <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3">
            <div className="shrink-0 rounded-xl bg-white p-2" data-testid="install-qr">
              <QRCodeSVG value={PRODUCTION_APP_URL} size={104} level="M" marginSize={0} />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-[11px] text-[var(--text-muted)]">{t.landing.download.qrHeading}</p>
              <div
                data-testid="install-url"
                className="font-mono-num break-all rounded-lg border border-[var(--border-hairline)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)]"
              >
                {PRODUCTION_APP_URL}
              </div>
              <button
                type="button"
                onClick={() => void handleCopy()}
                data-testid="install-copy"
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--text-primary)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
                {copied ? t.common.copied : t.common.copy}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
