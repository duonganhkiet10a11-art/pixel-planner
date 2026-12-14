import { auth } from '../config/firebase';

const DEFAULT_RENDER_API_URL = 'https://pixel-planner-m6uw.onrender.com';
const DEVICE_SID_KEY = 'pp_device_sid_v1';

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || '';
  if (typeof window !== 'undefined') {
    const isDesktopProtocol =
      window.location?.protocol === 'file:' ||
      window.location?.protocol === 'app:' ||
      Boolean((window as unknown as { electronAPI?: unknown }).electronAPI) ||
      Boolean((window as unknown as { pixelDesktop?: { isDesktop?: boolean } }).pixelDesktop?.isDesktop);
    if (isDesktopProtocol) {
      // Packaged .exe MUST talk to remote Render backend unless user explicitly points elsewhere
      if (!configured || /localhost|127\.0\.0\.1/i.test(configured)) {
        return DEFAULT_RENDER_API_URL;
      }
      return configured;
    }
    const host = window.location?.hostname?.toLowerCase() || '';
    if (host === 'pixel-planner-153.web.app' || host === 'pixel-planner-153.firebaseapp.com') {
      return configured || DEFAULT_RENDER_API_URL;
    }
  }
  return configured || DEFAULT_RENDER_API_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

export function hasClientAuthSession(): boolean {
  return Boolean(auth?.currentUser);
}

export function isLocalBackendTarget(): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(API_BASE_URL || '');
}

export function canAccessProtectedApi(): boolean {
  return hasClientAuthSession() || isLocalBackendTarget();
}

export function getDeviceSessionId(): string {
  if (typeof window === 'undefined') return 'ssr-session';
  try {
    const existing = window.localStorage.getItem(DEVICE_SID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const next = `dev-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    window.localStorage.setItem(DEVICE_SID_KEY, next);
    return next;
  } catch {
    return 'mem-session-01';
  }
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (API_BASE_URL) {
    return `${API_BASE_URL}${normalized}`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${normalized}`;
  }
  return normalized;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has('X-Device-Session-Id')) {
    headers.set('X-Device-Session-Id', getDeviceSessionId());
  }
  if (auth?.currentUser && !headers.has('Authorization')) {
    const token = await auth.currentUser.getIdToken().catch(() => null);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return fetch(apiUrl(path), { ...init, headers });
}
