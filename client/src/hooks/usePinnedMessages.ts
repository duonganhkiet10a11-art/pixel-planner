import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { ChatMessage, PinnedMessageItem } from '../types/models';

const PINNED_STORAGE_PREFIX = 'pp_pinned_msgs_v1_';

function readPinnedCache(scopeKey: string): PinnedMessageItem[] {
  if (typeof window === 'undefined' || !scopeKey || scopeKey === 'init') return [];
  try {
    const raw = window.localStorage.getItem(`${PINNED_STORAGE_PREFIX}${scopeKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as PinnedMessageItem[]) : [];
  } catch {
    return [];
  }
}

function writePinnedCache(scopeKey: string, items: PinnedMessageItem[]): void {
  if (typeof window === 'undefined' || !scopeKey || scopeKey === 'init') return;
  try {
    if (items.length === 0) window.localStorage.removeItem(`${PINNED_STORAGE_PREFIX}${scopeKey}`);
    else window.localStorage.setItem(`${PINNED_STORAGE_PREFIX}${scopeKey}`, JSON.stringify(items.slice(0, 100)));
  } catch {
    /* ignore storage quota limits */
  }
}

function isLocalTempMessageId(id: string): boolean {
  return (
    id.startsWith('optimistic-') ||
    id.startsWith('stream-') ||
    id.startsWith('streamed-') ||
    id.startsWith('local-ai-')
  );
}

/**
 * Manages pinned reminder chat messages synced with PostgreSQL/SQLite and localStorage fallback.
 */
export function usePinnedMessages(
  scopeKey: string,
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>
) {
  const [pinnedMessages, setPinnedMessages] = useState<PinnedMessageItem[]>(() => readPinnedCache(scopeKey));
  const [loadingPinned, setLoadingPinned] = useState(false);
  const fetchSeqRef = useRef(0);
  const scopeRef = useRef(scopeKey);
  scopeRef.current = scopeKey;

  const refreshPinned = useCallback(async () => {
    if (scopeRef.current === 'init') return;
    const seq = ++fetchSeqRef.current;
    const targetScope = scopeRef.current;
    setLoadingPinned(true);
    try {
      const res = await apiFetch('/api/chat/pinned', { cache: 'no-store' });
      if (!res.ok || seq !== fetchSeqRef.current || scopeRef.current !== targetScope) return;
      const data = (await res.json()) as { items?: PinnedMessageItem[] };
      const serverItems = Array.isArray(data.items) ? data.items : [];
      setPinnedMessages((prev) => {
        const localUnsynced = prev.filter(
          (p) => isLocalTempMessageId(p.id) && !serverItems.some((s) => s.id === p.id)
        );
        const merged = [...serverItems, ...localUnsynced];
        writePinnedCache(targetScope, merged);
        return merged;
      });
    } catch {
      // keep cached pinned items when offline
    } finally {
      if (seq === fetchSeqRef.current) setLoadingPinned(false);
    }
  }, []);

  useEffect(() => {
    if (scopeKey === 'init') return;
    setPinnedMessages(readPinnedCache(scopeKey));
    void refreshPinned();
  }, [refreshPinned, scopeKey]);

  const togglePinMessage = useCallback(
    async (msg: ChatMessage, sessionTitle?: string) => {
      const nextPinned = !Boolean(msg.isPinned);
      const nowIso = new Date().toISOString();

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, isPinned: nextPinned, pinnedAt: nextPinned ? nowIso : null } : m
        )
      );

      setPinnedMessages((prev) => {
        const nextList = nextPinned
          ? [
              {
                ...msg,
                isPinned: true,
                pinnedAt: nowIso,
                session: msg.sessionId
                  ? { id: msg.sessionId, title: sessionTitle || 'Cuộc trò chuyện' }
                  : null,
              },
              ...prev.filter((p) => p.id !== msg.id),
            ]
          : prev.filter((p) => p.id !== msg.id);
        writePinnedCache(scopeRef.current, nextList);
        return nextList;
      });

      if (isLocalTempMessageId(msg.id)) return;

      try {
        const res = await apiFetch(`/api/chat/messages/${encodeURIComponent(msg.id)}/pin`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pinned: nextPinned }),
        });
        if (res.ok) {
          const data = (await res.json()) as { message?: PinnedMessageItem };
          if (data.message) {
            const canonical = data.message;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === canonical.id
                  ? { ...m, isPinned: canonical.isPinned, pinnedAt: canonical.pinnedAt }
                  : m
              )
            );
            setPinnedMessages((prev) => {
              const nextList = canonical.isPinned
                ? [canonical, ...prev.filter((p) => p.id !== canonical.id)]
                : prev.filter((p) => p.id !== canonical.id);
              writePinnedCache(scopeRef.current, nextList);
              return nextList;
            });
          }
        }
      } catch {
        // optimistic + localStorage cache stays intact for offline use
      }
    },
    [setMessages]
  );

  const unpinMessage = useCallback(
    async (messageId: string) => {
      const existing = pinnedMessages.find((p) => p.id === messageId);
      if (existing) {
        await togglePinMessage({ ...existing, isPinned: true });
        return;
      }
      setPinnedMessages((prev) => {
        const nextList = prev.filter((p) => p.id !== messageId);
        writePinnedCache(scopeRef.current, nextList);
        return nextList;
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, isPinned: false, pinnedAt: null } : m))
      );
      if (!isLocalTempMessageId(messageId)) {
        await apiFetch(`/api/chat/messages/${encodeURIComponent(messageId)}/pin`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pinned: false }),
        }).catch(() => {});
      }
    },
    [pinnedMessages, setMessages, togglePinMessage]
  );

  return {
    pinnedMessages,
    loadingPinned,
    refreshPinned,
    togglePinMessage,
    unpinMessage,
  };
}
