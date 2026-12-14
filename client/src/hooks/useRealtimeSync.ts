import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, canAccessProtectedApi } from '../lib/api';
import { getSocket } from '../lib/socket';
import { flushOfflineOutbox } from '../utils/offlineOutbox';
import { deduplicateMessages } from '../utils/chatDedupe';
import {
  readOfflineTasksCache,
  writeOfflineTasksCache,
} from '../utils/offlineTaskStore';
import type {
  ChatMessage,
  Task,
  TasksMutatedPayload,
  TasksSyncPayload,
  UserSetting,
} from '../types/models';

export interface UseRealtimeSyncOptions {
  dateFilter?: string;
  activeSessionId?: string | null;
  autoFetch?: boolean;
  onTasksSync?: (payload: TasksSyncPayload) => void | Promise<void>;
  onTasksMutated?: (payload: TasksMutatedPayload) => void | Promise<void>;
  onSettingsSync?: (settings: UserSetting) => void;
  onNewAiMessage?: (message: ChatMessage) => void;
  onAiMessagesCleared?: () => void;
  onResyncAll?: () => void | Promise<void>;
}

export interface RealtimeSyncState {
  isConnected: boolean;
  onlineCount: number;
  lastSyncedAt: string | null;
  tasks: Task[];
  importantTasks: Task[];
  settings: UserSetting | null;
  messages: ChatMessage[];
  highlightedTaskIds: string[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  setSettings: React.Dispatch<React.SetStateAction<UserSetting | null>>;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  syncNow: () => Promise<void>;
  highlightTasks: (ids: string[]) => void;
}

const STALE_SLEEP_MS = 10_000;
const TASK_FETCH_DEBOUNCE_MS = 150;

export const chatSyncGuard = {
  streaming: false,
  lockUntil: 0,
  beginStream() {
    this.streaming = true;
    this.lockUntil = Date.now() + 30_000;
  },
  endStream(cooldownMs = 3000) {
    this.streaming = false;
    this.lockUntil = Date.now() + cooldownMs;
  },
  isLocked() {
    return this.streaming || Date.now() < this.lockUntil;
  },
};

export function mergeChatMessagesSafely(prev: ChatMessage[], serverMsgs: ChatMessage[], activeSid: string | null | undefined): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const s of serverMsgs) {
    byId.set(s.id, s);
  }
  const merged = [...serverMsgs];
  const recentCutoff = Date.now() - 30_000;
  for (const m of prev) {
    if (byId.has(m.id)) continue;
    const belongsHere = !activeSid || !m.sessionId || m.sessionId === activeSid;
    if (!belongsHere) continue;
    const isLocalOrFresh =
      m.id.startsWith('local-ai-') ||
      m.id.startsWith('optimistic-') ||
      m.id.startsWith('stream-') ||
      m.id.startsWith('streamed-') ||
      new Date(m.createdAt).getTime() >= recentCutoff;
    const dupContent = serverMsgs.some((s) => s.role === m.role && s.content.trim() === m.content.trim());
    if (isLocalOrFresh && !dupContent) {
      merged.push(m);
    }
  }
  merged.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return deduplicateMessages(merged);
}

export function useRealtimeSync(
  options: UseRealtimeSyncOptions = {}
): RealtimeSyncState {
  const { dateFilter, activeSessionId, autoFetch = true } = options;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const activeSessionRef = useRef(activeSessionId);
  activeSessionRef.current = activeSessionId;

  const [isConnected, setIsConnected] = useState<boolean>(() =>
    getSocket().connected
  );
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Task[]>(() => readOfflineTasksCache());
  const [importantTasks, setImportantTasks] = useState<Task[]>([]);
  const [settings, setSettings] = useState<UserSetting | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [highlightedTaskIds, setHighlightedTaskIds] = useState<string[]>([]);
  const isSyncingRef = useRef(false);
  const hiddenAtRef = useRef<number | null>(null);
  const taskDebounceRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const highlightTasks = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setHighlightedTaskIds(ids);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => setHighlightedTaskIds([]), 2800);
  }, []);

  const fetchTasks = useCallback(async () => {
    if (!canAccessProtectedApi()) return;
    const query = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : '';
    const [tasksRes, importantRes] = await Promise.all([
      apiFetch(`/api/tasks${query}`),
      apiFetch('/api/tasks/upcoming-important'),
    ]);
    if (tasksRes.ok) {
      const list = (await tasksRes.json()) as Task[];
      setTasks(list);
      writeOfflineTasksCache(list);
    }
    if (importantRes.ok) {
      setImportantTasks((await importantRes.json()) as Task[]);
    }
  }, [dateFilter]);

  const scheduleFetchTasks = useCallback(() => {
    if (taskDebounceRef.current) {
      window.clearTimeout(taskDebounceRef.current);
    }
    taskDebounceRef.current = window.setTimeout(() => {
      taskDebounceRef.current = null;
      void fetchTasks();
    }, TASK_FETCH_DEBOUNCE_MS);
  }, [fetchTasks]);

  const syncNow = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      if (navigator.onLine) {
        await flushOfflineOutbox();
      }
      if (autoFetch && canAccessProtectedApi()) {
        const query = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : '';
        const sid = activeSessionRef.current;
        const msgQuery = sid ? `?sessionId=${encodeURIComponent(sid)}` : '';
        const [tasksRes, importantRes, settingsRes, messagesRes] =
          await Promise.all([
            apiFetch(`/api/tasks${query}`),
            apiFetch('/api/tasks/upcoming-important'),
            apiFetch('/api/settings'),
            apiFetch(`/api/ai/messages${msgQuery}`),
          ]);

        if (tasksRes.ok) {
          const list = (await tasksRes.json()) as Task[];
          setTasks(list);
          writeOfflineTasksCache(list);
        }
        if (importantRes.ok)
          setImportantTasks((await importantRes.json()) as Task[]);
        if (settingsRes.ok) setSettings((await settingsRes.json()) as UserSetting);
        if (messagesRes.ok && !chatSyncGuard.isLocked()) {
          const serverMsgs = (await messagesRes.json()) as ChatMessage[];
          if (activeSessionRef.current === sid) {
            setMessages((prev) => mergeChatMessagesSafely(prev, serverMsgs, sid));
          }
        } else if (messagesRes.status === 403 && typeof window !== 'undefined') {
          try {
            window.localStorage.removeItem('pp_active_session_v3_2');
          } catch {
            // ignore
          }
        }
      }

      await optionsRef.current.onResyncAll?.();
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      console.warn('[useRealtimeSync] Failed to resync data:', err);
    } finally {
      isSyncingRef.current = false;
    }
  }, [autoFetch, dateFilter]);

  useEffect(() => {
    void syncNow();
  }, [syncNow]);

  useEffect(() => {
    const socket = getSocket();
    if (autoFetch && canAccessProtectedApi() && !socket.connected) {
      socket.connect();
    } else if ((!autoFetch || !canAccessProtectedApi()) && socket.connected) {
      socket.disconnect();
    }

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    const handleReconnect = () => {
      setIsConnected(true);
      void syncNow();
    };

    const handleTasksSync = (payload: TasksSyncPayload) => {
      if (autoFetch) {
        scheduleFetchTasks();
      }
      void optionsRef.current.onTasksSync?.(payload);
      setLastSyncedAt(payload.timestamp);
    };

    const handleTasksMutated = (payload: TasksMutatedPayload) => {
      if (autoFetch) scheduleFetchTasks();
      const ids = payload.executedActions.flatMap((a) => a.affectedTaskIds ?? []);
      highlightTasks(ids);
      void optionsRef.current.onTasksMutated?.(payload);
      setLastSyncedAt(payload.timestamp);
    };

    const handleSettingsSync = (nextSettings: UserSetting) => {
      setSettings(nextSettings);
      optionsRef.current.onSettingsSync?.(nextSettings);
      setLastSyncedAt(new Date().toISOString());
    };

    const handleNewAiMessage = (message: ChatMessage) => {
      const currentSid = activeSessionRef.current;
      if (currentSid && message.sessionId && message.sessionId !== currentSid) {
        return;
      }
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) {
          return deduplicateMessages(prev.map((m) => (m.id === message.id ? message : m)));
        }
        if (message.role === 'user') {
          const optIdx = prev.findIndex(
            (m) => m.id.startsWith('optimistic-') && m.role === 'user' && m.content.trim() === message.content.trim()
          );
          if (optIdx !== -1) {
            return deduplicateMessages(prev.map((m, idx) => (idx === optIdx ? message : m)));
          }
        }
        if (message.role === 'assistant') {
          const streamIdx = prev.findIndex((m) => m.role === 'assistant' && m.id.startsWith('stream-'));
          if (streamIdx !== -1 && chatSyncGuard.isLocked()) {
            return deduplicateMessages(prev.map((m, idx) => (idx === streamIdx ? message : m)));
          }
        }
        return deduplicateMessages([...prev, message]);
      });
      optionsRef.current.onNewAiMessage?.(message);
      setLastSyncedAt(new Date().toISOString());
    };

    const handleMessagesCleared = () => {
      setMessages([]);
      optionsRef.current.onAiMessagesCleared?.();
      setLastSyncedAt(new Date().toISOString());
    };

    const handleOnlineCount = (payload: { count: number }) => {
      if (typeof payload?.count === 'number') {
        setOnlineCount(Math.max(1, payload.count));
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }

      const hiddenForMs =
        hiddenAtRef.current !== null ? Date.now() - hiddenAtRef.current : 0;
      hiddenAtRef.current = null;

      // Force-reset potential half-open TCP socket after >10s background sleep on iOS
      if (autoFetch && canAccessProtectedApi()) {
        if (hiddenForMs > STALE_SLEEP_MS) {
          socket.disconnect().connect();
        } else if (!socket.connected) {
          socket.connect();
        }
      }
      void syncNow();
    };

    const handleWakeEvent = () => {
      if (document.visibilityState === 'visible') {
        if (autoFetch && canAccessProtectedApi() && !socket.connected) socket.connect();
        void syncNow();
      }
    };

    const handleNetworkRecovered = () => {
      if (autoFetch && canAccessProtectedApi() && !socket.connected) socket.connect();
      void flushOfflineOutbox().then(() => syncNow());
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.io.on('reconnect', handleReconnect);
    socket.on('sync:online_count', handleOnlineCount);
    socket.on('sync:tasks', handleTasksSync);
    socket.on('tasks:mutated', handleTasksMutated);
    socket.on('sync:settings', handleSettingsSync);
    socket.on('ai:new_message', handleNewAiMessage);
    socket.on('ai:messages_cleared', handleMessagesCleared);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handleWakeEvent);
    window.addEventListener('online', handleNetworkRecovered);
    window.addEventListener('pp:network-recovered', handleNetworkRecovered);

    return () => {
      if (taskDebounceRef.current) window.clearTimeout(taskDebounceRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.io.off('reconnect', handleReconnect);
      socket.off('sync:online_count', handleOnlineCount);
      socket.off('sync:tasks', handleTasksSync);
      socket.off('tasks:mutated', handleTasksMutated);
      socket.off('sync:settings', handleSettingsSync);
      socket.off('ai:new_message', handleNewAiMessage);
      socket.off('ai:messages_cleared', handleMessagesCleared);

      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handleWakeEvent);
      window.removeEventListener('online', handleNetworkRecovered);
      window.removeEventListener('pp:network-recovered', handleNetworkRecovered);
    };
  }, [autoFetch, scheduleFetchTasks, syncNow]);

  return {
    isConnected,
    onlineCount,
    lastSyncedAt,
    tasks,
    importantTasks,
    settings,
    messages,
    highlightedTaskIds,
    setTasks,
    setSettings,
    setMessages,
    syncNow,
    highlightTasks,
  };
}
