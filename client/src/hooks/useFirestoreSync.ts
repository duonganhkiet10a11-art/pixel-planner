import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Task, UserSetting } from '../types/models';
import { computeNextDueDate, getVietnamToday } from '../utils/dateTime';

export interface CreateCloudTaskInput {
  title: string;
  description?: string | null;
  category: Task['category'];
  priority: Task['priority'];
  dueDate: string;
  dueTime?: string | null;
  isImportantDay: boolean;
  repeatType: Task['repeatType'];
}

export function useFirestoreSync(
  uid: string | null,
  fallbackTasks: Task[],
  fallbackSettings: UserSetting
) {
  const [cloudTasks, setCloudTasks] = useState<Task[]>([]);
  const [cloudSettings, setCloudSettings] = useState<UserSetting | null>(null);
  const [tasksLoaded, setTasksLoaded] = useState(false);

  const fallbackTasksRef = useRef(fallbackTasks);
  fallbackTasksRef.current = fallbackTasks;
  const fallbackSettingsRef = useRef(fallbackSettings);
  fallbackSettingsRef.current = fallbackSettings;
  const seededUidRef = useRef<string | null>(null);

  const enabled = Boolean(uid && db);

  useEffect(() => {
    if (!uid || !db) {
      setCloudTasks([]);
      setCloudSettings(null);
      setTasksLoaded(false);
      seededUidRef.current = null;
      return;
    }

    const firestore = db;
    const tasksCol = collection(firestore, 'users', uid, 'tasks');
    const unsubTasks = onSnapshot(
      tasksCol,
      (snap) => {
        if (
          !snap.metadata.fromCache &&
          snap.empty &&
          seededUidRef.current !== uid &&
          fallbackTasksRef.current.length > 0
        ) {
          seededUidRef.current = uid;
          const batch = writeBatch(firestore);
          for (const t of fallbackTasksRef.current) {
            batch.set(doc(firestore, 'users', uid, 'tasks', t.id), t);
            if (t.isImportantDay) {
              batch.set(doc(firestore, 'users', uid, 'importantDates', t.id), {
                taskId: t.id,
                title: t.title,
                dueDate: t.dueDate,
                dueTime: t.dueTime,
                isCompleted: t.isCompleted,
              });
            }
          }
          void batch.commit();
        }

        const list = snap.docs
          .map((d) => ({ ...(d.data() as Task), id: d.id }))
          .sort((a, b) => {
            if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
            return a.createdAt.localeCompare(b.createdAt);
          });

        setCloudTasks(list);
        setTasksLoaded(true);
      },
      (err) => {
        console.warn('[Firestore tasks snapshot error]', err);
      }
    );

    const settingsDocRef = doc(firestore, 'users', uid, 'settings', 'main');
    const unsubSettings = onSnapshot(
      settingsDocRef,
      (snap) => {
        if (!snap.metadata.fromCache && !snap.exists()) {
          const initialCloud = {
            ...fallbackSettingsRef.current,
            onboardingCompleted: false,
          };
          void setDoc(settingsDocRef, initialCloud, {
            merge: true,
          });
          setCloudSettings(initialCloud);
          return;
        }
        if (snap.exists()) {
          setCloudSettings({
            ...fallbackSettingsRef.current,
            ...(snap.data() as Partial<UserSetting>),
          });
        }
      },
      (err) => {
        console.warn('[Firestore settings snapshot error]', err);
      }
    );

    return () => {
      unsubTasks();
      unsubSettings();
    };
  }, [uid]);

  const cloudImportantTasks = useMemo(() => {
    const today = getVietnamToday();
    return cloudTasks
      .filter((t) => t.isImportantDay && !t.isCompleted && t.dueDate >= today)
      .sort((a, b) => {
        if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
      });
  }, [cloudTasks]);

  const syncImportantMirror = useCallback(
    async (task: Task) => {
      if (!uid || !db) return;
      const ref = doc(db, 'users', uid, 'importantDates', task.id);
      if (task.isImportantDay) {
        await setDoc(ref, {
          taskId: task.id,
          title: task.title,
          dueDate: task.dueDate,
          dueTime: task.dueTime,
          isCompleted: task.isCompleted,
        });
      } else {
        await deleteDoc(ref);
      }
    },
    [uid]
  );

  const createCloudTask = useCallback(
    async (payload: CreateCloudTaskInput) => {
      if (!uid || !db) return;
      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      const sameDay = cloudTasks.filter((t) => t.dueDate === payload.dueDate);
      const maxOrder = sameDay.reduce(
        (max, t) => Math.max(max, t.orderIndex),
        -1
      );
      const nextTask: Task = {
        id,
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
      await setDoc(doc(db, 'users', uid, 'tasks', id), nextTask);
      await syncImportantMirror(nextTask);
    },
    [cloudTasks, syncImportantMirror, uid]
  );

  const updateCloudTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      if (!uid || !db) return;
      const now = new Date().toISOString();
      await updateDoc(doc(db, 'users', uid, 'tasks', id), {
        ...patch,
        updatedAt: now,
      });
      const existing = cloudTasks.find((t) => t.id === id);
      if (existing) {
        await syncImportantMirror({ ...existing, ...patch, updatedAt: now });
      }
    },
    [cloudTasks, syncImportantMirror, uid]
  );

  const toggleCloudTask = useCallback(
    async (task: Task): Promise<{ isCompleted: boolean; remainingCount: number }> => {
      if (!uid || !db) {
        return { isCompleted: task.isCompleted, remainingCount: 0 };
      }
      const nextCompleted = !task.isCompleted;
      const now = new Date().toISOString();
      await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
        isCompleted: nextCompleted,
        completedAt: nextCompleted ? now : null,
        updatedAt: now,
      });
      await syncImportantMirror({ ...task, isCompleted: nextCompleted });

      if (nextCompleted && task.repeatType !== 'NONE') {
        const nextDueDate = computeNextDueDate(task.dueDate, task.repeatType);
        const dup = nextDueDate && cloudTasks.some(
          (t) => t.title === task.title && t.dueDate === nextDueDate && t.repeatType === task.repeatType && !t.isCompleted
        );
        if (nextDueDate && !dup) {
          await createCloudTask({ ...task, dueDate: nextDueDate });
        }
      }

      const remainingCount = cloudTasks.filter(
        (t) =>
          t.dueDate === task.dueDate &&
          t.id !== task.id &&
          !t.isCompleted
      ).length;
      return {
        isCompleted: nextCompleted,
        remainingCount: nextCompleted ? remainingCount : remainingCount + 1,
      };
    },
    [cloudTasks, createCloudTask, syncImportantMirror, uid]
  );

  const deleteCloudTask = useCallback(
    async (id: string) => {
      if (!uid || !db) return;
      await deleteDoc(doc(db, 'users', uid, 'tasks', id));
      await deleteDoc(doc(db, 'users', uid, 'importantDates', id));
    },
    [uid]
  );

  const reorderCloudTasks = useCallback(
    async (nextOrdered: Task[]) => {
      if (!uid || !db) return;
      const firestore = db;
      setCloudTasks(nextOrdered);
      const batch = writeBatch(firestore);
      const now = new Date().toISOString();
      nextOrdered.forEach((t, idx) => {
        batch.update(doc(firestore, 'users', uid, 'tasks', t.id), {
          orderIndex: idx,
          updatedAt: now,
        });
      });
      await batch.commit();
    },
    [uid]
  );

  const updateCloudSettings = useCallback(
    async (patch: Partial<UserSetting>) => {
      if (!uid || !db) return;
      await setDoc(doc(db, 'users', uid, 'settings', 'main'), patch, {
        merge: true,
      });
    },
    [uid]
  );

  return {
    cloudEnabled: enabled,
    tasksLoaded,
    settingsLoaded: cloudSettings !== null,
    cloudTasks,
    cloudImportantTasks,
    cloudSettings,
    setCloudTasks,
    createCloudTask,
    updateCloudTask,
    toggleCloudTask,
    deleteCloudTask,
    reorderCloudTasks,
    updateCloudSettings,
  };
}
