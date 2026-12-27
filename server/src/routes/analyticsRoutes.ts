import { Router, type NextFunction, type Request, type Response } from 'express';
import { getVietnamToday, prisma } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';

export const analyticsRouter = Router();

function shiftDate(yyyyMmDd: string, deltaDays: number): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function parseTaskMinutes(description?: string | null): number {
  const match = description?.match(/\[(\d{2,3})p\]/);
  if (match) {
    const val = Number(match[1]);
    if (val >= 15 && val <= 360) return val;
  }
  return 45;
}

function getVietnamHour(dt: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '9');
  return Number.isFinite(h) ? h % 24 : 9;
}

function shortWeekdayLabel(yyyyMmDd: string): string {
  const dt = new Date(`${yyyyMmDd}T12:00:00+07:00`);
  const day = dt.getUTCDay();
  const labels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return labels[day] ?? yyyyMmDd.slice(8, 10);
}

// GET /api/analytics/weekly-recap — 7-day focus recap scoped strictly to authenticated ownerUid
analyticsRouter.get('/weekly-recap', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const today = getVietnamToday();
    const dates: string[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      dates.push(shiftDate(today, -i));
    }
    const rangeStart = dates[0];
    const rangeEnd = dates[dates.length - 1];

    const [tasks, user] = await Promise.all([
      prisma.task.findMany({
        where: {
          ownerUid,
          dueDate: { gte: rangeStart, lte: rangeEnd },
        },
        select: {
          id: true,
          dueDate: true,
          dueTime: true,
          description: true,
          isCompleted: true,
          completedAt: true,
        },
      }),
      prisma.user.findUnique({
        where: { id: ownerUid },
        select: { focusStreak: true, lastCheckinDate: true },
      }),
    ]);

    const dayMap = new Map<string, { completed: number; total: number; minutes: number }>();
    for (const d of dates) dayMap.set(d, { completed: 0, total: 0, minutes: 0 });

    let totalDeepWorkMinutes = 0;
    let completedTasksCount = 0;
    const hourBuckets = new Map<number, number>();

    for (const t of tasks) {
      const bucket = dayMap.get(t.dueDate);
      if (bucket) bucket.total += 1;
      if (t.isCompleted) {
        const mins = parseTaskMinutes(t.description);
        completedTasksCount += 1;
        totalDeepWorkMinutes += mins;
        if (bucket) {
          bucket.completed += 1;
          bucket.minutes += mins;
        }
        let hour: number | null = null;
        if (t.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime)) {
          hour = Number(t.dueTime.slice(0, 2));
        } else if (t.completedAt) {
          hour = getVietnamHour(t.completedAt);
        }
        if (hour !== null && Number.isFinite(hour)) {
          hourBuckets.set(hour, (hourBuckets.get(hour) ?? 0) + 1);
        }
      }
    }

    let peakHour: number | null = null;
    let peakCount = 0;
    for (const [h, c] of hourBuckets.entries()) {
      if (c > peakCount) {
        peakCount = c;
        peakHour = h;
      }
    }

    const totalTasksCount = tasks.length;
    const completionRatePct =
      totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;
    const yesterday = shiftDate(today, -1);
    const focusStreak =
      user && (user.lastCheckinDate === today || user.lastCheckinDate === yesterday)
        ? user.focusStreak
        : 0;

    res.json({
      rangeStart,
      rangeEnd,
      totalDeepWorkMinutes,
      completedTasksCount,
      totalTasksCount,
      completionRatePct,
      peakProductivityHour: peakHour !== null ? `${String(peakHour).padStart(2, '0')}:00` : null,
      focusStreak,
      dailyBreakdown: dates.map((date) => {
        const item = dayMap.get(date) ?? { completed: 0, total: 0, minutes: 0 };
        return { date, label: shortWeekdayLabel(date), ...item };
      }),
    });
  } catch (err) {
    next(err);
  }
});
