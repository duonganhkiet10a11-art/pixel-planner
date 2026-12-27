import * as XLSX from 'xlsx';
import { apiFetch, canAccessProtectedApi } from '../lib/api';
import type { Task } from '../types/models';
import { ANALYTICS_EVENTS, trackEvent } from './analytics';
import { getVietnamToday } from './dateTime';

const FOCUS_LOG_KEY = 'pixel_planner_focus_minutes_v1';

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsDateTime(date: string, time: string, addMinutes = 0): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 9, (mm || 0) + addMinutes, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`;
}

export function buildGoogleCalendarUrl(input: {
  title: string;
  dueDate: string;
  dueTime?: string | null;
  durationMinutes?: number;
  description?: string | null;
}): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: input.title,
    ctz: 'Asia/Ho_Chi_Minh',
  });
  if (input.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.dueTime)) {
    const start = toIcsDateTime(input.dueDate, input.dueTime, 0);
    const end = toIcsDateTime(input.dueDate, input.dueTime, input.durationMinutes ?? 45);
    params.set('dates', `${start}/${end}`);
  } else {
    const ymd = input.dueDate.replace(/-/g, '');
    params.set('dates', `${ymd}/${ymd}`);
  }
  if (input.description) params.set('details', input.description);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function exportPlanTasksToIcs(
  planTasks: Array<{ title: string; scheduledTime?: string; durationMinutes?: number }>,
  date = getVietnamToday()
): void {
  const mapped: Task[] = planTasks.map((pt, idx) => ({
    id: `plan-${date}-${idx}-${Date.now()}`,
    title: pt.title,
    description: pt.durationMinutes ? `[${pt.durationMinutes}p]` : null,
    category: 'WORK',
    priority: 'MEDIUM',
    dueDate: date,
    dueTime: pt.scheduledTime ?? null,
    reminderAt: null,
    isNotified: false,
    isCompleted: false,
    completedAt: null,
    isImportantDay: false,
    repeatType: 'NONE',
    orderIndex: idx,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  exportTasksToIcs(mapped, `pixel-planner-ai-plan-${date}.ics`);
}

export async function downloadServerIcs(
  fallbackTasks: Task[],
  scope: 'day' | 'week' = 'day',
  date = getVietnamToday()
): Promise<boolean> {
  if (canAccessProtectedApi()) {
    try {
      const res = await apiFetch(`/api/tasks/export.ics?scope=${scope}&date=${encodeURIComponent(date)}`);
      if (res.ok) {
        const text = await res.text();
        if (text.includes('BEGIN:VEVENT') || fallbackTasks.length === 0) {
          const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `pixel-planner-${scope}-${date}.ics`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          trackEvent(ANALYTICS_EVENTS.CALENDAR_EXPORTED, { format: 'ics_server', scope });
          return true;
        }
      }
    } catch {
      // Fallback cleanly to local RFC 5545 export
    }
  }
  exportTasksToIcs(fallbackTasks, `pixel-planner-${scope}-${date}.ics`);
  return true;
}

export function exportTasksToIcs(tasks: Task[], filename = 'pixel-planner-schedule.ics'): void {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pixel Planner//Schedule Export//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  for (const t of tasks) {
    const durMatch = t.description?.match(/\[(\d{2,3})p\]/);
    const durMin = durMatch ? Math.min(360, Math.max(15, Number(durMatch[1]))) : 45;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${t.id}@pixelplanner.app`);
    lines.push(`DTSTAMP:${stamp}`);
    if (t.dueTime && /^\d{2}:\d{2}$/.test(t.dueTime)) {
      lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${toIcsDateTime(t.dueDate, t.dueTime, 0)}`);
      lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${toIcsDateTime(t.dueDate, t.dueTime, durMin)}`);
    } else {
      const ymd = t.dueDate.replace(/-/g, '');
      lines.push(`DTSTART;VALUE=DATE:${ymd}`);
      lines.push(`DTEND;VALUE=DATE:${ymd}`);
    }
    lines.push(`SUMMARY:${escapeIcsText(t.title)}`);
    if (t.description) lines.push(`DESCRIPTION:${escapeIcsText(t.description)}`);
    lines.push(`STATUS:${t.isCompleted ? 'COMPLETED' : 'CONFIRMED'}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  trackEvent(ANALYTICS_EVENTS.CALENDAR_EXPORTED, { format: 'ics', count: tasks.length });
}

export function exportTasksToXlsx(tasks: Task[], filename = 'pixel-planner-schedule.xlsx'): void {
  const rows = tasks.map((t, idx) => ({
    STT: idx + 1,
    'Công việc': t.title,
    'Ngày': t.dueDate,
    'Giờ': t.dueTime ?? 'Chưa xếp giờ',
    'Ưu tiên': t.priority,
    'Danh mục': t.category,
    'Trạng thái': t.isCompleted ? 'Hoàn thành' : 'Chưa xong',
    'Ngày quan trọng': t.isImportantDay ? 'Có' : 'Không',
    'Ghi chú': t.description ?? '',
  }));

  const sheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ 'Thông báo': 'Chưa có công việc nào' }]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Lịch trình');
  XLSX.writeFile(book, filename);
  trackEvent(ANALYTICS_EVENTS.CALENDAR_EXPORTED, { format: 'xlsx', count: tasks.length });
}

export function getDailyFocusMinutes(date: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(FOCUS_LOG_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    return Number(map[date] ?? 0);
  } catch {
    return 0;
  }
}

export function addDailyFocusMinutes(date: string, minutes: number): number {
  if (typeof window === 'undefined' || minutes <= 0) return 0;
  try {
    const raw = window.localStorage.getItem(FOCUS_LOG_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const next = Math.round((Number(map[date] ?? 0) + minutes) * 10) / 10;
    map[date] = next;
    window.localStorage.setItem(FOCUS_LOG_KEY, JSON.stringify(map));
    return next;
  } catch {
    return minutes;
  }
}
