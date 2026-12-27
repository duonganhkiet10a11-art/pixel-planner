import { buildVietnamReminderDate, getVietnamToday, prisma } from '../lib/prisma';
import { capturePreviousSnapshot } from './agentSnapshot';
import { fromMinutes, getProfessionMeta, toMinutes, type UserProfileContext } from './professionRegistry';
import { findFreeTimeSlot, inferTaskDuration, parseBlockedRanges, resolveCadence } from './schedulePlannerHelper';

function getVietnamNowInfo(): { today: string; nowMinutes: number; nowMs: number } {
  const now = new Date();
  const today = getVietnamToday();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? '9') % 24;
  const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return { today, nowMinutes: hh * 60 + mm, nowMs: now.getTime() };
}

function addDays(yyyyMmDd: string, delta: number): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + delta));
  return dt.toISOString().slice(0, 10);
}

function ceilTo15(mins: number): number {
  return Math.ceil(mins / 15) * 15;
}

export interface OverdueRescueResult {
  rescheduledCount: number;
  movedTodayCount: number;
  movedTomorrowCount: number;
  tasks: Awaited<ReturnType<typeof prisma.task.findMany>>;
}

/**
 * Reschedules all unfinished tasks whose end time is strictly before `now` (Asia/Ho_Chi_Minh)
 * into free slots remaining today, spilling smoothly to tomorrow inside a single Prisma $transaction.
 */
export async function rescueOverdueTasks(ownerUid: string): Promise<OverdueRescueResult> {
  const { today, nowMinutes } = getVietnamNowInfo();
  const tomorrow = addDays(today, 1);

  const [setting, allPending] = await Promise.all([
    prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    prisma.task.findMany({
      where: {
        ownerUid,
        isCompleted: false,
        dueDate: { lte: today },
      },
      orderBy: [{ dueDate: 'asc' }, { orderIndex: 'asc' }, { createdAt: 'asc' }],
    }),
  ]);

  const profile: UserProfileContext = {
    profession: setting.profession,
    customRoleTitle: setting.customRoleTitle,
    energyPeak: setting.energyPeak,
    breakPreference: setting.breakPreference,
    planningStyle: setting.planningStyle,
    dailyBriefingNote: setting.dailyBriefingNote,
    workStartHour: setting.workStartHour,
    workEndHour: setting.workEndHour,
  };

  const meta = getProfessionMeta(profile);
  const { block: baseBlock, gap: baseGap } = resolveCadence(profile, meta.defaultBlockMinutes, meta.defaultBreakMinutes);
  const workStartMin = toMinutes(setting.workStartHour || meta.defaultWorkStartHour);
  const rawWorkEndMin = toMinutes(setting.workEndHour || meta.defaultWorkEndHour);
  const crossMidnight = rawWorkEndMin < workStartMin;
  const effectiveEndToday = crossMidnight ? 23 * 60 + 45 : Math.max(workStartMin + 60, rawWorkEndMin);
  const { blocked, hardCutoff } = parseBlockedRanges(setting.dailyBriefingNote);
  const cappedEndToday = hardCutoff && hardCutoff > workStartMin + 45 ? Math.min(effectiveEndToday, hardCutoff) : effectiveEndToday;

  const overdue = allPending.filter((t) => {
    if (t.dueDate < today) return true;
    if (!t.dueTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime)) return false;
    const startMin = toMinutes(t.dueTime);
    const dur = inferTaskDuration(t.title, t.description, baseBlock);
    return startMin + dur < nowMinutes;
  });

  if (overdue.length === 0) {
    return { rescheduledCount: 0, movedTodayCount: 0, movedTomorrowCount: 0, tasks: [] };
  }

  await capturePreviousSnapshot(`overdue-rescue:${today}`);

  const overdueIds = new Set(overdue.map((t) => t.id));
  const tomorrowExisting = await prisma.task.findMany({
    where: { ownerUid, dueDate: tomorrow, isCompleted: false },
    select: { title: true, description: true, dueTime: true },
  });

  const occupiedToday: Array<[number, number]> = allPending
    .filter((t) => !overdueIds.has(t.id) && t.dueDate === today && t.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime))
    .map((t) => {
      const s = toMinutes(t.dueTime!);
      return [s, s + inferTaskDuration(t.title, t.description, baseBlock)] as [number, number];
    });

  const occupiedTomorrow: Array<[number, number]> = tomorrowExisting
    .filter((t) => t.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime))
    .map((t) => {
      const s = toMinutes(t.dueTime!);
      return [s, s + inferTaskDuration(t.title, t.description, baseBlock)] as [number, number];
    });

  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const sorted = [...overdue].sort((a, b) => (weight[b.priority] ?? 2) - (weight[a.priority] ?? 2) || a.orderIndex - b.orderIndex);

  let cursorToday = ceilTo15(Math.max(workStartMin, nowMinutes + 10));
  let cursorTomorrow = workStartMin;
  let movedTodayCount = 0;
  let movedTomorrowCount = 0;

  const updates: Array<{ id: string; dueDate: string; dueTime: string; reminderAt: Date | null }> = [];
  for (const task of sorted) {
    const dur = inferTaskDuration(task.title, task.description, baseBlock);
    const candidateToday = findFreeTimeSlot(cursorToday, dur, blocked, occupiedToday, baseGap, undefined, cappedEndToday);
    if (candidateToday + dur <= cappedEndToday) {
      const dueTime = fromMinutes(candidateToday);
      updates.push({
        id: task.id,
        dueDate: today,
        dueTime,
        reminderAt: buildVietnamReminderDate(today, dueTime),
      });
      occupiedToday.push([candidateToday, candidateToday + dur]);
      cursorToday = candidateToday + dur + baseGap;
      movedTodayCount += 1;
    } else {
      const candidateTomorrow = findFreeTimeSlot(cursorTomorrow, dur, blocked, occupiedTomorrow, baseGap, undefined, effectiveEndToday);
      const safeSlot = Math.min(23 * 60 + 30, candidateTomorrow);
      const dueTime = fromMinutes(safeSlot);
      updates.push({
        id: task.id,
        dueDate: tomorrow,
        dueTime,
        reminderAt: buildVietnamReminderDate(tomorrow, dueTime),
      });
      occupiedTomorrow.push([safeSlot, safeSlot + dur]);
      cursorTomorrow = safeSlot + dur + baseGap;
      movedTomorrowCount += 1;
    }
  }

  const updatedTasks = await prisma.$transaction(
    updates.map((u) =>
      prisma.task.update({
        where: { id: u.id },
        data: {
          dueDate: u.dueDate,
          dueTime: u.dueTime,
          reminderAt: u.reminderAt,
          isNotified: false,
        },
      })
    )
  );

  return {
    rescheduledCount: updatedTasks.length,
    movedTodayCount,
    movedTomorrowCount,
    tasks: updatedTasks,
  };
}
