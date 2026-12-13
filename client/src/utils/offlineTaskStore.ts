import type { Task } from '../types/models';

const TASKS_CACHE_KEY = 'pp_offline_tasks_v1';
const QUEUE_KEY = 'pp_offline_task_queue_v1';

export type OfflineTaskOp =
  | { type: 'create'; tempId: string; payload: Partial<Task> & { title: string; dueDate: string } }
  | { type: 'update'; id: string; patch: Partial<Task> }
  | { type: 'toggle'; id: string }
  | { type: 'delete'; id: string };

export function readOfflineTasksCache(): Task[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TASKS_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as Task[]) : [];
  } catch {
    return [];
  }
}

export function writeOfflineTasksCache(tasks: Task[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TASKS_CACHE_KEY, JSON.stringify(tasks.slice(0, 250)));
  } catch {
    /* ignore quota errors */
  }
}

export function readOfflineTaskQueue(): OfflineTaskOp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as OfflineTaskOp[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineTaskOp(op: OfflineTaskOp): void {
  if (typeof window === 'undefined') return;
  const current = readOfflineTaskQueue();
  current.push(op);
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(current.slice(-100)));
  } catch {
    /* ignore */
  }
}

export function clearOfflineTaskQueue(): void {
  if (typeof window !== 'undefined') window.localStorage.removeItem(QUEUE_KEY);
}

export function clearOfflineTasksCache(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(TASKS_CACHE_KEY);
    window.localStorage.removeItem(QUEUE_KEY);
  }
}
