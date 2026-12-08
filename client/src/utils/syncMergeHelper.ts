import type { Firestore } from 'firebase/firestore';
import { deleteDoc, doc, setDoc, writeBatch } from 'firebase/firestore';
import type { Task, UserSetting } from '../types/models';

export type SyncStatus = 'synced' | 'syncing' | 'queued';

export interface OfflineMutation {
  id: string;
  kind: 'createTask' | 'updateTask' | 'deleteTask' | 'updateSettings';
  payload: Record<string, unknown>;
  createdAt: string;
}

const OFFLINE_QUEUE_KEY = 'pp_offline_sync_queue_v1';

const tsVal = (iso?: string | null): number => {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
};

/** Last-Write-Wins task list merge keyed by id using updatedAt timestamps. */
export function mergeTasksLww(localList: Task[], remoteList: Task[]): Task[] {
  const byId = new Map<string, Task>();
  for (const item of localList) byId.set(item.id, item);
  for (const remote of remoteList) {
    const existing = byId.get(remote.id);
    if (!existing || tsVal(remote.updatedAt) >= tsVal(existing.updatedAt)) {
      byId.set(remote.id, remote);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/** Last-Write-Wins setting merge respecting updatedAt when both devices edit. */
export function mergeSettingsLww(
  local: UserSetting,
  remote: Partial<UserSetting> & { updatedAt?: string }
): UserSetting {
  const remoteTs = tsVal(remote.updatedAt);
  const localTs = tsVal(local.updatedAt);
  if (localTs > 0 && remoteTs > 0 && localTs > remoteTs) {
    return local;
  }
  return { ...local, ...remote };
}

function readQueue(): OfflineMutation[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: OfflineMutation[]): void {
  try {
    if (items.length === 0) window.localStorage.removeItem(OFFLINE_QUEUE_KEY);
    else window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(-50)));
  } catch {
    // ignore storage errors
  }
}

export function getOfflineQueueCount(): number {
  if (typeof window === 'undefined') return 0;
  return readQueue().length;
}

export function enqueueOfflineMutation(
  kind: OfflineMutation['kind'],
  payload: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;
  const items = readQueue();
  items.push({
    id: crypto.randomUUID?.() ?? String(Date.now()),
    kind,
    payload,
    createdAt: new Date().toISOString(),
  });
  writeQueue(items);
}

export async function seedInitialTasksToFirestore(
  firestore: Firestore,
  uid: string,
  tasks: Task[]
): Promise<void> {
  const batch = writeBatch(firestore);
  for (const t of tasks) {
    batch.set(doc(firestore, 'users', uid, 'tasks', t.id), t);
    if (t.isImportantDay) {
      batch.set(doc(firestore, 'users', uid, 'importantDates', t.id), {
        taskId: t.id, title: t.title, dueDate: t.dueDate, dueTime: t.dueTime, isCompleted: t.isCompleted,
      });
    }
  }
  await batch.commit();
}

export async function syncImportantMirrorDoc(
  firestore: Firestore,
  uid: string,
  task: Task
): Promise<void> {
  const ref = doc(firestore, 'users', uid, 'importantDates', task.id);
  if (task.isImportantDay) {
    await setDoc(ref, {
      taskId: task.id, title: task.title, dueDate: task.dueDate, dueTime: task.dueTime, isCompleted: task.isCompleted,
    });
  } else {
    await deleteDoc(ref);
  }
}

export async function drainOfflineQueue(
  executor: (op: OfflineMutation) => Promise<void>
): Promise<number> {
  if (typeof window === 'undefined' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return getOfflineQueueCount();
  }
  const items = readQueue();
  if (items.length === 0) return 0;
  const remaining: OfflineMutation[] = [];
  for (let i = 0; i < items.length; i += 1) {
    try {
      await executor(items[i]);
    } catch {
      remaining.push(...items.slice(i));
      break;
    }
  }
  writeQueue(remaining);
  return remaining.length;
}
