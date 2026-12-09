import { auth } from '../config/firebase';

const rawApiUrl = import.meta.env.VITE_API_URL?.trim() || '';
const DEVICE_SID_KEY = 'pp_device_sid_v1';

export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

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
