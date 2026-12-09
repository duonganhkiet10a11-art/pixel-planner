import { auth } from '../config/firebase';

const rawApiUrl = import.meta.env.VITE_API_URL?.trim() || '';

export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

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
  if (auth?.currentUser && !headers.has('Authorization')) {
    const token = await auth.currentUser.getIdToken().catch(() => null);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return fetch(apiUrl(path), { ...init, headers });
}
