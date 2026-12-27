import type { BreakPreference, EnergyPeak, Task } from '../types/models';

export interface RestWindow {
  start: number;
  end: number;
  label: string;
}

export type ShiftMode = 'DAY' | 'NIGHT' | 'CUSTOM';

export interface TimelineHourSlot {
  hour: number;
  offsetMinutes: number;
  isNextDay: boolean;
  isMidnightBoundary: boolean;
  label: string;
}

export const SHIFT_PRESETS: Record<'DAY' | 'NIGHT', { label: string; rangeLabel: string; workStartHour: string; workEndHour: string }> = {
  DAY: { label: 'Ca Ngày', rangeLabel: '06:00–23:00', workStartHour: '06:00', workEndHour: '23:00' },
  NIGHT: { label: 'Ca Đêm', rangeLabel: '18:00–06:00', workStartHour: '18:00', workEndHour: '06:00' },
};

export function parseMinutes(hhmm?: string | null): number | null {
  if (!hhmm || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutes(mins: number): string {
  const normalized = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function snapMinutesTo15(mins: number): number {
  return Math.round(mins / 15) * 15;
}

export function parseTaskDurationMinutes(task: Pick<Task, 'description'>, fallback: number): number {
  const m = task.description?.match(/\[(\d{2,3})p\]/);
  if (m) {
    const val = Number(m[1]);
    if (val >= 15 && val <= 360) return val;
  }
  return fallback;
}

export function upsertTaskDurationTag(description: string | null | undefined, durationMin: number): string {
  const clean = (description ?? '').trim();
  const tag = `[${durationMin}p]`;
  if (!clean) return tag;
  if (/\[\d{2,3}p\]/.test(clean)) {
    return clean.replace(/\[\d{2,3}p\]/, tag);
  }
  return `${clean} ${tag}`;
}

export function detectShiftMode(workStartHour = '09:00', workEndHour = '18:00'): ShiftMode {
  if (workStartHour === '06:00' && workEndHour === '23:00') return 'DAY';
  if (workStartHour === '18:00' && workEndHour === '06:00') return 'NIGHT';
  return 'CUSTOM';
}

export function isCrossMidnightShift(workStartHour = '09:00', workEndHour = '18:00'): boolean {
  const s = parseMinutes(workStartHour) ?? 540;
  const e = parseMinutes(workEndHour) ?? 1080;
  return s > e;
}

export function getShiftBadgeLabel(workStartHour = '09:00', workEndHour = '18:00'): string {
  const mode = detectShiftMode(workStartHour, workEndHour);
  if (mode === 'DAY') return 'Ca Ngày (06:00–23:00)';
  if (mode === 'NIGHT') return 'Ca Đêm (18:00–06:00)';
  return isCrossMidnightShift(workStartHour, workEndHour)
    ? `Ca Đêm Tùy chỉnh (${workStartHour}–${workEndHour})`
    : `Ca Tùy chỉnh (${workStartHour}–${workEndHour})`;
}

export function computeShiftDurationHours(workStartHour = '09:00', workEndHour = '18:00'): number {
  const s = parseMinutes(workStartHour) ?? 540;
  const e = parseMinutes(workEndHour) ?? 1080;
  const diffMin = e > s ? e - s : s > e ? 1440 - s + e : 12 * 60;
  return Math.max(1, Math.round((diffMin / 60) * 10) / 10);
}

export function toShiftRelativeMinutes(
  hhmm?: string | null,
  workStartHour = '09:00',
  workEndHour = '18:00'
): number | null {
  const m = parseMinutes(hhmm);
  if (m === null) return null;
  if (!isCrossMidnightShift(workStartHour, workEndHour)) return m;
  const s = parseMinutes(workStartHour) ?? 18 * 60;
  const e = parseMinutes(workEndHour) ?? 6 * 60;
  // Hours after midnight (00:00..workEndHour) belong to the second half (+1440).
  if (m < e || m < s) return m + 1440;
  return m;
}

export function buildTimelineHourSlots(workStartHour = '09:00', workEndHour = '18:00'): TimelineHourSlot[] {
  const sMin = parseMinutes(workStartHour) ?? 540;
  const eMin = parseMinutes(workEndHour) ?? 1080;
  const cross = sMin > eMin;
  const startH = cross ? Math.floor(sMin / 60) : Math.min(6, Math.floor(sMin / 60));
  const endH = cross ? Math.floor(eMin / 60) : Math.max(23, Math.min(23, Math.ceil(eMin / 60)));

  const slots: TimelineHourSlot[] = [];
  if (!cross) {
    for (let h = startH; h <= endH; h += 1) {
      slots.push({
        hour: h,
        offsetMinutes: h * 60,
        isNextDay: false,
        isMidnightBoundary: false,
        label: `${String(h).padStart(2, '0')}:00`,
      });
    }
    return slots;
  }

  for (let h = startH; h <= 23; h += 1) {
    slots.push({
      hour: h,
      offsetMinutes: h * 60,
      isNextDay: false,
      isMidnightBoundary: false,
      label: `${String(h).padStart(2, '0')}:00`,
    });
  }
  for (let h = 0; h <= endH; h += 1) {
    slots.push({
      hour: h,
      offsetMinutes: 1440 + h * 60,
      isNextDay: true,
      isMidnightBoundary: h === 0,
      label: `${String(h).padStart(2, '0')}:00`,
    });
  }
  return slots;
}

export function getGoldenHourRange(
  energyPeak: EnergyPeak,
  workStartHour = '09:00',
  workEndHour = '18:00',
  lang: 'vi' | 'en' | 'ja' = 'vi'
): {
  start: number;
  end: number;
  label: string;
} {
  const cross = isCrossMidnightShift(workStartHour, workEndHour);
  if (cross && energyPeak === 'NIGHT_OWL') {
    return {
      start: 22 * 60,
      end: 26 * 60,
      label: lang === 'ja' ? '夜勤ピーク (22:00–02:00)' : lang === 'en' ? 'Night Peak (22:00–02:00)' : 'Giờ vàng Ca Đêm (22:00–02:00)',
    };
  }
  if (energyPeak === 'AFTERNOON') {
    return {
      start: 13 * 60,
      end: 17 * 60,
      label: lang === 'ja' ? '午後のピーク (13:00–17:00)' : lang === 'en' ? 'Afternoon Peak (13:00–17:00)' : 'Giờ vàng Chiều (13:00–17:00)',
    };
  }
  if (energyPeak === 'EVENING') {
    return {
      start: 18 * 60,
      end: 21 * 60 + 30,
      label: lang === 'ja' ? '夕方のピーク (18:00–21:30)' : lang === 'en' ? 'Evening Peak (18:00–21:30)' : 'Giờ vàng Tối (18:00–21:30)',
    };
  }
  if (energyPeak === 'NIGHT_OWL') {
    return {
      start: 20 * 60,
      end: 23 * 60,
      label: lang === 'ja' ? '夜のピーク (20:00–23:00)' : lang === 'en' ? 'Late Peak (20:00–23:00)' : 'Giờ vàng Đêm (20:00–23:00)',
    };
  }
  return {
    start: 8 * 60,
    end: 11 * 60 + 30,
    label: lang === 'ja' ? '朝のピーク (08:00–11:30)' : lang === 'en' ? 'Morning Peak (08:00–11:30)' : 'Giờ vàng Sáng (08:00–11:30)',
  };
}

export function parseRestWindows(
  note?: string | null,
  workStartHour = '09:00',
  workEndHour = '18:00',
  lang: 'vi' | 'en' | 'ja' = 'vi'
): RestWindow[] {
  const windows: RestWindow[] = [];
  const cross = isCrossMidnightShift(workStartHour, workEndHour);
  const startMin = parseMinutes(workStartHour) ?? 540;
  if (note) {
    const rangeRe = /(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:[-–—~]|đến|tới)\s*(\d{1,2})\s*[hg:]\s*(\d{2})?/gi;
    for (const m of note.matchAll(rangeRe)) {
      let start = Number(m[1]) * 60 + Number(m[2] ?? 0);
      let end = Number(m[3]) * 60 + Number(m[4] ?? 0);
      if (cross && start < startMin) start += 1440;
      if (cross && end < start) end += 1440;
      if (end > start && start >= 0 && end <= 48 * 60) {
        const prefix = lang === 'ja' ? '休憩' : lang === 'en' ? 'Break' : 'Khung nghỉ';
        windows.push({ start, end, label: `${prefix} (${formatMinutes(start)}–${formatMinutes(end)})` });
      }
    }
    const cutoffRe = /(?:sau|từ)\s+(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:trở đi|không|ngừng|nghỉ|hạn chế)/i;
    const cut = note.match(cutoffRe);
    if (cut?.[1]) {
      let start = Number(cut[1]) * 60 + Number(cut[2] ?? 0);
      if (cross && start < startMin) start += 1440;
      if (start >= 0 && start < 48 * 60) {
        const prefix = lang === 'ja' ? '以降休憩' : lang === 'en' ? 'Rest after' : 'Nghỉ sau';
        windows.push({ start, end: cross ? startMin + 1440 : 24 * 60, label: `${prefix} ${formatMinutes(start)}` });
      }
    }
  }
  if (windows.length === 0) {
    if (cross) {
      windows.push({
        start: 24 * 60,
        end: 24 * 60 + 45,
        label: lang === 'ja' ? 'シフト休憩 00:00 – 00:45' : lang === 'en' ? 'Mid-shift break 00:00 – 00:45' : 'Nghỉ giữa ca 00:00 – 00:45',
      });
    } else {
      windows.push({
        start: 12 * 60,
        end: 13 * 60 + 30,
        label: lang === 'ja' ? '昼休憩 12:00 – 13:30' : lang === 'en' ? 'Lunch break 12:00 – 13:30' : 'Nghỉ trưa 12:00 – 13:30',
      });
    }
  }
  return windows;
}

export function getCadenceMinutes(pref: BreakPreference): { focus: number; rest: number; label: string } {
  if (pref === 'POMODORO_25_5') return { focus: 25, rest: 5, label: 'Pomodoro 25/5' };
  if (pref === 'DEEP_50_10') return { focus: 50, rest: 10, label: 'Deep Work 50/10' };
  return { focus: 25, rest: 5, label: 'Linh hoạt 25/5' };
}

export function detectTimeConflicts(
  tasks: Task[],
  blockMinutes = 30,
  workStartHour = '09:00',
  workEndHour = '18:00'
): Set<string> {
  const timed = tasks
    .map((t) => ({ task: t, start: toShiftRelativeMinutes(t.dueTime, workStartHour, workEndHour) }))
    .filter((x): x is { task: Task; start: number } => x.start !== null)
    .sort((a, b) => a.start - b.start);

  const conflicts = new Set<string>();
  for (let i = 0; i < timed.length - 1; i += 1) {
    const cur = timed[i];
    const next = timed[i + 1];
    if (next.start < cur.start + blockMinutes) {
      conflicts.add(cur.task.id);
      conflicts.add(next.task.id);
    }
  }
  return conflicts;
}

export function addDaysToDate(yyyyMmDd: string, days: number): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}
