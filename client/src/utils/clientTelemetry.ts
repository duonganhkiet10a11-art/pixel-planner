import { apiFetch } from '../lib/api';

const SENT_SIGNATURES = new Map<string, number>();
const DEDUP_WINDOW_MS = 5 * 60_000;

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

  const route = typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}`.slice(0, 200) : '/';
  void apiFetch('/api/system/client-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: cleanMsg,
      stackTrace: stack?.slice(0, 2000),
      route,
      level: 'ERROR',
    }),
  }).catch(() => {});

  const sentryDsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (sentryDsn) {
    try {
      const parsed = new URL(sentryDsn);
      const projectId = parsed.pathname.replace(/^\/+/, '');
      const publicKey = parsed.username;
      if (projectId && publicKey) {
        const endpoint = `${parsed.protocol}//${parsed.host}/api/${projectId}/store/?sentry_version=7&sentry_key=${publicKey}`;
        void fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: cleanMsg, level: 'error', platform: 'javascript', tags: { route } }),
        }).catch(() => {});
      }
    } catch {
      // ignore invalid DSN
    }
  }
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
