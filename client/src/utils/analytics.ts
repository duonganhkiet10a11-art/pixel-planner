import posthog from 'posthog-js';

// pinned: analytics event names (object_verb snake_case) — renaming breaks dashboards/funnels
export const ANALYTICS_EVENTS = {
  WORKSPACE_OPENED: 'workspace_opened',
  COMPANION_CONFIGURED: 'companion_configured',
  CHAT_MESSAGE_SENT: 'chat_message_sent',
  URL_OR_DOC_RESEARCHED: 'url_or_doc_researched',
  PLAN_TASKS_BATCH_ADDED: 'plan_tasks_batch_added',
  FOCUS_SESSION_COMPLETED: 'focus_session_completed',
  DAILY_RITUAL_COMPLETED: 'daily_ritual_completed',
  CALENDAR_EXPORTED: 'calendar_exported',
  GUIDE_DOCX_DOWNLOADED: 'guide_docx_downloaded',
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

let initialized = false;
let enabled = false;
let locked = false;

export function setAnalyticsLocked(isLocked: boolean): void {
  locked = isLocked;
  if (!initialized) return;
  try {
    if (isLocked) posthog.opt_out_capturing();
    else if (enabled) posthog.opt_in_capturing();
  } catch {
    // silent no-op
  }
}

export function initAnalytics(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  const key = (
    import.meta.env.VITE_PUBLIC_POSTHOG_KEY ||
    import.meta.env.VITE_POSTHOG_KEY ||
    ''
  ).trim();
  if (!key) return;

  const host = (
    import.meta.env.VITE_PUBLIC_POSTHOG_HOST ||
    import.meta.env.VITE_POSTHOG_HOST ||
    'https://us.i.posthog.com'
  ).trim();

  posthog.init(key, {
    api_host: host,
    person_profiles: 'identified_only',
    capture_pageview: 'history_change',
    capture_pageleave: true,
    autocapture: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask]',
    },
  });
  enabled = true;
}

export function trackEvent(
  event: AnalyticsEventName,
  properties?: Record<string, unknown>
): void {
  if (!enabled || locked) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // silent no-op when analytics unavailable
  }
}

export function identifyAnalyticsUser(
  uid: string,
  props?: { email?: string | null; displayName?: string | null }
): void {
  if (!enabled || !uid) return;
  try {
    posthog.identify(uid, {
      ...(props?.email ? { email: props.email } : {}),
      ...(props?.displayName ? { name: props.displayName } : {}),
    });
  } catch {
    // ignore
  }
}

export function resetAnalyticsUser(): void {
  if (!enabled) return;
  try {
    posthog.reset();
  } catch {
    // ignore
  }
}

export function captureAppError(
  error: unknown,
  context?: Record<string, unknown>
): void {
  if (!enabled) return;
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    posthog.captureException(err, context);
  } catch {
    // ignore
  }
}
