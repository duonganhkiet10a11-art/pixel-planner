import type { Task } from '@prisma/client';
import { buildVietnamReminderDate, getVietnamToday, prisma } from '../lib/prisma';
import { capturePreviousSnapshot, restoreLatestSnapshot } from './agentSnapshot';
import { scanAllowedWorkspaceTool } from './promptDefenseGuard';
import {
  fromMinutes,
  getProfessionMeta,
  inferProfessionTaskMeta,
  toMinutes,
  type TaskCategoryType,
  type TaskPriorityType,
  type UserProfileContext,
} from './professionRegistry';

export { capturePreviousSnapshot, restoreLatestSnapshot };

export interface ExecutedAction {
  tool: string;
  summary: string;
  affectedTaskIds: string[];
  details?: Record<string, unknown>;
}

export interface AgentTraceStep {
  step: number;
  phase: 'route' | 'llm' | 'tool' | 'fallback' | 'undo';
  detail: string;
  durationMs?: number;
}

export interface AgentExecutionContext {
  today: string;
  ownerUid?: string;
  userMessage?: string;
  profile: UserProfileContext;
  snapshotId: string | null;
  executedActions: ExecutedAction[];
}

export const AGENT_TOOL_DEFINITIONS = [
  { name: 'create_tasks', description: 'Tạo công việc mới với scheduledTime (HH:mm), dueDate (YYYY-MM-DD), durationMinutes, fixed, priority, labels.', parameters: { type: 'object', properties: { tasks: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, scheduledTime: { type: 'string' }, durationMinutes: { type: 'number' }, fixed: { type: 'boolean' }, priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] }, category: { type: 'string', enum: ['WORK', 'STUDY', 'HEALTH', 'PERSONAL'] }, labels: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } }, required: ['title'] } } }, required: ['tasks'] } },
  { name: 'reschedule_tasks', description: 'Time-blocking tự động hoặc dời công việc sang scheduledTime HH:mm.', parameters: { type: 'object', properties: { dueDate: { type: 'string' }, scheduledTime: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } } } } },
  { name: 'complete_tasks', description: 'Đánh dấu hoàn thành các công việc khớp ngữ nghĩa.', parameters: { type: 'object', properties: { query: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } } } },
  { name: 'delete_tasks', description: 'Xóa hoặc hủy các công việc khớp ngữ nghĩa.', parameters: { type: 'object', properties: { query: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } } } },
  { name: 'clear_completed', description: 'Dọn sạch toàn bộ công việc đã hoàn thành.', parameters: { type: 'object', properties: { dueDate: { type: 'string' } } } },
  { name: 'scan_allowed_workspace', description: 'Đọc danh sách tệp trong thư mục AllowedWorkspacePath hợp lệ.', parameters: { type: 'object', properties: { folderPath: { type: 'string' } }, required: ['folderPath'] } },
] as const;

const foldText = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const isValidTime = (v?: string | null): v is string => Boolean(v && /^([01]\d|2[0-3]):([0-5]\d)$/.test(v));

function matchesTaskSemantic(task: Task, ids?: string[], titles?: string[], query?: string): boolean {
  if (ids?.includes(task.id)) return true;
  const hay = foldText(`${task.title} ${task.description ?? ''}`);
  const candidates = [...(titles ?? []), ...(query ? [query] : [])].map(foldText).filter(Boolean);
  return candidates.some((needle) => {
    if (hay.includes(needle) || needle.includes(foldText(task.title))) return true;
    const tokens = needle.split(/\s+/).filter((w) => w.length >= 2);
    return tokens.length > 0 && tokens.filter((t) => hay.includes(t)).length >= Math.max(1, Math.ceil(tokens.length * 0.6));
  });
}

import {
  buildOverloadWarning,
  computeAvailableMinutes,
  findFreeTimeSlot,
  getEnergyPeakWindow,
  inferTaskDuration,
  parseBlockedRanges,
  resolveCadence,
  resolveEnergyCursor,
} from './schedulePlannerHelper';

async function ensureSnapshot(ctx: AgentExecutionContext, label: string): Promise<void> {
  if (!ctx.snapshotId) ctx.snapshotId = await capturePreviousSnapshot(label);
}

/** Context-aware Time-blocking using energyPeak, breakPreference, planningStyle, and dailyBriefingNote. */
export async function runTimeBlockSchedule(
  ctx: AgentExecutionContext,
  args: { dueDate?: string; scheduledTime?: string; titles?: string[]; taskIds?: string[] }
): Promise<ExecutedAction> {
  const ownerUid = ctx.ownerUid || 'local-guest';
  const targetDate = args.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(args.dueDate) ? args.dueDate : ctx.today;
  const meta = getProfessionMeta(ctx.profile);
  const startMin = toMinutes(ctx.profile.workStartHour || meta.defaultWorkStartHour);
  const parsedEnd = toMinutes(ctx.profile.workEndHour || meta.defaultWorkEndHour);
  const crossMidnight = parsedEnd < startMin;
  const toShiftMin = (hhmm: string) => {
    const m = toMinutes(hhmm);
    return crossMidnight && m < startMin && m <= parsedEnd + 60 ? m + 1440 : m;
  };
  const shiftDateForMinutes = (baseDate: string, absMin: number) => {
    if (absMin < 1440) return baseDate;
    const [ty, tm, td] = baseDate.split('-').map(Number);
    return new Date(Date.UTC(ty, tm - 1, td + 1)).toISOString().slice(0, 10);
  };
  const rawEnd = parsedEnd > startMin ? parsedEnd : crossMidnight ? parsedEnd + 1440 : startMin + 60;
  const { blocked, hardCutoff } = parseBlockedRanges(ctx.profile.dailyBriefingNote);
  const endMin = hardCutoff && hardCutoff > startMin + 45 ? Math.min(rawEnd, hardCutoff) : rawEnd;

  const pending = await prisma.task.findMany({ where: { ownerUid, dueDate: targetDate, isCompleted: false }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
  const candidates = args.taskIds?.length || args.titles?.length ? pending.filter((t) => matchesTaskSemantic(t, args.taskIds, args.titles)) : pending;
  if (candidates.length === 0) return { tool: 'reschedule_tasks', summary: 'Không có công việc chờ nào cần chia lịch.', affectedTaskIds: [] };

  await ensureSnapshot(ctx, `reschedule:${targetDate}`);
  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const sorted = [...candidates].sort((a, b) => ((weight[b.priority] ?? 2) - (weight[a.priority] ?? 2)) || a.orderIndex - b.orderIndex);
  const toSchedule = sorted;

  const { block: baseBlock, gap: baseGap } = resolveCadence(ctx.profile, meta.defaultBlockMinutes, meta.defaultBreakMinutes);
  const candidateIds = new Set(toSchedule.map((c) => c.id));
  const fixedOccupied: Array<[number, number]> = pending
    .filter((t) => !candidateIds.has(t.id) && isValidTime(t.dueTime))
    .map((t) => {
      const s = toShiftMin(t.dueTime!);
      return [s, s + inferTaskDuration(t.title, t.description, baseBlock)] as [number, number];
    });

  const availMin = computeAvailableMinutes(startMin, endMin, blocked, fixedOccupied);
  const { overloaded, warning: overloadMsg } = buildOverloadWarning(toSchedule.length, baseBlock, availMin, startMin, endMin);

  const span = Math.max(30, endMin - startMin);
  let block = baseBlock;
  let gap = baseGap;
  if (toSchedule.length * block + (toSchedule.length - 1) * gap > span) {
    gap = toSchedule.length * block <= span ? Math.floor((span - toSchedule.length * block) / Math.max(1, toSchedule.length - 1)) : 0;
    if (toSchedule.length * block > span) block = Math.max(15, Math.floor(span / toSchedule.length));
  }

  const [peakStart, peakEnd] = getEnergyPeakWindow(ctx.profile.energyPeak, startMin, endMin);
  const explicitTargetMin = isValidTime(args.scheduledTime) ? toMinutes(args.scheduledTime) : null;
  const slots: Array<{ id: string; title: string; dueTime: string }> = [];
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < toSchedule.length; i += 1) {
      const taskDur = inferTaskDuration(toSchedule[i].title, toSchedule[i].description, block);
      const startHint = explicitTargetMin !== null ? explicitTargetMin : resolveEnergyCursor(toSchedule[i].priority, peakStart, peakEnd, startMin, endMin, taskDur);
      const slot = findFreeTimeSlot(startHint, taskDur, blocked, fixedOccupied, gap, startMin, endMin);
      const dueTime = fromMinutes(slot);
      const reminderDate = shiftDateForMinutes(targetDate, slot);
      await tx.task.update({ where: { id: toSchedule[i].id }, data: { dueTime, reminderAt: buildVietnamReminderDate(reminderDate, dueTime), orderIndex: i } });
      fixedOccupied.push([slot, slot + taskDur]);
      slots.push({ id: toSchedule[i].id, title: toSchedule[i].title, dueTime });
    }
  });
  const action: ExecutedAction = { tool: 'reschedule_tasks', summary: `Đã xếp ${slots.length} việc (${ctx.profile.planningStyle || 'STRICT_TIMEBLOCK'}) theo giờ vàng ${ctx.profile.energyPeak || 'MORNING'} trong khung ${fromMinutes(startMin)}–${fromMinutes(endMin)}.${overloadMsg}`, affectedTaskIds: slots.map((s) => s.id), details: { slots, overloaded } };
  ctx.executedActions.push(action);
  return action;
}

export async function executeAgentTool(name: string, rawArgs: Record<string, unknown>, ctx: AgentExecutionContext): Promise<ExecutedAction> {
  if (name === 'reschedule_tasks') return runTimeBlockSchedule(ctx, rawArgs as { dueDate?: string; titles?: string[]; taskIds?: string[] });

  if (name === 'create_tasks') {
    const items = Array.isArray(rawArgs.tasks) ? (rawArgs.tasks as Array<Record<string, unknown>>) : [];
    if (items.length === 0) return { tool: 'create_tasks', summary: 'Không có task hợp lệ để tạo.', affectedTaskIds: [] };
    await ensureSnapshot(ctx, 'create_tasks');

    const ownerUid = ctx.ownerUid || 'local-guest';
    const meta = getProfessionMeta(ctx.profile);
    const startMin = toMinutes(ctx.profile.workStartHour || meta.defaultWorkStartHour);
    const parsedEnd = toMinutes(ctx.profile.workEndHour || meta.defaultWorkEndHour);
    const crossMidnight = parsedEnd < startMin;
    const toShiftMin = (hhmm: string) => {
      const m = toMinutes(hhmm);
      return crossMidnight && m < startMin && m <= parsedEnd + 60 ? m + 1440 : m;
    };
    const shiftDateForMinutes = (baseDate: string, absMin: number) => {
      if (absMin < 1440) return baseDate;
      const [ty, tm, td] = baseDate.split('-').map(Number);
      return new Date(Date.UTC(ty, tm - 1, td + 1)).toISOString().slice(0, 10);
    };
    const endMin = parsedEnd > startMin ? parsedEnd : crossMidnight ? parsedEnd + 1440 : startMin + 60;
    const hasTimeOverlap = (s1: number, e1: number, s2: number, e2: number) => s1 < e2 && e1 > s2;
    const { blocked } = parseBlockedRanges(ctx.profile.dailyBriefingNote);
    const { block, gap } = resolveCadence(ctx.profile, meta.defaultBlockMinutes, meta.defaultBreakMinutes);
    const safeGap = Math.max(10, gap);
    const [peakStart, peakEnd] = getEnergyPeakWindow(ctx.profile.energyPeak, startMin, endMin);
    const dateState = new Map<string, { existing: Task[]; occupied: Array<[number, number]>; maxOrder: number; availMin: number }>();
    const getDateState = async (d: string) => {
      const cached = dateState.get(d);
      if (cached) return cached;
      const existing = await prisma.task.findMany({ where: { ownerUid, dueDate: d, isCompleted: false }, orderBy: [{ orderIndex: 'asc' }] });
      const occupied: Array<[number, number]> = existing
        .filter((t) => isValidTime(t.dueTime))
        .map((t) => { const s = toShiftMin(t.dueTime!); return [s, s + inferTaskDuration(t.title, t.description, block)] as [number, number]; });
      const availMin = computeAvailableMinutes(startMin, endMin, blocked, []);
      const st = { existing, occupied, maxOrder: existing.reduce((m, t) => Math.max(m, t.orderIndex), -1), availMin };
      dateState.set(d, st);
      return st;
    };

    const createdIds: string[] = [];
    const createdTaskRecords: Task[] = [];
    const createdTitles: string[] = [];
    const movedTitles: string[] = [];
    const shiftedSummaries: string[] = [];
    for (const item of items) {
      const title = String(item.title ?? '').trim();
      if (!title) continue;
      const inferred = inferProfessionTaskMeta(title, ctx.profile);
      const msgSaysDayAfterTomorrow = Boolean(
        ctx.userMessage && /\b(ngày\s+mốt|sáng\s+mốt|chiều\s+mốt|tối\s+mốt|mốt)\b/i.test(ctx.userMessage) && !/hôm nay/i.test(ctx.userMessage)
      );
      const msgSaysTomorrow = Boolean(
        !msgSaysDayAfterTomorrow &&
        ctx.userMessage &&
        /\b(ngày\s+mai|chiều\s+mai|sáng\s+mai|trưa\s+mai|tối\s+mai|mai)\b/i.test(ctx.userMessage) &&
        !/hôm nay/i.test(ctx.userMessage)
      );
      const [ty, tm, td] = ctx.today.split('-').map(Number);
      const tomorrowStr = new Date(Date.UTC(ty, tm - 1, td + 1)).toISOString().slice(0, 10);
      const dayAfterStr = new Date(Date.UTC(ty, tm - 1, td + 2)).toISOString().slice(0, 10);
      const explicitDate = typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? item.dueDate : undefined;
      const dueDate =
        explicitDate && explicitDate !== ctx.today
          ? explicitDate
          : msgSaysDayAfterTomorrow
            ? dayAfterStr
            : msgSaysTomorrow
              ? tomorrowStr
              : explicitDate ?? ctx.today;
      const st = await getDateState(dueDate);
      const rawTime = String(item.scheduledTime ?? item.dueTime ?? '').trim();
      const hasFixedTime = isValidTime(rawTime);
      const taskDur = inferTaskDuration(title, typeof item.description === 'string' ? item.description : null, block, item.durationMinutes);
      const priority = (['LOW', 'MEDIUM', 'HIGH'].includes(String(item.priority)) ? String(item.priority) : inferred.priority) as TaskPriorityType;
      const isReschedule = item.action === 'reschedule';
      const existingMatch = isReschedule ? st.existing.find((t) => matchesTaskSemantic(t, undefined, [title])) : undefined;

      let slotMin: number;
      if (hasFixedTime && (Boolean(item.fixed) || isReschedule || /họp|meeting|hẹn|khám|hội chẩn|chốt|ca trực|đột xuất/i.test(title))) {
        slotMin = toShiftMin(rawTime);
        const colliding = st.existing.filter((t) => {
          if (t.id === existingMatch?.id || !isValidTime(t.dueTime)) return false;
          const s2 = toShiftMin(t.dueTime!);
          return hasTimeOverlap(slotMin, slotMin + taskDur, s2, s2 + inferTaskDuration(t.title, t.description, block));
        });
        st.occupied = st.occupied.filter(([s]) => !colliding.some((c) => toShiftMin(c.dueTime!) === s));
        st.occupied.push([slotMin, slotMin + taskDur]);
        for (const col of colliding) {
          const colDur = inferTaskDuration(col.title, col.description, block);
          const nextMin = findFreeTimeSlot(slotMin + taskDur + safeGap, colDur, blocked, st.occupied, safeGap, startMin, endMin);
          const nextTime = fromMinutes(nextMin);
          const nextRemDate = shiftDateForMinutes(dueDate, nextMin);
          await prisma.task.update({ where: { id: col.id }, data: { dueTime: nextTime, reminderAt: buildVietnamReminderDate(nextRemDate, nextTime) } });
          col.dueTime = nextTime;
          st.occupied.push([nextMin, nextMin + colDur]);
          shiftedSummaries.push(`${col.title}→${nextTime}`);
        }
      } else if (hasFixedTime) {
        const hint = toShiftMin(rawTime);
        const collides = st.occupied.some(([s, e]) => hasTimeOverlap(hint, hint + taskDur, s, e));
        slotMin = collides ? findFreeTimeSlot(hint + safeGap, taskDur, blocked, st.occupied, safeGap, startMin, endMin) : hint;
        st.occupied.push([slotMin, slotMin + taskDur]);
      } else {
        const hint = resolveEnergyCursor(priority, peakStart, peakEnd, startMin, endMin, taskDur);
        slotMin = findFreeTimeSlot(hint, taskDur, blocked, st.occupied, safeGap, startMin, endMin);
        st.occupied.push([slotMin, slotMin + taskDur]);
      }

      const dueTime = fromMinutes(slotMin);
      const effectiveDate = shiftDateForMinutes(dueDate, slotMin);
      const labels = Array.isArray(item.labels) && item.labels.length > 0 ? item.labels.map(String) : inferred.labels;
      const durTag = taskDur !== block ? ` [${taskDur}p]` : '';
      const description = typeof item.description === 'string' && item.description.trim() ? `${item.description.trim()}${durTag} [${labels.join(' · ')}]` : `${durTag ? `${durTag.trim()} ` : ''}[${labels.join(' · ')}]`;
      const category = (['WORK', 'STUDY', 'HEALTH', 'PERSONAL'].includes(String(item.category)) ? String(item.category) : inferred.category) as TaskCategoryType;
      if (existingMatch) {
        const updated = await prisma.task.update({ where: { id: existingMatch.id }, data: { dueDate: effectiveDate, dueTime, reminderAt: buildVietnamReminderDate(effectiveDate, dueTime), priority } });
        existingMatch.dueTime = dueTime;
        createdIds.push(updated.id);
        createdTaskRecords.push(updated);
        movedTitles.push(`${updated.title}→${dueTime}`);
      } else {
        st.maxOrder += 1;
        const task = await prisma.task.create({ data: { ownerUid, title, description, category, priority, dueDate: effectiveDate, dueTime, reminderAt: buildVietnamReminderDate(effectiveDate, dueTime), orderIndex: st.maxOrder } });
        st.existing.push(task);
        createdIds.push(task.id);
        createdTaskRecords.push(task);
        createdTitles.push(`${task.title} (${dueTime})`);
      }
    }
    const todaySt = dateState.get(ctx.today);
    const overloadNote = todaySt ? buildOverloadWarning(todaySt.existing.length, block, todaySt.availMin, startMin, endMin).warning : '';
    const partsSummary = [
      createdTitles.length ? `Đã tạo ${createdTitles.length} việc [${meta.label}]: ${createdTitles.join(', ')}.` : '',
      movedTitles.length ? `Đã dời: ${movedTitles.join(', ')}.` : '',
      shiftedSummaries.length ? `Đã tự dời việc trùng: ${shiftedSummaries.join(', ')}.` : '',
      overloadNote,
    ].filter(Boolean).join(' ');
    const action: ExecutedAction = {
      tool: 'create_tasks',
      summary: partsSummary || `Đã cập nhật ${createdIds.length} việc.`,
      affectedTaskIds: createdIds,
      details: { createdTasks: createdTaskRecords },
    };
    ctx.executedActions.push(action);
    return action;
  }

  if (name === 'complete_tasks' || name === 'delete_tasks') {
    const ownerUid = ctx.ownerUid || 'local-guest';
    const args = rawArgs as { query?: string; titles?: string[]; taskIds?: string[]; dueDate?: string };
    const pool = await prisma.task.findMany({ where: { ownerUid, ...(args.dueDate ? { dueDate: args.dueDate } : {}), ...(name === 'complete_tasks' ? { isCompleted: false } : {}) } });
    const matched = pool.filter((t) => matchesTaskSemantic(t, args.taskIds, args.titles, args.query));
    if (matched.length === 0) return { tool: name, summary: 'Không tìm thấy công việc khớp yêu cầu.', affectedTaskIds: [] };
    await ensureSnapshot(ctx, name);
    const ids = matched.map((t) => t.id);
    if (name === 'complete_tasks') await prisma.task.updateMany({ where: { id: { in: ids }, ownerUid }, data: { isCompleted: true, completedAt: new Date() } });
    else await prisma.task.deleteMany({ where: { id: { in: ids }, ownerUid } });
    const action: ExecutedAction = { tool: name, summary: `${name === 'complete_tasks' ? 'Đã hoàn thành' : 'Đã xóa'} ${ids.length} việc: ${matched.map((m) => m.title).join(', ')}`, affectedTaskIds: ids };
    ctx.executedActions.push(action);
    return action;
  }
  if (name === 'clear_completed') {
    const ownerUid = ctx.ownerUid || 'local-guest';
    const dueDate = typeof rawArgs.dueDate === 'string' ? rawArgs.dueDate : undefined;
    const completed = await prisma.task.findMany({ where: { ownerUid, isCompleted: true, ...(dueDate ? { dueDate } : {}) } });
    if (completed.length === 0) return { tool: 'clear_completed', summary: 'Không có việc đã hoàn thành để dọn.', affectedTaskIds: [] };
    await ensureSnapshot(ctx, 'clear_completed');
    const ids = completed.map((t) => t.id);
    await prisma.task.deleteMany({ where: { id: { in: ids }, ownerUid } });
    const action: ExecutedAction = { tool: 'clear_completed', summary: `Đã dọn sạch ${ids.length} việc đã hoàn thành.`, affectedTaskIds: ids };
    ctx.executedActions.push(action);
    return action;
  }
  if (name === 'scan_allowed_workspace') return scanAllowedWorkspaceTool(rawArgs);
  return { tool: name, summary: `Unknown tool: ${name}`, affectedTaskIds: [] };
}
export const getTodayDate = () => getVietnamToday();
