import { getActiveTranslations } from '../i18n/I18nContext';

/** Standard error codes returned by backend and disk/network helpers. */
export type KnownErrorCode = keyof ReturnType<typeof getActiveTranslations>['common']['errors'];

const BACKEND_CODE_ALIASES: Record<string, KnownErrorCode> = {
  INVALID_EMAIL_DOMAIN: 'ERR_INVALID_EMAIL_MX',
  ERR_INVALID_EMAIL_MX: 'ERR_INVALID_EMAIL_MX',
  ERR_DISPOSABLE_EMAIL: 'ERR_DISPOSABLE_EMAIL',
  ERR_EMAIL_INVALID: 'ERR_EMAIL_INVALID',
  ACCOUNT_EXISTS: 'ERR_EMAIL_EXISTS',
  EMAIL_ALREADY_EXISTS: 'ERR_EMAIL_EXISTS',
  ERR_EMAIL_EXISTS: 'ERR_EMAIL_EXISTS',
  TURNSTILE_REQUIRED: 'ERR_TURNSTILE_REQUIRED',
  ERR_TURNSTILE_REQUIRED: 'ERR_TURNSTILE_REQUIRED',
  TURNSTILE_FAILED: 'ERR_TURNSTILE_FAILED',
  ERR_TURNSTILE_FAILED: 'ERR_TURNSTILE_FAILED',
  TURNSTILE_MISCONFIGURED: 'ERR_TURNSTILE_MISCONFIGURED',
  ERR_TURNSTILE_MISCONFIGURED: 'ERR_TURNSTILE_MISCONFIGURED',
  TURNSTILE_VERIFY_ERROR: 'ERR_TURNSTILE_VERIFY_ERROR',
  ERR_TURNSTILE_VERIFY_ERROR: 'ERR_TURNSTILE_VERIFY_ERROR',
  OTP_INVALID: 'ERR_OTP_INVALID',
  ERR_OTP_INVALID: 'ERR_OTP_INVALID',
  OTP_EXPIRED: 'ERR_OTP_EXPIRED',
  ERR_OTP_EXPIRED: 'ERR_OTP_EXPIRED',
  OTP_NOT_FOUND: 'ERR_OTP_NOT_FOUND',
  ERR_OTP_NOT_FOUND: 'ERR_OTP_NOT_FOUND',
  OTP_LOCKED: 'ERR_OTP_LOCKED',
  ERR_OTP_LOCKED: 'ERR_OTP_LOCKED',
  OTP_COOLDOWN: 'ERR_OTP_COOLDOWN',
  ERR_OTP_COOLDOWN: 'ERR_OTP_COOLDOWN',
  EMAIL_SERVICE_UNCONFIGURED: 'EMAIL_SERVICE_UNCONFIGURED',
  EMAIL_DELIVERY_FAILED: 'EMAIL_DELIVERY_FAILED',
  ERR_RATE_LIMITED: 'ERR_RATE_LIMITED',
  ERR_SSRF_BLOCKED: 'ERR_SSRF_BLOCKED',
  ERR_INVALID_URL: 'ERR_INVALID_URL',
  ERR_NETWORK_WAKEUP: 'ERR_NETWORK_WAKEUP',
  ERR_DISK_ABORTED: 'ERR_DISK_ABORTED',
  ERR_DISK_PROTECTED: 'ERR_DISK_PROTECTED',
  ERR_DISK_PERMISSION: 'ERR_DISK_PERMISSION',
  ERR_DISK_UNSUPPORTED: 'ERR_DISK_UNSUPPORTED',
  ERR_2FA_INVALID: 'ERR_2FA_INVALID',
  ERR_2FA_RATE_LIMITED: 'ERR_2FA_RATE_LIMITED',
  ERR_DELETE_CONFIRM: 'ERR_DELETE_CONFIRM',
  ERR_SESSION_FORBIDDEN: 'ERR_SESSION_FORBIDDEN',
  ERR_SERVER_BUSY: 'ERR_SERVER_BUSY',
  ERR_VALIDATION: 'ERR_VALIDATION',
};

export function translateErrorCode(code?: string | null, fallback?: string): string | null {
  if (!code) return fallback ?? null;
  const normalized = BACKEND_CODE_ALIASES[code.trim()];
  if (!normalized) return fallback ?? null;
  const dict = getActiveTranslations().common.errors;
  return dict[normalized] ?? fallback ?? dict.ERR_GENERIC;
}

function looksLikeJson(s: string): boolean {
  return /^\s*[\[{]/.test(s);
}

function fromUnknown(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return null;
    const mappedCode = translateErrorCode(text);
    if (mappedCode) return mappedCode;
    if (looksLikeJson(text)) {
      try {
        return fromUnknown(JSON.parse(text));
      } catch {
        return null;
      }
    }
    return /^validation error$/i.test(text) ? null : text;
  }
  if (Array.isArray(value)) {
    const lines = value.map((v) => fromUnknown(v)).filter((x): x is string => Boolean(x));
    return lines.length ? Array.from(new Set(lines)).join(' ') : null;
  }
  if (value && typeof value === 'object') {
    const o = value as { code?: unknown; error?: unknown; message?: unknown; details?: unknown };
    if (typeof o.code === 'string') {
      const mapped = translateErrorCode(o.code);
      if (mapped) return mapped;
    }
    if (Array.isArray(o.details) && o.details.length) {
      const first = o.details[0] as { message?: unknown; code?: unknown } | undefined;
      if (first && typeof first.code === 'string') {
        const mapped = translateErrorCode(first.code);
        if (mapped) return mapped;
      }
      if (first && typeof first.message === 'string' && 'field' in (first as object)) {
        return Array.from(new Set((o.details as Array<{ message: string }>).map((d) => d.message))).join(' ');
      }
      const fromDetails = fromUnknown(o.details);
      if (fromDetails) return fromDetails;
    }
    return fromUnknown(o.error) ?? fromUnknown(o.message);
  }
  return null;
}

export function toLocalizedError(value: unknown, fallback?: string): string {
  const dict = getActiveTranslations().common.errors;
  const defaultFallback = fallback ?? dict.ERR_GENERIC;
  if (value instanceof Error) return fromUnknown(value.message) ?? defaultFallback;
  return fromUnknown(value) ?? defaultFallback;
}

export const toVietnameseError = toLocalizedError;

/** Read an error body from a failed Response safely using localized error codes. */
export async function readApiError(res: Response, fallback?: string): Promise<string> {
  const dict = getActiveTranslations().common.errors;
  let body: unknown = null;
  try {
    body = await res.clone().json();
  } catch {
    /* non-JSON body */
  }
  const statusFallback =
    fallback ??
    (res.status === 429
      ? dict.ERR_RATE_LIMITED
      : res.status >= 500
        ? dict.ERR_SERVER_BUSY
        : dict.ERR_VALIDATION);
  return toLocalizedError(body, statusFallback);
}
