import { Router, Request, Response, NextFunction } from 'express';
import {
  prisma,
  getVietnamToday,
  buildVietnamReminderDate,
  computeNextDueDate,
  shiftReminderDate,
} from '../lib/prisma';
import { emitTasksSync, emitNewAiMessage } from '../lib/socket';
import { resolveOwnerUid } from '../lib/requestAuth';
import { requireAccessPin } from '../lib/security';
import {
  createTaskSchema,
  updateTaskSchema,
  reorderTasksSchema,
} from '../schemas/apiSchemas';
import { generateTaskPraise } from '../services/aiCompanionService';
import { ensureDefaultChatSession } from '../services/chatSessionService';
import { buildIcsCalendar } from '../services/icsExportHelper';
import { rescueOverdueTasks } from '../services/overdueRescueService';
import { assertTaskCreationAllowed, PlanGuardError } from '../middlewares/planGuard';

export const taskRouter = Router();

// GET /api/tasks
taskRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const { date, upToDate, month, category, priority, isCompleted } = req.query;

    const where: Record<string, unknown> = { ownerUid };
    if (typeof date === 'string' && date) where.dueDate = date;
    else if (typeof upToDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(upToDate)) {
      where.dueDate = { lte: upToDate };
    } else if (typeof month === 'string' && /^\d{4}-\d{2}$/.test(month)) {
      where.dueDate = { startsWith: month };
    }
    if (typeof category === 'string' && category) where.category = category;
    if (typeof priority === 'string' && priority) where.priority = priority;
    if (typeof isCompleted === 'string') {
      where.isCompleted = isCompleted === 'true';
    }

    const tasks = await prisma.task.findMany({
      where,
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
    });

    res.json(tasks);
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/export.ics — RFC 5545 iCalendar export (day/week) scoped to ownerUid
taskRouter.get('/export.ics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const scope = req.query.scope === 'week' ? 'week' : 'day';
    const rawDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : getVietnamToday();

    let whereDate: string | { gte: string; lte: string } = rawDate;
    if (scope === 'week') {
      const [y, m, d] = rawDate.split('-').map(Number);
      const endDt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + 6));
      whereDate = { gte: rawDate, lte: endDt.toISOString().slice(0, 10) };
    }

    const tasks = await prisma.task.findMany({
      where: { ownerUid, dueDate: whereDate },
      orderBy: [{ dueDate: 'asc' }, { dueTime: 'asc' }, { orderIndex: 'asc' }],
    });

    const ics = buildIcsCalendar(tasks, `Pixel Planner (${scope})`);
    const filename = `pixel-planner-${scope}-${rawDate}.ics`;
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(ics);
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks/reschedule-overdue — One-tap overdue rescue inside a single Prisma $transaction
taskRouter.post('/reschedule-overdue', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const result = await rescueOverdueTasks(ownerUid);
    if (result.rescheduledCount > 0) {
      emitTasksSync('updated', undefined, ownerUid);
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/upcoming-important
taskRouter.get(
  '/upcoming-important',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ownerUid = resolveOwnerUid(req);
      const today = getVietnamToday();
      const tasks = await prisma.task.findMany({
        where: {
          ownerUid,
          isImportantDay: true,
          isCompleted: false,
          dueDate: { gte: today },
        },
        orderBy: [{ dueDate: 'asc' }, { dueTime: 'asc' }, { orderIndex: 'asc' }],
      });

      res.json(tasks);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/tasks
taskRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const parsed = createTaskSchema.parse(req.body);
    await assertTaskCreationAllowed(req, 1);

    let orderIndex = parsed.orderIndex;
    if (orderIndex === undefined) {
      const aggregate = await prisma.task.aggregate({
        where: { ownerUid, dueDate: parsed.dueDate },
        _max: { orderIndex: true },
      });
      orderIndex = (aggregate._max.orderIndex ?? -1) + 1;
    }

    const resolvedReminder =
      parsed.reminderAt !== undefined
        ? parsed.reminderAt
          ? new Date(parsed.reminderAt)
          : null
        : buildVietnamReminderDate(parsed.dueDate, parsed.dueTime);

    const created = await prisma.task.create({
      data: {
        ownerUid,
        title: parsed.title,
        description: parsed.description ?? null,
        category: parsed.category,
        priority: parsed.priority,
        dueDate: parsed.dueDate,
        dueTime: parsed.dueTime ?? null,
        reminderAt: resolvedReminder,
        isImportantDay: parsed.isImportantDay,
        repeatType: parsed.repeatType,
        orderIndex,
      },
    });

    emitTasksSync('created', created.id, ownerUid);
    res.status(201).json(created);
  } catch (err) {
    if (err instanceof PlanGuardError) {
      res.status(err.status).json({ code: err.code, requiredPlan: err.requiredPlan, error: err.message });
      return;
    }
    next(err);
  }
});

// PATCH /api/tasks/reorder
taskRouter.patch(
  '/reorder',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ownerUid = resolveOwnerUid(req);
      const parsed = reorderTasksSchema.parse(req.body);
      const updates =
        'orderedIds' in parsed
          ? parsed.orderedIds.map((id, index) => ({ id, orderIndex: index }))
          : parsed.tasks;

      await prisma.$transaction(
        updates.map((item) =>
          prisma.task.updateMany({
            where: { id: item.id, ownerUid },
            data: { orderIndex: item.orderIndex },
          })
        )
      );

      emitTasksSync('reordered', undefined, ownerUid);
      res.json({ updated: updates.length });
    } catch (err) {
      next(err);
    }
  }
);

function computeMinutesFromHHmm(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function upsertDurationTag(description: string | null | undefined, durationMin: number): string {
  const clean = (description ?? '').trim();
  const tag = `[${durationMin}p]`;
  if (!clean) return tag;
  if (/\[\d{2,3}p\]/.test(clean)) {
    return clean.replace(/\[\d{2,3}p\]/, tag);
  }
  return `${clean} ${tag}`;
}

async function applyTaskPatch(
  id: string,
  ownerUid: string,
  rawBody: unknown
) {
  const parsed = updateTaskSchema.parse(rawBody);
  const existing = await prisma.task.findFirst({ where: { id, ownerUid } });
  if (!existing) return null;

  const { startTime, endTime, durationMinutes, ...rest } = parsed;
  const data: Record<string, unknown> = { ...rest };

  const resolvedDueTime = startTime !== undefined ? startTime : parsed.dueTime;
  if (resolvedDueTime !== undefined) {
    data.dueTime = resolvedDueTime;
  }

  let resolvedDur = durationMinutes;
  if (resolvedDur === undefined && resolvedDueTime && endTime) {
    const sMin = computeMinutesFromHHmm(resolvedDueTime);
    const eMin = computeMinutesFromHHmm(endTime);
    const diff = eMin >= sMin ? eMin - sMin : 1440 - sMin + eMin;
    if (diff >= 15 && diff <= 360) resolvedDur = diff;
  }
  if (resolvedDur !== undefined && parsed.description === undefined) {
    data.description = upsertDurationTag(existing.description, resolvedDur);
  }

  if (parsed.reminderAt !== undefined) {
    data.reminderAt = parsed.reminderAt ? new Date(parsed.reminderAt) : null;
    data.isNotified = false;
  } else if (parsed.dueDate !== undefined || resolvedDueTime !== undefined) {
    const nextDate = parsed.dueDate ?? existing.dueDate;
    const nextTime = resolvedDueTime !== undefined ? resolvedDueTime : existing.dueTime;
    data.reminderAt = buildVietnamReminderDate(nextDate, nextTime);
    data.isNotified = false;
  }
  if (parsed.isCompleted !== undefined && parsed.isCompleted !== existing.isCompleted) {
    data.completedAt = parsed.isCompleted ? new Date() : null;
  }

  const updated = await prisma.task.update({
    where: { id },
    data,
  });

  emitTasksSync('updated', updated.id, ownerUid);
  return updated;
}

// PUT /api/tasks/:id
taskRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await applyTaskPatch(String(req.params.id), resolveOwnerUid(req), req.body);
    if (!updated) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id
taskRouter.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await applyTaskPatch(String(req.params.id), resolveOwnerUid(req), req.body);
    if (!updated) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id/toggle
taskRouter.patch(
  '/:id/toggle',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ownerUid = resolveOwnerUid(req);
      const id = String(req.params.id);
      const existing = await prisma.task.findFirst({ where: { id, ownerUid } });
      if (!existing) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }

      const nextCompleted = !existing.isCompleted;
      const updatedTask = await prisma.task.update({
        where: { id },
        data: {
          isCompleted: nextCompleted,
          completedAt: nextCompleted ? new Date() : null,
        },
      });

      if (!nextCompleted) {
        emitTasksSync('toggled', updatedTask.id, ownerUid);
        res.json({
          task: updatedTask,
          nextRepeatedTask: null,
          praiseMessage: null,
        });
        return;
      }

      // 1. Handle repeat cloning when completed
      let nextRepeatedTask = null;
      if (existing.repeatType !== 'NONE') {
        const nextDueDate = computeNextDueDate(existing.dueDate, existing.repeatType);
        if (nextDueDate) {
          const duplicate = await prisma.task.findFirst({
            where: {
              ownerUid,
              title: existing.title,
              dueDate: nextDueDate,
              repeatType: existing.repeatType,
              isCompleted: false,
            },
          });

          if (!duplicate) {
            const agg = await prisma.task.aggregate({
              where: { ownerUid, dueDate: nextDueDate },
              _max: { orderIndex: true },
            });
            nextRepeatedTask = await prisma.task.create({
              data: {
                ownerUid,
                title: existing.title,
                description: existing.description,
                category: existing.category,
                priority: existing.priority,
                dueDate: nextDueDate,
                dueTime: existing.dueTime,
                reminderAt: shiftReminderDate(existing.reminderAt, existing.repeatType),
                isImportantDay: existing.isImportantDay,
                repeatType: existing.repeatType,
                orderIndex: (agg._max.orderIndex ?? -1) + 1,
                isCompleted: false,
                completedAt: null,
                isNotified: false,
              },
            });
          }
        }
      }

      const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
      const remainingCount = await prisma.task.count({ where: { ownerUid, dueDate: existing.dueDate, isCompleted: false } });
      const praiseText = await generateTaskPraise(updatedTask, remainingCount, setting.aiVibe, setting);
      const activeSession = await ensureDefaultChatSession(undefined, ownerUid);
      const praiseMessage = await prisma.chatMessage.create({
        data: { sessionId: activeSession.id, role: 'assistant', content: praiseText, vibe: setting.aiVibe, triggerType: 'TASK_PRAISE' },
      });

      emitTasksSync('toggled', updatedTask.id, ownerUid);
      emitNewAiMessage(praiseMessage, ownerUid);
      res.json({ task: updatedTask, nextRepeatedTask, praiseMessage, remainingCount });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/tasks/:id
taskRouter.delete('/:id', requireAccessPin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const id = String(req.params.id);
    const existing = await prisma.task.findFirst({ where: { id, ownerUid } });
    if (!existing) { res.status(404).json({ error: 'Task not found' }); return; }
    await prisma.task.delete({ where: { id } });
    emitTasksSync('deleted', id, ownerUid);
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
