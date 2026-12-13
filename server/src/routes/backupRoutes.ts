import { Router, Request, Response, NextFunction } from 'express';
import { prisma, getVietnamToday } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';
import { requireAccessPin } from '../lib/security';
import { emitSettingsSync, emitTasksSync } from '../lib/socket';
import { listDatabaseBackups, runDatabaseBackup } from '../cron/backupCron';
import { backupImportSchema } from '../schemas/apiSchemas';

export const backupRouter = Router();

// GET /api/backup/export
backupRouter.get('/export', requireAccessPin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const sessionWhere = ownerUid === 'local-guest' ? { OR: [{ userId: ownerUid }, { userId: null }] } : { userId: ownerUid };
    const [settings, tasks, ownedSessions] = await Promise.all([
      prisma.userSetting.findUnique({ where: { id: 1 } }),
      prisma.task.findMany({ where: { ownerUid }, orderBy: [{ dueDate: 'asc' }, { orderIndex: 'asc' }] }),
      prisma.chatSession.findMany({ where: sessionWhere, select: { id: true } }),
    ]);
    const ownedSessionIds = ownedSessions.map((s) => s.id);
    const chatMessages = ownedSessionIds.length > 0
      ? await prisma.chatMessage.findMany({ where: { sessionId: { in: ownedSessionIds } }, orderBy: { createdAt: 'asc' } })
      : [];

    const today = getVietnamToday();
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pixel-planner-backup-${today}.json"`
    );
    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      tasks,
      chatMessages,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/backup/import
backupRouter.post('/import', requireAccessPin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const parsed = backupImportSchema.parse(req.body);

    const summary = await prisma.$transaction(async (tx) => {
      let updatedSettings = null;
      if (parsed.settings) {
        const { topPriorities, ...restSettings } = parsed.settings;
        const dbSettings = {
          ...restSettings,
          ...(topPriorities !== undefined
            ? { topPriorities: JSON.stringify(topPriorities) }
            : {}),
        };
        updatedSettings = await tx.userSetting.upsert({
          where: { id: 1 },
          update: dbSettings,
          create: { id: 1, ...dbSettings },
        });
      }

      let importedTasks = 0;
      if (parsed.tasks && parsed.tasks.length > 0) {
        await tx.task.deleteMany({ where: { ownerUid } });
        await tx.task.createMany({
          data: parsed.tasks.map((t, idx) => ({
            id: t.id,
            ownerUid,
            title: t.title,
            description: t.description ?? null,
            category: t.category,
            priority: t.priority,
            dueDate: t.dueDate,
            dueTime: t.dueTime ?? null,
            reminderAt: t.reminderAt ? new Date(t.reminderAt) : null,
            isImportantDay: t.isImportantDay,
            repeatType: t.repeatType,
            orderIndex: t.orderIndex ?? idx,
            isCompleted: t.isCompleted ?? false,
            isNotified: t.isNotified ?? false,
            completedAt: t.completedAt ? new Date(t.completedAt) : null,
            ...(t.createdAt ? { createdAt: new Date(t.createdAt) } : {}),
            ...(t.updatedAt ? { updatedAt: new Date(t.updatedAt) } : {}),
          })),
        });
        importedTasks = parsed.tasks.length;
      }

      let importedMessages = 0;
      if (parsed.chatMessages && parsed.chatMessages.length > 0) {
        const sessionWhere = ownerUid === 'local-guest' ? { OR: [{ userId: ownerUid }, { userId: null }] } : { userId: ownerUid };
        const owned = await tx.chatSession.findMany({ where: sessionWhere, select: { id: true } });
        const ownedIds = owned.map((s) => s.id);
        if (ownedIds.length > 0) {
          await tx.chatMessage.deleteMany({ where: { sessionId: { in: ownedIds } } });
        }
        const targetSession = owned[0] ?? await tx.chatSession.create({ data: { title: 'Khôi phục sao lưu', userId: ownerUid } });
        await tx.chatMessage.createMany({
          data: parsed.chatMessages.map((m) => ({
            id: m.id,
            sessionId: targetSession.id,
            role: m.role,
            content: m.content,
            vibe: m.vibe,
            triggerType: m.triggerType,
            ...(m.createdAt ? { createdAt: new Date(m.createdAt) } : {}),
          })),
        });
        importedMessages = parsed.chatMessages.length;
      }

      return { updatedSettings, importedTasks, importedMessages };
    });

    if (summary.updatedSettings) emitSettingsSync(summary.updatedSettings, ownerUid);
    emitTasksSync('updated', undefined, ownerUid);

    res.json({
      restored: true,
      tasks: summary.importedTasks,
      chatMessages: summary.importedMessages,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/backup/list
backupRouter.get('/list', (_req: Request, res: Response) => {
  res.json(listDatabaseBackups());
});

// POST /api/backup/snapshot
backupRouter.post('/snapshot', requireAccessPin, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await runDatabaseBackup();
    if (!result) {
      res.status(404).json({ error: 'Database file not found' });
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});
