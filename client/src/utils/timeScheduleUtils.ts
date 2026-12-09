import type { BreakPreference, EnergyPeak, Task } from '../types/models';

export interface RestWindow {
  start: number;
  end: number;
  label: string;
}

export function parseMinutes(hhmm?: string | null): number | null {
  if (!hhmm || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutes(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getGoldenHourRange(energyPeak: EnergyPeak): {
  start: number;
  end: number;
  label: string;
} {
  if (energyPeak === 'AFTERNOON') return { start: 13 * 60, end: 17 * 60, label: 'Giờ vàng Chiều (13:00–17:00)' };
  if (energyPeak === 'EVENING') return { start: 18 * 60, end: 21 * 60 + 30, label: 'Giờ vàng Tối (18:00–21:30)' };
  if (energyPeak === 'NIGHT_OWL') return { start: 20 * 60, end: 23 * 60, label: 'Giờ vàng Đêm (20:00–23:00)' };
  return { start: 8 * 60, end: 11 * 60 + 30, label: 'Giờ vàng Sáng (08:00–11:30)' };
}

export function parseRestWindows(note?: string | null): RestWindow[] {
  const windows: RestWindow[] = [];
  if (note) {
    const rangeRe = /(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:[-–—~]|đến|tới)\s*(\d{1,2})\s*[hg:]\s*(\d{2})?/gi;
    for (const m of note.matchAll(rangeRe)) {
      const start = Number(m[1]) * 60 + Number(m[2] ?? 0);
      const end = Number(m[3]) * 60 + Number(m[4] ?? 0);
      if (end > start && start >= 0 && end <= 24 * 60) {
        windows.push({ start, end, label: `Khung nghỉ (${formatMinutes(start)}–${formatMinutes(end)})` });
      }
    }
    const cutoffRe = /(?:sau|từ)\s+(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:trở đi|không|ngừng|nghỉ|hạn chế)/i;
    const cut = note.match(cutoffRe);
    if (cut?.[1]) {
      const start = Number(cut[1]) * 60 + Number(cut[2] ?? 0);
      if (start >= 0 && start < 24 * 60) {
        windows.push({ start, end: 24 * 60, label: `Nghỉ sau ${formatMinutes(start)}` });
      }
    }
  }
  if (windows.length === 0) {
    windows.push({ start: 12 * 60, end: 13 * 60 + 30, label: 'Nghỉ trưa 12:00 – 13:30' });
  }
  return windows;
}

export function getCadenceMinutes(pref: BreakPreference): { focus: number; rest: number; label: string } {
  if (pref === 'POMODORO_25_5') return { focus: 25, rest: 5, label: 'Pomodoro 25/5' };
  if (pref === 'DEEP_50_10') return { focus: 50, rest: 10, label: 'Deep Work 50/10' };
  return { focus: 25, rest: 5, label: 'Linh hoạt 25/5' };
}

export function detectTimeConflicts(tasks: Task[], blockMinutes = 30): Set<string> {
  const timed = tasks
    .map((t) => ({ task: t, start: parseMinutes(t.dueTime) }))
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
