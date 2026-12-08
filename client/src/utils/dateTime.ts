import type { RepeatType } from '../types/models';

export function getVietnamToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getVietnamClock(): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function computeNextDueDate(
  dueDate: string,
  repeatType: RepeatType
): string | null {
  if (repeatType === 'NONE') return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  if (!y || !m || !d) return null;

  if (repeatType === 'DAILY') {
    const dt = new Date(Date.UTC(y, m - 1, d + 1));
    return dt.toISOString().slice(0, 10);
  }
  if (repeatType === 'WEEKLY') {
    const dt = new Date(Date.UTC(y, m - 1, d + 7));
    return dt.toISOString().slice(0, 10);
  }
  if (repeatType === 'MONTHLY') {
    const totalMonths = y * 12 + (m - 1) + 1;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonthIndex = totalMonths % 12;
    const daysInTargetMonth = new Date(
      Date.UTC(targetYear, targetMonthIndex + 1, 0)
    ).getUTCDate();
    const clampedDay = Math.min(d, daysInTargetMonth);
    const dt = new Date(Date.UTC(targetYear, targetMonthIndex, clampedDay));
    return dt.toISOString().slice(0, 10);
  }
  return null;
}
