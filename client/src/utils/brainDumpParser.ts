import type { Task, TaskCategory, TaskPriority, UserSetting } from '../types/models';
import { checkScheduleConflict, findFreeShiftSlot } from './shiftBriefingUtils';
import {
  getCadenceMinutes,
  getGoldenHourRange,
  isCrossMidnightShift,
  parseMinutes,
  parseRestWindows,
  toShiftRelativeMinutes,
} from './timeScheduleUtils';

export interface BrainDumpCandidate {
  id: string;
  title: string;
  scheduledTime: string;
  durationMinutes: number;
  priority: TaskPriority;
  category: TaskCategory;
  isNextDay: boolean;
  conflictReason: string | null;
  suggestedTime: string | null;
}

function inferPriority(text: string): TaskPriority {
  if (/\b(gấp|khẩn|quan trọng|deadline|ưu tiên|fix|bug|chốt|nộp|báo cáo)\b/i.test(text)) return 'HIGH';
  if (/\b(nhẹ|dọn|uống nước|thư giãn|đọc|nhắn)\b/i.test(text)) return 'LOW';
  return 'MEDIUM';
}

function inferCategory(text: string): TaskCategory {
  if (/\b(học|ôn|bài|đọc sách|nghiên cứu|thi|course|tiếng anh)\b/i.test(text)) return 'STUDY';
  if (/\b(tập|gym|chạy|uống nước|ngủ|khám|sức khỏe|giãn cơ|thiền)\b/i.test(text)) return 'HEALTH';
  if (/\b(mua|gia đình|dọn nhà|cá nhân|nấu|đi chợ)\b/i.test(text)) return 'PERSONAL';
  return 'WORK';
}

function extractExplicitTime(segment: string): string | null {
  const m = segment.match(/\b([01]?\d|2[0-3])\s*[:hg]\s*([0-5]\d)?\b/i);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2] ?? 0);
  if (hh > 23 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function extractDuration(segment: string, fallback: number): number {
  const m = segment.match(/(?:^|[^\d-])(\d{2,3})\s*(?:p|phút|min)\b/i);
  if (m && Number(m[1]) > 0) return Math.min(480, Math.max(15, Number(m[1])));
  return fallback;
}

function splitRawBrainDump(raw: string): string[] {
  const lines = raw
    .split(/\r?\n|;+|\s+\+\s+/)
    .flatMap((line) => line.split(/\s+và\s+(?=(?:lúc\s*)?\d{1,2}\s*[:hg])/i))
    .flatMap((line) => {
      // Split on commas when followed by time or distinct action clause
      return line.split(/,(?=\s*(?:\d{1,2}[:hg]|viết|làm|fix|họp|gửi|kiểm|đọc|tập|mua|uống|ôn|check|review|deploy))/i);
    })
    .map((s) =>
      s
        .replace(/^(?:[-*•]+\s*|\d+[.)]\s*)/, '')
        .replace(/^(?:hôm nay|tối nay|đêm nay|ngày mai)\s+/i, '')
        .trim()
    )
    .filter((s) => s.length >= 2);
  return lines.slice(0, 12);
}

export function parseBrainDumpText(
  rawText: string,
  existingTasks: Task[],
  settings: Pick<UserSetting, 'workStartHour' | 'workEndHour' | 'energyPeak' | 'breakPreference' | 'dailyBriefingNote'>
): BrainDumpCandidate[] {
  const segments = splitRawBrainDump(rawText);
  if (segments.length === 0) return [];

  const cross = isCrossMidnightShift(settings.workStartHour, settings.workEndHour);
  const { focus } = getCadenceMinutes(settings.breakPreference);
  const golden = getGoldenHourRange(settings.energyPeak, settings.workStartHour, settings.workEndHour);
  const restWindows = parseRestWindows(settings.dailyBriefingNote, settings.workStartHour, settings.workEndHour);
  const startMin = parseMinutes(settings.workStartHour) ?? 540;

  const occupied: Array<[number, number]> = [
    ...restWindows.map((r): [number, number] => [r.start, r.end]),
    ...existingTasks
      .filter((t) => !t.isCompleted)
      .map((t) => toShiftRelativeMinutes(t.dueTime, settings.workStartHour, settings.workEndHour))
      .filter((m): m is number => m !== null)
      .map((m): [number, number] => [m, m + focus]),
  ];

  const results: BrainDumpCandidate[] = [];
  let inheritedTime: string | null = null;
  for (let idx = 0; idx < segments.length; idx += 1) {
    const seg = segments[idx];
    const explicitTime = extractExplicitTime(seg);
    if (explicitTime) inheritedTime = explicitTime;
    const dur = extractDuration(seg, focus);
    const priority = inferPriority(seg);
    const category = inferCategory(seg);
    const cleanTitle = seg
      .replace(/\b(?:lúc|vào|tầm|sáng|trưa|chiều|tối|đêm)?\s*([01]?\d|2[0-3])\s*[:hg]\s*([0-5]\d)?\b/gi, '')
      .replace(/\b\d{2,3}\s*(?:p|phút|min)\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim() || seg;

    let assignedTime: string;
    let conflictReason: string | null = null;
    let suggestedTime: string | null = null;

    if (explicitTime) {
      assignedTime = explicitTime;
      const check = checkScheduleConflict(explicitTime, existingTasks, settings);
      if (check.hasConflict) {
        conflictReason = check.reason;
        suggestedTime = check.suggestedTime;
      }
      const shiftM = toShiftRelativeMinutes(explicitTime, settings.workStartHour, settings.workEndHour);
      if (shiftM !== null) occupied.push([shiftM, shiftM + dur]);
    } else if (inheritedTime && idx > 0) {
      const baseMin = toShiftRelativeMinutes(inheritedTime, settings.workStartHour, settings.workEndHour) ?? startMin;
      assignedTime = findFreeShiftSlot(occupied, dur, settings.workStartHour, settings.workEndHour, baseMin);
      const shiftM = toShiftRelativeMinutes(assignedTime, settings.workStartHour, settings.workEndHour);
      if (shiftM !== null) occupied.push([shiftM, shiftM + dur]);
    } else {
      const preferred = priority === 'HIGH' ? golden.start : startMin;
      assignedTime = findFreeShiftSlot(occupied, dur, settings.workStartHour, settings.workEndHour, preferred);
      const shiftM = toShiftRelativeMinutes(assignedTime, settings.workStartHour, settings.workEndHour);
      if (shiftM !== null) occupied.push([shiftM, shiftM + dur]);
    }

    const finalMin = parseMinutes(assignedTime) ?? 0;
    const isNextDay = cross && finalMin < startMin;

    results.push({
      id: `bd-${idx}-${Date.now()}`,
      title: cleanTitle.slice(0, 120),
      scheduledTime: assignedTime,
      durationMinutes: dur,
      priority,
      category,
      isNextDay,
      conflictReason,
      suggestedTime,
    });
  }

  return results;
}
