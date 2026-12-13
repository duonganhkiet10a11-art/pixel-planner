import { apiFetch } from '../lib/api';
import { getActiveLanguage } from '../i18n/I18nContext';

const SENT_SIGNATURES = new Map<string, number>();
const DEDUP_WINDOW_MS = 5 * 60_000;

function getDeviceSummary(): string {
  if (typeof window === 'undefined') return 'Unknown';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ua = window.navigator.userAgent || '';
  const platform = /iPhone|iPad|iPod/i.test(ua)
    ? 'iPhone/iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : 'PC/Desktop';
  return `${platform} (${w}x${h})`;
}

export function resolveCurrentPageContext(): string {
  if (typeof window === 'undefined') return 'Unknown';
  const path = window.location.pathname + window.location.search;
  const attrEl = document.querySelector('[data-page-context]') as HTMLElement | null;
  if (attrEl?.dataset.pageContext) return attrEl.dataset.pageContext;
  if (path.includes('view=workspace')) return 'Workspace';
  return 'Portfolio / Landing';
}

function sendTelemetry(message: string, stack?: string): void {
  if (!message || !navigator.onLine) return;
  const cleanMsg = message.slice(0, 500);
  const sig = cleanMsg.slice(0, 120);
  const now = Date.now();
  const prev = SENT_SIGNATURES.get(sig);
  if (prev && now - prev < DEDUP_WINDOW_MS) return;
  SENT_SIGNATURES.set(sig, now);

  void apiFetch('/api/support/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: cleanMsg,
      stack: stack?.slice(0, 1100),
      pageContext: resolveCurrentPageContext(),
      deviceInfo: getDeviceSummary(),
      language: getActiveLanguage(),
    }),
  }).catch(() => {});
}

/** Registers global runtime error & unhandled promise listeners with 5-minute deduplication. */
export function installClientErrorTelemetry(): () => void {
  if (typeof window === 'undefined') return () => {};

  const onError = (ev: ErrorEvent) => {
    const msg = ev.message || (ev.error instanceof Error ? ev.error.message : 'Runtime Error');
    const stack = ev.error instanceof Error ? ev.error.stack : `${ev.filename}:${ev.lineno}:${ev.colno}`;
    sendTelemetry(msg, stack);
  };

  const onRejection = (ev: PromiseRejectionEvent) => {
    const reason = ev.reason;
    const msg = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : 'Unhandled Promise Rejection';
    if (/AbortError|CANCELLED|ResizeObserver/i.test(msg)) return;
    const stack = reason instanceof Error ? reason.stack : undefined;
    sendTelemetry(msg, stack);
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
