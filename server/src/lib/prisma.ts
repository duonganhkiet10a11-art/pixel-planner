import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

async function initSqlitePragmas(): Promise<void> {
  try {
    // Use DELETE mode so Docker Windows bind mounts never hit WAL shared-memory I/O errors
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = DELETE;');
    await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
  } catch (err) {
    console.warn('[prisma] SQLite PRAGMA setup skipped:', (err as Error).message);
  }
}

void initSqlitePragmas();

export function getVietnamToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function computeNextDueDate(dueDate: string, repeatType: string): string | null {
  const [year, month, day] = dueDate.split('-').map(Number);
  if (!year || !month || !day) return null;

  if (repeatType === 'DAILY') {
    const date = new Date(Date.UTC(year, month - 1, day + 1));
    return date.toISOString().slice(0, 10);
  }
  if (repeatType === 'WEEKLY') {
    const date = new Date(Date.UTC(year, month - 1, day + 7));
    return date.toISOString().slice(0, 10);
  }
  if (repeatType === 'MONTHLY') {
    const targetMonthIndex = month; // 0-indexed next month = (month - 1) + 1
    const targetYear = year + Math.floor(targetMonthIndex / 12);
    const normalizedMonth = targetMonthIndex % 12;
    const daysInTargetMonth = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0)
    ).getUTCDate();
    const clampedDay = Math.min(day, daysInTargetMonth);
    return new Date(Date.UTC(targetYear, normalizedMonth, clampedDay))
      .toISOString()
      .slice(0, 10);
  }
  return null;
}

export function buildVietnamReminderDate(
  dueDate: string,
  dueTime?: string | null
): Date | null {
  if (!dueTime || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(dueTime)) return null;
  const dt = new Date(`${dueDate}T${dueTime}:00+07:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function shiftReminderDate(reminderAt: Date | null, repeatType: string): Date | null {
  if (!reminderAt) return null;
  const next = new Date(reminderAt.getTime());
  if (repeatType === 'DAILY') {
    next.setUTCDate(next.getUTCDate() + 1);
  } else if (repeatType === 'WEEKLY') {
    next.setUTCDate(next.getUTCDate() + 7);
  } else if (repeatType === 'MONTHLY') {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else {
    return null;
  }
  return next;
}
