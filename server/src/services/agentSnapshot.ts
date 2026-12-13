import type { Task } from '@prisma/client';
import { prisma } from '../lib/prisma';

/** Persist a full pre-mutation Task snapshot so POST /api/ai/undo can restore cleanly. */
export async function capturePreviousSnapshot(actionLabel: string, ownerUid = 'local-guest'): Promise<string> {
  const tasks = await prisma.task.findMany({ where: { ownerUid }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
  const snap = await prisma.agentSnapshot.create({
    data: { ownerUid, actionLabel, tasksJson: JSON.stringify(tasks) },
  });
  return snap.id;
}

/** Restore the most recent un-restored AgentSnapshot inside an atomic Prisma transaction. */
export async function restoreLatestSnapshot(ownerUid = 'local-guest'): Promise<{
  restored: boolean;
  snapshotId?: string;
  actionLabel?: string;
  restoredCount: number;
  tasks: Task[];
}> {
  const latest = await prisma.agentSnapshot.findFirst({
    where: { ownerUid, restored: false },
    orderBy: { createdAt: 'desc' },
  });
  if (!latest) {
    const tasks = await prisma.task.findMany({ where: { ownerUid }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
    return { restored: false, restoredCount: 0, tasks };
  }

  const parsed = JSON.parse(latest.tasksJson) as Array<Record<string, unknown>>;
  const restoredTasks = await prisma.$transaction(async (tx) => {
    await tx.task.deleteMany({ where: { ownerUid } });
    for (const item of parsed) {
      await tx.task.create({
        data: {
          id: String(item.id),
          ownerUid,
          title: String(item.title),
          description: (item.description as string | null) ?? null,
          category: String(item.category ?? 'WORK'),
          priority: String(item.priority ?? 'MEDIUM'),
          dueDate: String(item.dueDate),
          dueTime: (item.dueTime as string | null) ?? null,
          reminderAt: item.reminderAt ? new Date(String(item.reminderAt)) : null,
          isNotified: Boolean(item.isNotified),
          isCompleted: Boolean(item.isCompleted),
          completedAt: item.completedAt ? new Date(String(item.completedAt)) : null,
          isImportantDay: Boolean(item.isImportantDay),
          repeatType: String(item.repeatType ?? 'NONE'),
          orderIndex: Number(item.orderIndex ?? 0),
          createdAt: item.createdAt ? new Date(String(item.createdAt)) : new Date(),
        },
      });
    }
    await tx.agentSnapshot.update({ where: { id: latest.id }, data: { restored: true } });
    return tx.task.findMany({ where: { ownerUid }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
  });

  return {
    restored: true,
    snapshotId: latest.id,
    actionLabel: latest.actionLabel,
    restoredCount: restoredTasks.length,
    tasks: restoredTasks,
  };
}
