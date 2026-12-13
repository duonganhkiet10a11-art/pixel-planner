import { getActiveLanguage } from '../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../i18n/panelsCopy';
import type { Task, UserSetting } from '../types/models';
import {
  formatMinutes,
  getCadenceMinutes,
  isCrossMidnightShift,
  parseMinutes,
  parseRestWindows,
  toShiftRelativeMinutes,
} from './timeScheduleUtils';

export interface ShiftBriefingSummary {
  shiftLabel: string;
  isNightShift: boolean;
  mainPendingCount: number;
  topPriorityTitle: string | null;
  largestFreeGapLabel: string;
  overdueCount: number;
  bulletSummary: [string, string, string];
  spokenSummary: string;
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  reason: string | null;
  suggestedTime: string | null;
}

function getShiftBounds(workStartHour = '09:00', workEndHour = '18:00'): { start: number; end: number; cross: boolean } {
  const s = parseMinutes(workStartHour) ?? 540;
  const e = parseMinutes(workEndHour) ?? 1080;
  const cross = s > e;
  return { start: s, end: cross ? e + 1440 : Math.max(s + 60, e), cross };
}

export function findFreeShiftSlot(
  occupied: Array<[number, number]>,
  durationMin: number,
  workStartHour = '09:00',
  workEndHour = '18:00',
  preferredStart?: number
): string {
  const { start, end } = getShiftBounds(workStartHour, workEndHour);
  const sorted = [...occupied].sort((a, b) => a[0] - b[0]);
  let cursor = preferredStart !== undefined ? Math.max(start, preferredStart) : start;

  for (let guard = 0; guard < 60; guard += 1) {
    const hit = sorted.find(([os, oe]) => cursor < oe && cursor + durationMin > os);
    if (!hit) break;
    cursor = hit[1] + 10;
  }
  if (cursor + durationMin > end) {
    cursor = start;
    for (let guard = 0; guard < 60; guard += 1) {
      const hit = sorted.find(([os, oe]) => cursor < oe && cursor + durationMin > os);
      if (!hit) break;
      cursor = hit[1] + 10;
    }
  }
  return formatMinutes(Math.min(end - Math.min(durationMin, 30), cursor));
}

export function checkScheduleConflict(
  dueTime: string | null | undefined,
  tasks: Task[],
  settings: Pick<UserSetting, 'workStartHour' | 'workEndHour' | 'breakPreference' | 'dailyBriefingNote'>,
  ignoreTaskId?: string
): ConflictCheckResult {
  const rawMin = parseMinutes(dueTime);
  if (rawMin === null) return { hasConflict: false, reason: null, suggestedTime: null };

  const cross = isCrossMidnightShift(settings.workStartHour, settings.workEndHour);
  const { focus } = getCadenceMinutes(settings.breakPreference);
  const dur = Math.min(focus, 45);
  const targetShiftMin = toShiftRelativeMinutes(dueTime, settings.workStartHour, settings.workEndHour) ?? rawMin;

  const restWindows = parseRestWindows(settings.dailyBriefingNote, settings.workStartHour, settings.workEndHour);
  const occupied: Array<[number, number]> = restWindows.map((r) => [r.start, r.end]);

  for (const t of tasks) {
    if (t.isCompleted || t.id === ignoreTaskId) continue;
    const m = toShiftRelativeMinutes(t.dueTime, settings.workStartHour, settings.workEndHour);
    if (m !== null) occupied.push([m, m + dur]);
  }

  // Day-sleep guard for Night Shift (07:00 - 15:00)
  if (cross && rawMin >= 7 * 60 && rawMin < 15 * 60) {
    const suggested = findFreeShiftSlot(occupied, dur, settings.workStartHour, settings.workEndHour);
    const p = getPanelsCopy();
    return {
      hasConflict: true,
      reason: fmtCopy(p.shift.conflictNightSleep, { time: String(dueTime) }),
      suggestedTime: suggested,
    };
  }

  // Overlap with existing task
  const hitTask = tasks.find((t) => {
    if (t.isCompleted || t.id === ignoreTaskId) return false;
    const m = toShiftRelativeMinutes(t.dueTime, settings.workStartHour, settings.workEndHour);
    return m !== null && targetShiftMin < m + dur && targetShiftMin + dur > m;
  });
  if (hitTask) {
    const suggested = findFreeShiftSlot(occupied, dur, settings.workStartHour, settings.workEndHour, targetShiftMin + dur);
    const p = getPanelsCopy();
    return {
      hasConflict: true,
      reason: fmtCopy(p.shift.conflictTask, { title: hitTask.title, time: hitTask.dueTime ?? '' }),
      suggestedTime: suggested,
    };
  }

  // Overlap with rest window
  const hitRest = restWindows.find((r) => targetShiftMin < r.end && targetShiftMin + dur > r.start);
  if (hitRest) {
    const suggested = findFreeShiftSlot(occupied, dur, settings.workStartHour, settings.workEndHour, hitRest.end);
    const p = getPanelsCopy();
    return {
      hasConflict: true,
      reason: fmtCopy(p.shift.conflictRest, { label: hitRest.label }),
      suggestedTime: suggested,
    };
  }

  return { hasConflict: false, reason: null, suggestedTime: null };
}

export function buildShiftBriefing(
  tasks: Task[],
  settings: Pick<UserSetting, 'workStartHour' | 'workEndHour' | 'breakPreference' | 'dailyBriefingNote' | 'companionName'>,
  today: string,
  lang = getActiveLanguage()
): ShiftBriefingSummary {
  const p = getPanelsCopy(lang).shift;
  const { start, end, cross } = getShiftBounds(settings.workStartHour, settings.workEndHour);
  const pendingToday = tasks.filter((t) => !t.isCompleted && t.dueDate === today);
  const overdueTasks = tasks.filter((t) => !t.isCompleted && t.dueDate < today);
  const topTask = pendingToday.find((t) => t.priority === 'HIGH') ?? pendingToday[0] ?? null;

  const { focus } = getCadenceMinutes(settings.breakPreference);
  const restWindows = parseRestWindows(settings.dailyBriefingNote, settings.workStartHour, settings.workEndHour);
  const busyBlocks: Array<[number, number]> = [
    ...restWindows.map((r): [number, number] => [r.start, r.end]),
    ...pendingToday
      .map((t) => toShiftRelativeMinutes(t.dueTime, settings.workStartHour, settings.workEndHour))
      .filter((m): m is number => m !== null)
      .map((m): [number, number] => [m, m + focus]),
  ]
    .map(([bs, be]): [number, number] => [Math.max(start, bs), Math.min(end, be)])
    .filter(([bs, be]) => be > bs)
    .sort((a, b) => a[0] - b[0]);

  let bestStart = start;
  let bestLen = 0;
  let cursor = start;
  for (const [bs, be] of busyBlocks) {
    if (bs > cursor && bs - cursor > bestLen) {
      bestLen = bs - cursor;
      bestStart = cursor;
    }
    cursor = Math.max(cursor, be);
  }
  if (end > cursor && end - cursor > bestLen) {
    bestLen = end - cursor;
    bestStart = cursor;
  }

  const largestFreeGapLabel =
    bestLen >= 30
      ? `${formatMinutes(bestStart)}–${formatMinutes(bestStart + bestLen)} (${(bestLen / 60).toFixed(1)}h)`
      : p.fullSchedule;

  const startHour = settings.workStartHour || '09:00';
  const endHour = settings.workEndHour || '18:00';
  const shiftLabel = cross
    ? fmtCopy(p.nightLabel, { start: startHour, end: endHour })
    : fmtCopy(p.dayLabel, { start: startHour, end: endHour });

  const b1 = `${fmtCopy(p.b1Count, { count: pendingToday.length })}${
    topTask ? fmtCopy(p.b1Priority, { title: topTask.title }) : p.b1Ready
  }`;
  const b2 = fmtCopy(p.b2Gap, { gap: largestFreeGapLabel });
  const b3 = overdueTasks.length > 0 ? fmtCopy(p.b3Overdue, { count: overdueTasks.length }) : p.b3Clean;

  const ai = settings.companionName?.trim() || 'J.A.R.V.I.S.';
  const spokenSummary = `${fmtCopy(p.spokenPrefix, { ai, shift: shiftLabel, count: pendingToday.length })}${
    topTask ? fmtCopy(p.spokenPriority, { title: topTask.title }) : ''
  }${fmtCopy(p.spokenGap, { gap: largestFreeGapLabel })}${b3}.`;

  return {
    shiftLabel,
    isNightShift: cross,
    mainPendingCount: pendingToday.length,
    topPriorityTitle: topTask?.title ?? null,
    largestFreeGapLabel,
    overdueCount: overdueTasks.length,
    bulletSummary: [b1, b2, b3],
    spokenSummary,
  };
}
