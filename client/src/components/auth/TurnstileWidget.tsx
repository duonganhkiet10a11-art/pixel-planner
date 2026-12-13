import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

const CLOUDFLARE_TEST_SITEKEY = '1x00000000000000000000AA';
const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-js';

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
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('TURNSTILE_LOAD_FAILED'));
    document.head.appendChild(script);
  });
}

export function TurnstileWidget({
  onTokenChange,
  resetSignal = 0,
}: {
  onTokenChange: (token: string | null) => void;
  resetSignal?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(readActiveTurnstileTheme);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const obs = new MutationObserver(() => setTheme(readActiveTurnstileTheme()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    onTokenChange(null);
    setLoadFailed(false);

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
          language: 'vi',
          callback: (token: string) => {
            if (!cancelled) onTokenChange(token);
          },
          'expired-callback': () => {
            if (!cancelled) onTokenChange(null);
          },
          'error-callback': () => {
            if (!cancelled) onTokenChange(null);
          },
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // noop
        }
        widgetIdRef.current = null;
      }
    };
  }, [theme, resetSignal, onTokenChange]);

  return (
    <div
      data-testid="turnstile-widget-wrap"
      className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 py-2"
    >
      <div ref={containerRef} className="min-h-[65px]" />
      {loadFailed && (
        <div className="flex items-center gap-1.5 py-1 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
          <span>Không tải được Cloudflare Turnstile (kiểm tra kết nối mạng).</span>
        </div>
      )}
    </div>
  );
}
