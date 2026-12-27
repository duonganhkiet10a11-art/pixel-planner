import { useEffect, useRef, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioExtensionCopy } from '../../i18n/studioExtensionCopy';

const CLOUDFLARE_TEST_SITEKEY = '1x00000000000000000000AA';
const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-js';
const TURNSTILE_FALLBACK_MS = 8000;

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      remove?: (widgetId: string) => void;
      reset?: (widgetId: string) => void;
    };
  }
}

function resolveTurnstileSiteKey(): string {
  const configured = String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (configured && !isLocalHost) return configured;
  return CLOUDFLARE_TEST_SITEKEY;
}

function readActiveTurnstileTheme(): 'dark' | 'light' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.dataset.theme === 'OBSIDIAN_DARK' ? 'dark' : 'light';
}

function ensureTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      const checkTimer = window.setInterval(() => {
        if (window.turnstile) {
          window.clearInterval(checkTimer);
          resolve();
        }
      }, 80);
      window.setTimeout(() => {
        window.clearInterval(checkTimer);
        if (window.turnstile) resolve();
        else reject(new Error('TURNSTILE_LOAD_TIMEOUT'));
      }, 6000);
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.dataset.loaded = '1';
      resolve();
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('TURNSTILE_LOAD_FAILED'));
    };
    document.head.appendChild(script);
  });
}

export function TurnstileWidget({
  onTokenChange,
  onBypassAvailable,
  resetSignal = 0,
}: {
  onTokenChange: (token: string | null) => void;
  onBypassAvailable?: (reason: 'network_unreachable' | null) => void;
  resetSignal?: number;
}) {
  const { lang } = useTranslation();
  const offCopy = getStudioExtensionCopy(lang).offline;
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenGrantedRef = useRef(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(readActiveTurnstileTheme);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const onTokenRef = useRef(onTokenChange);
  const onBypassRef = useRef(onBypassAvailable);
  onTokenRef.current = onTokenChange;
  onBypassRef.current = onBypassAvailable;

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const obs = new MutationObserver(() => setTheme(readActiveTurnstileTheme()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    tokenGrantedRef.current = false;
    onTokenRef.current(null);
    onBypassRef.current?.(null);
    setFallbackActive(false);

    const activateBypass = () => {
      if (cancelled || tokenGrantedRef.current) return;
      setFallbackActive(true);
      onBypassRef.current?.('network_unreachable');
    };

    const fallbackTimer = window.setTimeout(activateBypass, TURNSTILE_FALLBACK_MS);

    void ensureTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current && window.turnstile.remove) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // noop
          }
          widgetIdRef.current = null;
        }
        containerRef.current.innerHTML = '';
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: resolveTurnstileSiteKey(),
          theme,
          'refresh-expired': 'auto',
          language: lang === 'ja' ? 'ja' : lang === 'en' ? 'en' : 'vi',
          callback: (token: string) => {
            if (cancelled) return;
            tokenGrantedRef.current = true;
            window.clearTimeout(fallbackTimer);
            setFallbackActive(false);
            onBypassRef.current?.(null);
            onTokenRef.current(token);
          },
          'expired-callback': () => {
            if (!cancelled) {
              tokenGrantedRef.current = false;
              onTokenRef.current(null);
            }
          },
          'error-callback': () => {
            if (!cancelled) {
              onTokenRef.current(null);
              activateBypass();
            }
          },
          'timeout-callback': () => {
            if (!cancelled) {
              onTokenRef.current(null);
              activateBypass();
            }
          },
        });
      })
      .catch(activateBypass);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      if (widgetIdRef.current && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // noop
        }
        widgetIdRef.current = null;
      }
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, [theme, lang, resetSignal, retryNonce]);

  return (
    <div
      data-testid="turnstile-widget-wrap"
      className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 py-2"
    >
      <div ref={containerRef} className={fallbackActive ? 'hidden' : 'min-h-[65px]'} />
      {fallbackActive && (
        <div
          data-testid="turnstile-bypass-notice"
          className="flex flex-wrap items-center justify-center gap-2 py-1 text-center text-[11px] text-[var(--text-muted)]"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#D96B38]" />
            <span>{offCopy.turnstileNotice}</span>
          </span>
          <button
            type="button"
            data-attr="turnstile-retry-btn"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D96B38]/40 bg-[#D96B38]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#D96B38] hover:bg-[#D96B38] hover:text-white"
          >
            <RefreshCw className="h-2.5 w-2.5" />
            <span>{offCopy.turnstileRetry}</span>
          </button>
        </div>
      )}
    </div>
  );
}
