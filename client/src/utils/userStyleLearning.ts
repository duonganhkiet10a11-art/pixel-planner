import type { TaskCategory, UserSetting } from '../types/models';
import { isCrossMidnightShift } from './timeScheduleUtils';

const STYLE_STORAGE_KEY = 'pp_user_style_profile_v1';

interface StoredStyleStats {
  completedCount: number;
  categoryCounts: Partial<Record<TaskCategory, number>>;
  lastShift: 'DAY' | 'NIGHT';
  updatedAt: string;
}

function trimToMaxWords(text: string, maxWords = 140): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ');
}

function readStats(): StoredStyleStats {
  if (typeof window === 'undefined') {
    return { completedCount: 0, categoryCounts: {}, lastShift: 'DAY', updatedAt: '' };
  }
  try {
    const raw = window.localStorage.getItem(STYLE_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredStyleStats;
  } catch { /* ignore */ }
  return { completedCount: 0, categoryCounts: {}, lastShift: 'DAY', updatedAt: '' };
}

export function recordUserStyleSignal(
  category: TaskCategory | undefined,
  completed: boolean,
  settings: Pick<UserSetting, 'workStartHour' | 'workEndHour'>
): void {
  if (typeof window === 'undefined') return;
  try {
    const stats = readStats();
    if (completed) stats.completedCount += 1;
    if (category) stats.categoryCounts[category] = (stats.categoryCounts[category] ?? 0) + 1;
    stats.lastShift = isCrossMidnightShift(settings.workStartHour, settings.workEndHour) ? 'NIGHT' : 'DAY';
    stats.updatedAt = new Date().toISOString();
    window.localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(stats));
  } catch { /* ignore */ }
}

export function getCompactStyleProfile(settings: UserSetting): string {
  const stats = readStats();
  const topCats = Object.entries(stats.categoryCounts)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 2)
    .map(([k]) => k);

  const shiftDesc = isCrossMidnightShift(settings.workStartHour, settings.workEndHour)
    ? `Ca Đêm ${settings.workStartHour}–${settings.workEndHour}`
    : `Ca Ngày ${settings.workStartHour}–${settings.workEndHour}`;

  const summary = [
    `Xưng hô: ${settings.userAddressing || 'Mình – Bạn'}`,
    `Giọng: ${settings.companionPersona || 'Điềm tĩnh'}`,
    `Nhịp: ${shiftDesc}`,
    `Nhịp nghỉ: ${settings.breakPreference}`,
    topCats.length > 0 ? `Nhóm việc hay làm: ${topCats.join(', ')}` : '',
    stats.completedCount > 0 ? `Đã chốt ${stats.completedCount} việc` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return trimToMaxWords(summary, 140);
}
