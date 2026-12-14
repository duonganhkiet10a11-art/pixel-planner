import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { AgentReceipt, ChatMessage, ChatSession } from '../types/models';
import { clearGuestChatSnapshot, readGuestChatSnapshot, type GuestChatSnapshot } from '../utils/guestChatSnapshot';
import { deduplicateMessages } from '../utils/chatDedupe';
import { chatSyncGuard, mergeChatMessagesSafely } from './useRealtimeSync';

export const ACTIVE_SESSION_STORAGE_KEY = 'pp_active_session_v3_2';

export function getStoredSessionId(): string | null {
  try {
    return typeof window !== 'undefined'
      ? window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)
      : null;
  } catch {
    return null;
  }
}

function extractReceiptFromMessages(messages: ChatMessage[]): AgentReceipt | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const raw = messages[i]?.actionReceiptJson;
    if (!raw) continue;
    try {
      return JSON.parse(raw) as AgentReceipt;
    } catch {
      return null;
    }
  }
  return null;
}

interface UseChatSessionsParams {
  activeSessionId: string | null;
  scopeKey?: string;
  setActiveSessionId: (id: string | null) => void;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onRestoreReceipt: (receipt: AgentReceipt | null) => void;
}

export function useChatSessions({
  activeSessionId,
  scopeKey = 'default',
  setActiveSessionId,
  setMessages,
  onRestoreReceipt,
}: UseChatSessionsParams) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const restoreRef = useRef(onRestoreReceipt);
  restoreRef.current = onRestoreReceipt;

  const persistActiveId = useCallback(
    (id: string | null) => {
      setActiveSessionId(id);
      try {
        if (id) window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, id);
        else window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      } catch {
        // ignore private storage restriction
      }
    },
    [setActiveSessionId]
  );

  const selectSession = useCallback(
    async (id: string) => {
      persistActiveId(id);
      const res = await apiFetch(`/api/chat/sessions/${encodeURIComponent(id)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { messages: ChatMessage[] };
      const cleanMessages = deduplicateMessages(data.messages);
      setMessages(cleanMessages);
      restoreRef.current(extractReceiptFromMessages(cleanMessages));
    },
    [persistActiveId, setMessages]
  );

  const refreshSessions = useCallback(
    async (loadMessagesForResolved = false) => {
      setSessionsLoading(true);
      try {
        const res = await apiFetch('/api/chat/sessions');
        if (!res.ok) {
          if (loadMessagesForResolved && scopeKey === 'guest') {
            const snap = readGuestChatSnapshot();
            if (snap && snap.messages.length > 0) {
              const cleanSnap = deduplicateMessages(snap.messages);
              setMessages((prev) => (prev.length > 0 ? deduplicateMessages(prev) : cleanSnap));
              restoreRef.current(extractReceiptFromMessages(cleanSnap));
            }
          }
          return;
        }
        const data = (await res.json()) as {
          sessions: ChatSession[];
          activeSessionId: string | null;
        };
        setSessions(data.sessions);

        const stored = getStoredSessionId();
        const exists = stored && data.sessions.some((s) => s.id === stored);
        const resolvedId = exists ? stored : data.activeSessionId;
        if (resolvedId) {
          persistActiveId(resolvedId);
          if (loadMessagesForResolved && !chatSyncGuard.isLocked()) {
            const detailRes = await apiFetch(`/api/chat/sessions/${encodeURIComponent(resolvedId)}`);
            if (detailRes.ok && !chatSyncGuard.isLocked()) {
              const detail = (await detailRes.json()) as { messages: ChatMessage[] };
              if (detail.messages.length === 0 && scopeKey === 'guest') {
                const snap = readGuestChatSnapshot();
                if (snap && snap.messages.length > 0) {
                  const cleanSnap = deduplicateMessages(snap.messages);
                  setMessages((prev) => (prev.length > 0 ? deduplicateMessages(prev) : cleanSnap));
                  restoreRef.current(extractReceiptFromMessages(cleanSnap));
                  return;
                }
              }
              setMessages((prev) => mergeChatMessagesSafely(prev, detail.messages, resolvedId));
              restoreRef.current(extractReceiptFromMessages(detail.messages));
            }
          }
        }
      } finally {
        setSessionsLoading(false);
      }
    },
    [persistActiveId, scopeKey, setMessages]
  );

  useEffect(() => {
    void refreshSessions(true);
  }, [refreshSessions, scopeKey]);

  const createSession = useCallback(
    async (userId?: string | null) => {
      clearGuestChatSnapshot();
      const res = await apiFetch('/api/chat/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userId ?? undefined }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { session: ChatSession };
      setSessions((prev) => [data.session, ...prev]);
      persistActiveId(data.session.id);
      setMessages([]);
      restoreRef.current(null);
      return data.session;
    },
    [persistActiveId, setMessages]
  );

  const renameSession = useCallback(async (id: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const res = await apiFetch(`/api/chat/sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: clean }),
    });
    if (!res.ok) return;
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: clean } : s)));
  }, []);

  const deleteSession = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/api/chat/sessions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { nextActiveSessionId?: string | null };
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id && data.nextActiveSessionId) {
        await selectSession(data.nextActiveSessionId);
      }
      await refreshSessions(false);
    },
    [activeSessionId, refreshSessions, selectSession]
  );

  const importGuestChat = useCallback(
    async (snapshot: GuestChatSnapshot): Promise<{ session: ChatSession; pendingPrompt?: string } | null> => {
      if (!snapshot.messages || snapshot.messages.length === 0) return null;
      const firstUser = snapshot.messages.find((m) => String(m.role).toLowerCase() === 'user');
      const title = snapshot.title || firstUser?.content.trim().slice(0, 48) || undefined;
      const res = await apiFetch('/api/chat-sessions/import-guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          messages: snapshot.messages.map((m) => ({
            role: m.role,
            content: m.content,
            actionReceiptJson: m.actionReceiptJson ?? null,
            attachmentMetaJson: m.attachmentMetaJson ?? null,
            vibe: m.vibe,
            triggerType: m.triggerType,
            createdAt: m.createdAt,
          })),
        }),
      }).catch(() => null);
      if (!res?.ok) return null;
      const data = (await res.json()) as { session: ChatSession; messages: ChatMessage[] };
      clearGuestChatSnapshot();
      setSessions((prev) => [data.session, ...prev.filter((s) => s.id !== data.session.id)]);
      persistActiveId(data.session.id);
      const cleanImported = deduplicateMessages(data.messages);
      setMessages(cleanImported);
      restoreRef.current(extractReceiptFromMessages(cleanImported));
      return { session: data.session, pendingPrompt: snapshot.pendingPrompt };
    },
    [persistActiveId, setMessages]
  );

  return {
    sessions,
    sessionsLoading,
    refreshSessions,
    selectSession,
    createSession,
    renameSession,
    deleteSession,
    importGuestChat,
  };
}
