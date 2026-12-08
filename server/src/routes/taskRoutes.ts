import { Router, Request, Response, NextFunction } from 'express';
import {
  prisma,
  getVietnamToday,
  buildVietnamReminderDate,
  computeNextDueDate,
  shiftReminderDate,
} from '../lib/prisma';
import { emitTasksSync, emitNewAiMessage } from '../lib/socket';
import { requireAccessPin } from '../lib/security';
import {
  createTaskSchema,
  updateTaskSchema,
  reorderTasksSchema,
} from '../schemas/apiSchemas';
import { generateTaskPraise } from '../services/aiCompanionService';

export const taskRouter = Router();

// GET /api/tasks
taskRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date, upToDate, month, category, priority, isCompleted } = req.query;

    const where: Record<string, unknown> = {};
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

// GET /api/tasks/upcoming-important
taskRouter.get(
  '/upcoming-important',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const today = getVietnamToday();
      const tasks = await prisma.task.findMany({
        where: {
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
    const parsed = createTaskSchema.parse(req.body);

    let orderIndex = parsed.orderIndex;
    if (orderIndex === undefined) {
      const aggregate = await prisma.task.aggregate({
        where: { dueDate: parsed.dueDate },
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

    emitTasksSync('created', created.id);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/reorder
taskRouter.patch(
  '/reorder',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = reorderTasksSchema.parse(req.body);
      const updates =
        'orderedIds' in parsed
          ? parsed.orderedIds.map((id, index) => ({ id, orderIndex: index }))
          : parsed.tasks;

      await prisma.$transaction(
        updates.map((item) =>
          prisma.task.update({
            where: { id: item.id },
            data: { orderIndex: item.orderIndex },
          })
        )
      );

      emitTasksSync('reordered');
      res.json({ updated: updates.length });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/tasks/:id
taskRouter.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const parsed = updateTaskSchema.parse(req.body);

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    const data: Record<string, unknown> = { ...parsed };
    if (parsed.reminderAt !== undefined) {
      data.reminderAt = parsed.reminderAt ? new Date(parsed.reminderAt) : null;
      data.isNotified = false;
    } else if (parsed.dueDate !== undefined || parsed.dueTime !== undefined) {
      const nextDate = parsed.dueDate ?? existing.dueDate;
      const nextTime = parsed.dueTime !== undefined ? parsed.dueTime : existing.dueTime;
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

    emitTasksSync('updated', updated.id);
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
      const id = String(req.params.id);
      const existing = await prisma.task.findUnique({ where: { id } });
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
        emitTasksSync('toggled', updatedTask.id);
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
              title: existing.title,
              dueDate: nextDueDate,
              repeatType: existing.repeatType,
              isCompleted: false,
            },
          });

          if (!duplicate) {
            const agg = await prisma.task.aggregate({
              where: { dueDate: nextDueDate },
              _max: { orderIndex: true },
            });
            nextRepeatedTask = await prisma.task.create({
              data: {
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

      // 2. Generate AI praise and save ChatMessage
      const setting = await prisma.userSetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      });

      const remainingCount = await prisma.task.count({
        where: {
          dueDate: existing.dueDate,
          isCompleted: false,
        },
      });

      const praiseText = await generateTaskPraise(
        updatedTask,
        remainingCount,
        setting.aiVibe,
        setting
      );

      const praiseMessage = await prisma.chatMessage.create({
        data: {
          role: 'assistant',
          content: praiseText,
          vibe: setting.aiVibe,
          triggerType: 'TASK_PRAISE',
        },
      });

      emitTasksSync('toggled', updatedTask.id);
      emitNewAiMessage(praiseMessage);

      res.json({
        task: updatedTask,
        nextRepeatedTask,
        praiseMessage,
        remainingCount,
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/tasks/:id
taskRouter.delete('/:id', requireAccessPin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    await prisma.task.delete({ where: { id } });
    emitTasksSync('deleted', id);
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});
