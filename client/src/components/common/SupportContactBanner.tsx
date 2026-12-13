import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { LuxuryButton } from '../ui';

const SUPPORT_PHONE_RAW = '0354279780';
const SUPPORT_PHONE_DISPLAY = '0354 279 780';
const SUPPORT_ZALO_URL = 'https://zalo.me/0354279780';

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function SupportContactBanner({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopyPhone = async () => {
    await copyTextSafe(SUPPORT_PHONE_RAW);
    setCopied(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      aria-label={t.landing.footer.supportTitle}
      className={`rounded-2xl border border-[#E8E2D9] bg-[#FFFFFF] shadow-[0_10px_28px_-14px_rgba(31,29,26,0.12),0_2px_8px_-2px_rgba(31,29,26,0.05)] ${
        compact ? 'p-4 sm:px-5 sm:py-4' : 'p-5 sm:px-7 sm:py-6'
      }`}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[var(--accent-primary)]">
            <MessageCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            <span>{t.landing.footer.supportTitle}</span>
          </div>
          <p className="max-w-[62ch] text-sm leading-[1.6] text-[var(--text-primary)]">
            {t.landing.footer.supportText}{' '}
            <button
              type="button"
              onClick={() => void handleCopyPhone()}
              title={SUPPORT_PHONE_RAW}
              className="font-mono-num inline-flex min-h-[32px] items-center rounded-lg px-1.5 font-bold text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 transition-colors hover:bg-[var(--accent-soft)]"
            >
              {SUPPORT_PHONE_DISPLAY}
            </button>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
          <a
            href={SUPPORT_ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-attr="support-zalo-link"
            className="tactile-btn tactile-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-[13px] font-semibold [font-variant-numeric:tabular-nums] active:scale-[0.98] sm:min-h-[40px] sm:flex-none"
          >
            <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>{t.landing.footer.supportZalo}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" strokeWidth={1.7} />
          </a>

          <LuxuryButton
            variant="secondary"
            size="md"
            data-attr="support-copy-phone"
            onClick={() => void handleCopyPhone()}
            className="flex-1 sm:flex-none"
            leftIcon={
              copied ? (
                <Check className="h-4 w-4 text-emerald-600" strokeWidth={2} />
              ) : (
                <Copy className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />
              )
            }
          >
            {copied ? t.common.copiedTick : t.landing.download.copyPhone}
          </LuxuryButton>
        </div>
      </div>
    </section>
  );
}
