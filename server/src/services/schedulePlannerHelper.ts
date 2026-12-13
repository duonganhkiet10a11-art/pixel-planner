import { fromMinutes, type UserProfileContext } from './professionRegistry';

export function parseBlockedRanges(note?: string | null): {
  blocked: Array<[number, number]>;
  hardCutoff?: number;
} {
  const blocked: Array<[number, number]> = [];
  if (note) {
    const rangeRe = /(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:[-–—~]|đến|tới)\s*(\d{1,2})\s*[hg:]\s*(\d{2})?/gi;
    for (const m of note.matchAll(rangeRe)) {
      const s = Number(m[1]) * 60 + Number(m[2] ?? 0);
      const rawE = Number(m[3]) * 60 + Number(m[4] ?? 0);
      const e = rawE < s ? rawE + 1440 : rawE;
      if (e > s && s >= 0 && e <= 48 * 60) blocked.push([s, e]);
    }
    const cutoffRe =
      /(?:sau|từ)\s+(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:trở đi|không|ngừng|hạn chế)(?!\s*(?:[-–—~]|đến|tới))|(?:không|ngừng|hạn chế)[^.\n,;]{0,24}?(?:sau|từ)\s+(\d{1,2})\s*[hg:]\s*(\d{2})?(?!\s*(?:[-–—~]|đến|tới))/i;
    const cutoffMatch = note.match(cutoffRe);
    const ch = cutoffMatch?.[1] ?? cutoffMatch?.[3];
    const cm = cutoffMatch?.[2] ?? cutoffMatch?.[4];
    const hardCutoff = ch ? Number(ch) * 60 + Number(cm ?? 0) : undefined;
    if (hardCutoff !== undefined && hardCutoff >= 0 && hardCutoff < 24 * 60) {
      blocked.push([hardCutoff, 24 * 60]);
    }
    if (blocked.length === 0) blocked.push([12 * 60, 13 * 60 + 30]);
    blocked.sort((a, b) => a[0] - b[0]);
    return { blocked, hardCutoff };
  }
  blocked.push([12 * 60, 13 * 60 + 30]);
  return { blocked };
}

export function resolveCadence(
  profile: UserProfileContext,
  defaultBlock: number,
  defaultBreak: number
): { block: number; gap: number } {
  let block = defaultBlock;
  let gap = defaultBreak;
  if (profile.breakPreference === 'POMODORO_25_5') {
    block = 25;
    gap = 5;
  } else if (profile.breakPreference === 'DEEP_50_10') {
    block = 50;
    gap = 10;
  }
  if (profile.planningStyle === 'GENTLE_REMINDER') gap += 15;
  return { block, gap };
}

function overlapsRange(pos: number, dur: number, ranges: Array<[number, number]>): number | null {
  for (const [rStart, rEnd] of ranges) {
    if (pos < rEnd && pos + dur > rStart) return rEnd;
  }
  return null;
}

export function findFreeTimeSlot(
  cursor: number,
  block: number,
  blocked: Array<[number, number]>,
  occupied: Array<[number, number]> = [],
  gap = 10,
  wrapMin?: number,
  endLimit?: number
): number {
  let pos = Math.max(0, cursor);
  const combined = [...blocked, ...occupied].sort((a, b) => a[0] - b[0]);
  for (let guard = 0; guard < 72; guard += 1) {
    const jumpTo = overlapsRange(pos, block, combined);
    if (jumpTo === null) {
      if (endLimit !== undefined && wrapMin !== undefined && pos + block > endLimit && wrapMin < cursor) {
        pos = wrapMin;
        wrapMin = undefined;
        continue;
      }
      break;
    }
    const hitOccupied = occupied.some(([, e]) => e === jumpTo);
    pos = hitOccupied ? jumpTo + gap : jumpTo;
  }
  const cap = endLimit !== undefined && endLimit > 1440 ? endLimit : 23 * 60 + 45;
  return Math.min(cap, pos);
}

export function getEnergyPeakWindow(
  energyPeak: string | null | undefined,
  startMin: number,
  endMin: number
): [number, number] {
  const ranges: Record<string, [number, number]> = {
    MORNING: [480, 720],
    AFTERNOON: [780, 1050],
    EVENING: [1050, 1320],
    NIGHT_OWL: [1200, 1410],
  };
  const [rawS, rawE] = ranges[energyPeak || 'MORNING'] ?? ranges.MORNING;
  const s = Math.max(startMin, rawS);
  const e = Math.min(endMin, rawE);
  return e > s + 30 ? [s, e] : [startMin, endMin];
}

export function inferTaskDuration(
  title: string,
  description: string | null | undefined,
  defaultBlock: number,
  explicitMin?: unknown
): number {
  const num = Number(explicitMin);
  if (Number.isFinite(num) && num >= 15 && num <= 360) return Math.round(num);
  const text = `${title} ${description ?? ''}`;
  const rangeMatch = text.match(/(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:[-–—~]|đến|tới)\s*(\d{1,2})\s*[hg:]\s*(\d{2})?/i);
  if (rangeMatch) {
    const s = Number(rangeMatch[1]) * 60 + Number(rangeMatch[2] ?? 0);
    const e = Number(rangeMatch[3]) * 60 + Number(rangeMatch[4] ?? 0);
    const dur = e >= s ? e - s : 1440 - s + e;
    if (dur >= 15 && dur <= 360) return dur;
  }
  const minMatch = text.match(/\b(\d{2,3})\s*(?:phút|mins?|p)\b/i);
  if (minMatch) return Math.min(240, Math.max(15, Number(minMatch[1])));
  return defaultBlock;
}

export function resolveEnergyCursor(
  priority: string,
  peakStart: number,
  peakEnd: number,
  startMin: number,
  endMin: number,
  block: number
): number {
  if (priority === 'HIGH') return peakStart;
  if (priority === 'LOW') {
    if (peakStart - startMin >= block) return startMin;
    if (endMin - peakEnd >= block) return peakEnd;
  }
  return startMin;
}

export function computeAvailableMinutes(
  startMin: number,
  endMin: number,
  blocked: Array<[number, number]>,
  occupied: Array<[number, number]>
): number {
  let free = Math.max(0, endMin - startMin);
  for (const [s, e] of [...blocked, ...occupied]) {
    const os = Math.max(startMin, s);
    const oe = Math.min(endMin, e);
    if (oe > os) free -= oe - os;
  }
  return Math.max(0, free);
}

export function buildOverloadWarning(
  taskCount: number,
  baseBlock: number,
  availableMin: number,
  startMin = 510,
  endMin = 1080
): { overloaded: boolean; warning: string } {
  const requiredMin = taskCount * baseBlock;
  if (requiredMin <= availableMin || availableMin <= 0) {
    return { overloaded: false, warning: '' };
  }
  const reqH = (requiredMin / 60).toFixed(1);
  const availH = (availableMin / 60).toFixed(1);
  return {
    overloaded: true,
    warning: ` ⚠️ Cảnh báo quá tải: cần ~${reqH}h cho ${taskCount} việc nhưng quỹ giờ trống chỉ còn ${availH}h (khung ${fromMinutes(startMin)}–${fromMinutes(endMin)}). Đề xuất giữ việc HIGH và dời bớt việc nhẹ sang ngày mai.`,
  };
}
