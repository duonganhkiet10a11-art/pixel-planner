import type { Firestore, UpdateData } from 'firebase/firestore';
import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import {
  encryptField,
  encryptSettingsForCloud,
  encryptTaskForCloud,
  getOrCreateSyncKey,
} from '../lib/e2eeSyncCrypto';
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

/** Last-Write-Wins task list merge keyed by id using updatedAt timestamps, honoring remote deletions. */
export function mergeTasksLww(localList: Task[], remoteList: Task[]): Task[] {
  const localById = new Map<string, Task>();
  for (const item of localList) localById.set(item.id, item);

  const merged: Task[] = remoteList.map((remote) => {
    const existing = localById.get(remote.id);
    if (existing && tsVal(existing.updatedAt) > tsVal(remote.updatedAt)) {
      return existing;
    }
    return remote;
  });

  return merged.sort((a, b) => {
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
  const key = await getOrCreateSyncKey(uid);
  const batch = writeBatch(firestore);
  for (const t of tasks) {
    const enc = await encryptTaskForCloud(t, key);
    batch.set(doc(firestore, 'users', uid, 'tasks', t.id), enc);
    if (t.isImportantDay) {
      batch.set(doc(firestore, 'users', uid, 'importantDates', t.id), {
        taskId: t.id, title: enc.title, dueDate: t.dueDate, dueTime: t.dueTime, isCompleted: t.isCompleted,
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
    const key = await getOrCreateSyncKey(uid);
    const encTitle = await encryptField(task.title, key);
    await setDoc(ref, {
      taskId: task.id, title: encTitle, dueDate: task.dueDate, dueTime: task.dueTime, isCompleted: task.isCompleted,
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

export interface NewCloudTaskInput {
  title: string;
  description?: string | null;
  category: Task['category'];
  priority: Task['priority'];
  dueDate: string;
  dueTime?: string | null;
  isImportantDay: boolean;
  repeatType: Task['repeatType'];
}

export function buildCloudTaskRecord(payload: NewCloudTaskInput, existingTasks: Task[]): Task {
  const now = new Date().toISOString();
  const maxOrder = existingTasks
    .filter((t) => t.dueDate === payload.dueDate)
    .reduce((max, t) => Math.max(max, t.orderIndex), -1);
  return {
    id: crypto.randomUUID(),
    title: payload.title,
    description: payload.description ?? null,
    category: payload.category,
    priority: payload.priority,
    dueDate: payload.dueDate,
    dueTime: payload.dueTime ?? null,
    reminderAt: null,
    isNotified: false,
    isCompleted: false,
    completedAt: null,
    isImportantDay: payload.isImportantDay,
    repeatType: payload.repeatType,
    orderIndex: maxOrder + 1,
    createdAt: now,
    updatedAt: now,
  };
}

export async function executeOfflineFirestoreOp(
  firestore: Firestore,
  uid: string,
  op: OfflineMutation
): Promise<void> {
  const key = await getOrCreateSyncKey(uid);
  if (op.kind === 'updateSettings') {
    const encPatch = await encryptSettingsForCloud(op.payload as Partial<UserSetting>, key);
    await setDoc(doc(firestore, 'users', uid, 'settings', 'main'), encPatch, { merge: true });
  } else if (op.kind === 'createTask') {
    const task = op.payload as unknown as Task;
    const enc = await encryptTaskForCloud(task, key);
    await setDoc(doc(firestore, 'users', uid, 'tasks', task.id), enc);
    await syncImportantMirrorDoc(firestore, uid, task);
  } else if (op.kind === 'updateTask') {
    const id = String(op.payload.id ?? '');
    const patch = (op.payload.patch as Partial<Task>) ?? {};
    const nextPatch: Partial<Task> = { ...patch };
    if (typeof nextPatch.title === 'string') nextPatch.title = await encryptField(nextPatch.title, key);
    if (typeof nextPatch.description === 'string') nextPatch.description = await encryptField(nextPatch.description, key);
    if (id) await updateDoc(doc(firestore, 'users', uid, 'tasks', id), nextPatch as UpdateData<Task>);
  } else if (op.kind === 'deleteTask') {
    const id = String(op.payload.id ?? '');
    if (id) {
      await deleteDoc(doc(firestore, 'users', uid, 'tasks', id));
      await deleteDoc(doc(firestore, 'users', uid, 'importantDates', id));
    }
  }
}
