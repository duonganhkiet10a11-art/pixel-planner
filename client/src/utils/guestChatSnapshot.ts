import type { ChatMessage } from '../types/models';

export const GUEST_CHAT_SNAPSHOT_KEY = 'pp_guest_chat_snapshot_v1';
export const GUEST_FREE_TURN_LIMIT = 3;

export interface GuestChatSnapshot {
  messages: ChatMessage[];
  pendingPrompt?: string;
  limitReached: boolean;
  title?: string;
  updatedAt: string;
}

export function countGuestUserTurns(messages: ChatMessage[]): number {
  return messages.filter((m) => String(m.role || '').toLowerCase() === 'user').length;
}

export function isGuestAuthBlockedResponse(status: number, code?: string | null, errText?: string | null): boolean {
  if (code === 'GUEST_LIMIT_REACHED') return true;
  if (status === 401 || status === 429) return true;
  if (status === 403 && !/do not own this chat session/i.test(errText || '')) return true;
  return false;
}

export function readGuestChatSnapshot(): GuestChatSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GUEST_CHAT_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestChatSnapshot>;
    if (!Array.isArray(parsed.messages)) return null;
    return {
      messages: parsed.messages,
      pendingPrompt: typeof parsed.pendingPrompt === 'string' ? parsed.pendingPrompt : undefined,
      limitReached: Boolean(parsed.limitReached),
      title: typeof parsed.title === 'string' ? parsed.title : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeGuestChatSnapshot(snapshot: GuestChatSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_CHAT_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

export function clearGuestChatSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_CHAT_SNAPSHOT_KEY);
  } catch {
    // ignore storage errors
  }
}
