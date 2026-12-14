import { apiFetch } from '../lib/api';
import {
  clearOfflineTaskQueue,
  enqueueOfflineTaskOp,
  readOfflineTaskQueue,
  type OfflineTaskOp,
} from './offlineTaskStore';

export const OFFLINE_OUTBOX_KEY = 'pp_offline_outbox_v1';
export const OUTBOX_CHANGE_EVENT = 'pp:outbox-change';
export const OUTBOX_SYNCED_EVENT = 'pp:outbox-synced';

export interface OutboxTicketPayload {
  category: 'feedback' | 'bug' | 'feature';
  senderEmail?: string;
  message: string;
  pageContext: string;
  deviceInfo: string;
  language: 'vi' | 'en' | 'ja';
  attachments: Array<{ name: string; mimeType: 'image/png' | 'image/jpeg' | 'image/webp'; dataUrl: string }>;
  turnstileToken?: string | null;
  turnstileBypassReason?: 'network_unreachable' | null;
}

export type OfflineOutboxItem =
  | { id: string; kind: 'task_op'; op: OfflineTaskOp; createdAt: string }
  | { id: string; kind: 'support_ticket'; payload: OutboxTicketPayload; createdAt: string }
  | {
      id: string;
      kind: 'chat_note';
      localId: string;
      sessionId?: string | null;
      message: string;
      assistantContent?: string;
      actionReceiptJson?: string | null;
      attachmentMetaJson?: string | null;
      vibe?: string;
      createdAt: string;
    };

const syncedIdsInMemory = new Set<string>();
let flushingOutbox = false;

function dispatchOutboxEvent(name: string, detail?: unknown): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }
}

export function readOfflineOutbox(): OfflineOutboxItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_OUTBOX_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as OfflineOutboxItem[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineOutbox(items: OfflineOutboxItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) window.localStorage.removeItem(OFFLINE_OUTBOX_KEY);
    else window.localStorage.setItem(OFFLINE_OUTBOX_KEY, JSON.stringify(items.slice(-80)));
  } catch {
    /* ignore storage quota limits */
  }
  dispatchOutboxEvent(OUTBOX_CHANGE_EVENT, { count: items.length });
}

export function enqueueOutboxItem(item: OfflineOutboxItem): void {
  const next = [...readOfflineOutbox(), item];
  writeOfflineOutbox(next);
  if (item.kind === 'task_op') {
    enqueueOfflineTaskOp(item.op);
  }
}

export function getOutboxSyncState(localId: string): 'pending' | 'synced' | null {
  if (!localId) return null;
  if (syncedIdsInMemory.has(localId)) return 'synced';
  const items = readOfflineOutbox();
  if (items.some((it) => it.id === localId || (it.kind === 'chat_note' && it.localId === localId))) {
    return 'pending';
  }
  return null;
}

async function sendTaskOp(op: OfflineTaskOp): Promise<boolean> {
  if (op.type === 'create') {
    const res = await apiFetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(op.payload),
    });
    return res.ok;
  }
  if (op.id.startsWith('local-')) return true;
  if (op.type === 'update') {
    const res = await apiFetch(`/api/tasks/${op.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(op.patch),
    });
    return res.ok;
  }
  if (op.type === 'toggle') {
    const res = await apiFetch(`/api/tasks/${op.id}/toggle`, { method: 'PATCH' });
    return res.ok;
  }
  if (op.type === 'delete') {
    const res = await apiFetch(`/api/tasks/${op.id}`, { method: 'DELETE' });
    return res.ok;
  }
  return true;
}

export async function flushOfflineOutbox(): Promise<{ flushedCount: number; remainingCount: number }> {
  if (typeof window === 'undefined' || !navigator.onLine || flushingOutbox) {
    return { flushedCount: 0, remainingCount: readOfflineOutbox().length };
  }
  const items = readOfflineOutbox();
  const legacyTasks = readOfflineTaskQueue();
  if (items.length === 0 && legacyTasks.length === 0) {
    return { flushedCount: 0, remainingCount: 0 };
  }

  flushingOutbox = true;
  const remaining: OfflineOutboxItem[] = [];
  let flushedCount = 0;

  try {
    // Track which legacy task ops were handled via unified outbox so we avoid duplicates
    let drainedTaskOpCount = 0;

    for (const item of items) {
      try {
        if (item.kind === 'task_op') {
          const ok = await sendTaskOp(item.op);
          if (ok) {
            flushedCount += 1;
            drainedTaskOpCount += 1;
            syncedIdsInMemory.add(item.id);
          } else {
            remaining.push(item);
          }
        } else if (item.kind === 'support_ticket') {
          const res = await apiFetch('/api/support/ticket', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...item.payload,
              turnstileBypassReason: item.payload.turnstileToken ? undefined : 'network_unreachable',
            }),
          });
          if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 403 && res.status !== 429)) {
            flushedCount += 1;
            syncedIdsInMemory.add(item.id);
          } else {
            remaining.push(item);
          }
        } else if (item.kind === 'chat_note') {
          if (item.assistantContent) {
            const targetSid = item.sessionId || 'default';
            const syncRes = await apiFetch(`/api/chat/sessions/${encodeURIComponent(targetSid)}/messages/local`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                userContent: item.message,
                assistantContent: item.assistantContent,
                actionReceiptJson: item.actionReceiptJson ?? null,
                attachmentMetaJson: item.attachmentMetaJson ?? null,
                vibe: item.vibe,
              }),
            });
            if (syncRes.ok) {
              flushedCount += 1;
              syncedIdsInMemory.add(item.id);
              syncedIdsInMemory.add(item.localId);
            } else {
              remaining.push(item);
            }
          } else {
            const ping = await apiFetch('/api/health', { method: 'GET', cache: 'no-store' });
            if (ping.ok) {
              flushedCount += 1;
              syncedIdsInMemory.add(item.id);
              syncedIdsInMemory.add(item.localId);
            } else {
              remaining.push(item);
            }
          }
        }
      } catch {
        remaining.push(item);
      }
    }

    // Drain any legacy task queue ops only if no unified task_op remained un-synced
    if (remaining.every((r) => r.kind !== 'task_op') && legacyTasks.length > drainedTaskOpCount) {
      for (const op of legacyTasks.slice(drainedTaskOpCount)) {
        try {
          await sendTaskOp(op);
        } catch {
          /* ignore */
        }
      }
      clearOfflineTaskQueue();
    } else if (remaining.length === 0) {
      clearOfflineTaskQueue();
    }

    writeOfflineOutbox(remaining);
    if (flushedCount > 0) {
      dispatchOutboxEvent(OUTBOX_SYNCED_EVENT, { flushedCount, remainingCount: remaining.length });
    }
    return { flushedCount, remainingCount: remaining.length };
  } finally {
    flushingOutbox = false;
  }
}
