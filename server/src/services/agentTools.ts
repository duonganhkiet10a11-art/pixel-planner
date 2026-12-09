import type { Task } from '@prisma/client';
import { buildVietnamReminderDate, getVietnamToday, prisma } from '../lib/prisma';
import { capturePreviousSnapshot, restoreLatestSnapshot } from './agentSnapshot';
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
  profile: UserProfileContext;
  snapshotId: string | null;
  executedActions: ExecutedAction[];
}

export const AGENT_TOOL_DEFINITIONS = [
  {
    name: 'create_tasks',
    description: 'Tạo nhiều công việc từ câu lệnh tự nhiên, tự gán scheduledTime, ưu tiên và nhãn theo ngành.',
    parameters: {
      type: 'object',
      properties: {
        tasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              description: { type: 'string' },
              scheduledTime: { type: 'string' },
              priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] },
              category: { type: 'string', enum: ['WORK', 'STUDY', 'HEALTH', 'PERSONAL'] },
              labels: { type: 'array', items: { type: 'string' } },
              dueDate: { type: 'string' },
            },
            required: ['title'],
          },
        },
      },
      required: ['tasks'],
    },
  },
  {
    name: 'reschedule_tasks',
    description: 'Time-blocking tự động theo energyPeak, breakPreference, planningStyle và dailyBriefingNote.',
    parameters: { type: 'object', properties: { dueDate: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } } } },
  },
  {
    name: 'complete_tasks',
    description: 'Đánh dấu hoàn thành các công việc khớp ngữ nghĩa.',
    parameters: { type: 'object', properties: { query: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } } },
  },
  {
    name: 'delete_tasks',
    description: 'Xóa hoặc hủy các công việc khớp ngữ nghĩa.',
    parameters: { type: 'object', properties: { query: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } } },
  },
  {
    name: 'clear_completed',
    description: 'Dọn sạch toàn bộ công việc đã hoàn thành.',
    parameters: { type: 'object', properties: { dueDate: { type: 'string' } } },
  },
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

function parseBlockedRanges(note?: string | null): { blocked: Array<[number, number]>; hardCutoff?: number } {
  const blocked: Array<[number, number]> = [];
  if (!note) return { blocked };
  const rangeRe = /(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:[-–—~]|đến|tới)\s*(\d{1,2})\s*[hg:]\s*(\d{2})?/gi;
  for (const m of note.matchAll(rangeRe)) {
    const s = Number(m[1]) * 60 + Number(m[2] ?? 0);
    const e = Number(m[3]) * 60 + Number(m[4] ?? 0);
    if (e > s && s >= 0 && e <= 24 * 60) blocked.push([s, e]);
  }
  const cutoffRe = /(?:sau|từ)\s+(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:trở đi|không|ngừng|nghỉ|hạn chế)|(?:không|ngừng|nghỉ)[^.\n,;]{0,24}?(?:sau|từ)\s+(\d{1,2})\s*[hg:]\s*(\d{2})?/i;
  const cutoffMatch = note.match(cutoffRe);
  const ch = cutoffMatch?.[1] ?? cutoffMatch?.[3];
  const cm = cutoffMatch?.[2] ?? cutoffMatch?.[4];
  const hardCutoff = ch ? Number(ch) * 60 + Number(cm ?? 0) : undefined;
  if (hardCutoff !== undefined && hardCutoff >= 0 && hardCutoff < 24 * 60) {
    blocked.push([hardCutoff, 24 * 60]);
  }
  blocked.sort((a, b) => a[0] - b[0]);
  return { blocked, hardCutoff };
}

function resolveCadence(profile: UserProfileContext, defaultBlock: number, defaultBreak: number): { block: number; gap: number } {
  let block = defaultBlock;
  let gap = defaultBreak;
  if (profile.breakPreference === 'POMODORO_25_5') { block = 25; gap = 5; }
  else if (profile.breakPreference === 'DEEP_50_10') { block = 50; gap = 10; }
  if (profile.planningStyle === 'GENTLE_REMINDER') gap += 15;
  return { block, gap };
}

function overlapsRange(pos: number, dur: number, ranges: Array<[number, number]>): number | null {
  for (const [rStart, rEnd] of ranges) {
    if (pos < rEnd && pos + dur > rStart) return rEnd;
  }
  return null;
}

function findFreeTimeSlot(
  cursor: number,
  block: number,
  blocked: Array<[number, number]>,
  occupied: Array<[number, number]> = [],
  gap = 10
): number {
  let pos = Math.max(0, cursor);
  const combined = [...blocked, ...occupied].sort((a, b) => a[0] - b[0]);
  for (let guard = 0; guard < 64; guard += 1) {
    const jumpTo = overlapsRange(pos, block, combined);
    if (jumpTo === null) break;
    const hitOccupied = occupied.some(([, e]) => e === jumpTo);
    pos = hitOccupied ? jumpTo + gap : jumpTo;
  }
  return Math.min(23 * 60 + 45, pos);
}

async function ensureSnapshot(ctx: AgentExecutionContext, label: string): Promise<void> {
  if (!ctx.snapshotId) ctx.snapshotId = await capturePreviousSnapshot(label);
}

/** Context-aware Time-blocking using energyPeak, breakPreference, planningStyle, and dailyBriefingNote. */
export async function runTimeBlockSchedule(
  ctx: AgentExecutionContext,
  args: { dueDate?: string; titles?: string[]; taskIds?: string[] }
): Promise<ExecutedAction> {
  const targetDate = args.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(args.dueDate) ? args.dueDate : ctx.today;
  const meta = getProfessionMeta(ctx.profile);
  const startMin = toMinutes(ctx.profile.workStartHour || meta.defaultWorkStartHour);
  const rawEnd = Math.max(startMin + 60, toMinutes(ctx.profile.workEndHour || meta.defaultWorkEndHour));
  const { blocked, hardCutoff } = parseBlockedRanges(ctx.profile.dailyBriefingNote);
  const endMin = hardCutoff && hardCutoff > startMin + 45 ? Math.min(rawEnd, hardCutoff) : rawEnd;

  const pending = await prisma.task.findMany({ where: { dueDate: targetDate, isCompleted: false }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
  const candidates = args.taskIds?.length || args.titles?.length ? pending.filter((t) => matchesTaskSemantic(t, args.taskIds, args.titles)) : pending;
  if (candidates.length === 0) return { tool: 'reschedule_tasks', summary: 'Không có công việc chờ nào cần chia lịch.', affectedTaskIds: [] };

  await ensureSnapshot(ctx, `reschedule:${targetDate}`);
  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const peakEvening = ctx.profile.energyPeak === 'EVENING' || ctx.profile.energyPeak === 'NIGHT_OWL';
  const sorted = [...candidates].sort((a, b) => {
    const diff = (weight[b.priority] ?? 2) - (weight[a.priority] ?? 2);
    return peakEvening ? -diff || a.orderIndex - b.orderIndex : diff || a.orderIndex - b.orderIndex;
  });
  const toSchedule = ctx.profile.planningStyle === 'TOP_3_PRIORITY' ? sorted.slice(0, 3) : sorted;

  const { block: baseBlock, gap: baseGap } = resolveCadence(ctx.profile, meta.defaultBlockMinutes, meta.defaultBreakMinutes);
  const span = Math.max(30, endMin - startMin);
  let block = baseBlock;
  let gap = baseGap;
  if (toSchedule.length * block + (toSchedule.length - 1) * gap > span) {
    gap = toSchedule.length * block <= span ? Math.floor((span - toSchedule.length * block) / Math.max(1, toSchedule.length - 1)) : 0;
    if (toSchedule.length * block > span) block = Math.max(15, Math.floor(span / toSchedule.length));
  }

  let cursor = ctx.profile.energyPeak === 'AFTERNOON' && endMin - startMin > 240 ? Math.max(startMin, 13 * 60) : startMin;
  const slots: Array<{ id: string; title: string; dueTime: string }> = [];
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < toSchedule.length; i += 1) {
      cursor = findFreeTimeSlot(cursor, block, blocked, [], gap);
      const dueTime = fromMinutes(cursor);
      await tx.task.update({ where: { id: toSchedule[i].id }, data: { dueTime, reminderAt: buildVietnamReminderDate(targetDate, dueTime), orderIndex: i } });
      slots.push({ id: toSchedule[i].id, title: toSchedule[i].title, dueTime });
      cursor += block + gap;
    }
  });

  const action: ExecutedAction = {
    tool: 'reschedule_tasks',
    summary: `Đã xếp ${slots.length} việc (${ctx.profile.planningStyle || 'STRICT_TIMEBLOCK'}) theo giờ vàng ${ctx.profile.energyPeak || 'MORNING'} trong khung ${fromMinutes(startMin)}–${fromMinutes(endMin)}.`,
    affectedTaskIds: slots.map((s) => s.id),
    details: { slots },
  };
  ctx.executedActions.push(action);
  return action;
}

export async function executeAgentTool(name: string, rawArgs: Record<string, unknown>, ctx: AgentExecutionContext): Promise<ExecutedAction> {
  if (name === 'reschedule_tasks') return runTimeBlockSchedule(ctx, rawArgs as { dueDate?: string; titles?: string[]; taskIds?: string[] });

  if (name === 'create_tasks') {
    const items = Array.isArray(rawArgs.tasks) ? (rawArgs.tasks as Array<Record<string, unknown>>) : [];
    if (items.length === 0) return { tool: 'create_tasks', summary: 'Không có task hợp lệ để tạo.', affectedTaskIds: [] };
    await ensureSnapshot(ctx, 'create_tasks');

    const meta = getProfessionMeta(ctx.profile);
    const startMin = toMinutes(ctx.profile.workStartHour || meta.defaultWorkStartHour);
    const { blocked } = parseBlockedRanges(ctx.profile.dailyBriefingNote);
    const { block, gap } = resolveCadence(ctx.profile, meta.defaultBlockMinutes, meta.defaultBreakMinutes);
    const dateState = new Map<string, { occupied: Array<[number, number]>; maxOrder: number; cursor: number }>();
    const getDateState = async (d: string) => {
      const cached = dateState.get(d);
      if (cached) return cached;
      const existing = await prisma.task.findMany({ where: { dueDate: d } });
      const occupied: Array<[number, number]> = existing
        .filter((t) => isValidTime(t.dueTime))
        .map((t) => { const s = toMinutes(t.dueTime!); return [s, s + Math.min(block, 30)] as [number, number]; });
      const st = { occupied, maxOrder: existing.reduce((m, t) => Math.max(m, t.orderIndex), -1), cursor: startMin };
      dateState.set(d, st);
      return st;
    };

    const createdIds: string[] = [];
    const createdTitles: string[] = [];
    for (const item of items) {
      const title = String(item.title ?? '').trim();
      if (!title) continue;
      const inferred = inferProfessionTaskMeta(title, ctx.profile);
      const dueDate = typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? item.dueDate : ctx.today;
      const st = await getDateState(dueDate);
      const rawTime = String(item.scheduledTime ?? item.dueTime ?? '').trim();
      const desiredStart = isValidTime(rawTime) ? toMinutes(rawTime) : st.cursor;
      const slotMin = findFreeTimeSlot(desiredStart, Math.min(block, 30), blocked, st.occupied, gap);
      const dueTime = fromMinutes(slotMin);
      st.occupied.push([slotMin, slotMin + Math.min(block, 30)]);
      st.cursor = slotMin + block + gap;
      const labels = Array.isArray(item.labels) && item.labels.length > 0 ? item.labels.map(String) : inferred.labels;
      const description = typeof item.description === 'string' && item.description.trim() ? `${item.description.trim()} [${labels.join(' · ')}]` : `[${labels.join(' · ')}]`;
      const category = (['WORK', 'STUDY', 'HEALTH', 'PERSONAL'].includes(String(item.category)) ? String(item.category) : inferred.category) as TaskCategoryType;
      const priority = (['LOW', 'MEDIUM', 'HIGH'].includes(String(item.priority)) ? String(item.priority) : inferred.priority) as TaskPriorityType;
      st.maxOrder += 1;
      const task = await prisma.task.create({ data: { title, description, category, priority, dueDate, dueTime, reminderAt: buildVietnamReminderDate(dueDate, dueTime), orderIndex: st.maxOrder } });
      createdIds.push(task.id);
      createdTitles.push(`${task.title} (${dueTime})`);
    }
    const action: ExecutedAction = { tool: 'create_tasks', summary: `Đã tạo ${createdIds.length} việc [${meta.label}]: ${createdTitles.join(', ')}`, affectedTaskIds: createdIds };
    ctx.executedActions.push(action);
    return action;
  }

  if (name === 'complete_tasks' || name === 'delete_tasks') {
    const args = rawArgs as { query?: string; titles?: string[]; taskIds?: string[]; dueDate?: string };
    const pool = await prisma.task.findMany({ where: { ...(args.dueDate ? { dueDate: args.dueDate } : {}), ...(name === 'complete_tasks' ? { isCompleted: false } : {}) } });
    const matched = pool.filter((t) => matchesTaskSemantic(t, args.taskIds, args.titles, args.query));
    if (matched.length === 0) return { tool: name, summary: 'Không tìm thấy công việc khớp yêu cầu.', affectedTaskIds: [] };
    await ensureSnapshot(ctx, name);
    const ids = matched.map((t) => t.id);
    if (name === 'complete_tasks') await prisma.task.updateMany({ where: { id: { in: ids } }, data: { isCompleted: true, completedAt: new Date() } });
    else await prisma.task.deleteMany({ where: { id: { in: ids } } });
    const action: ExecutedAction = { tool: name, summary: `${name === 'complete_tasks' ? 'Đã hoàn thành' : 'Đã xóa'} ${ids.length} việc: ${matched.map((m) => m.title).join(', ')}`, affectedTaskIds: ids };
    ctx.executedActions.push(action);
    return action;
  }

  if (name === 'clear_completed') {
    const dueDate = typeof rawArgs.dueDate === 'string' ? rawArgs.dueDate : undefined;
    const completed = await prisma.task.findMany({ where: { isCompleted: true, ...(dueDate ? { dueDate } : {}) } });
    if (completed.length === 0) return { tool: 'clear_completed', summary: 'Không có việc đã hoàn thành để dọn.', affectedTaskIds: [] };
    await ensureSnapshot(ctx, 'clear_completed');
    const ids = completed.map((t) => t.id);
    await prisma.task.deleteMany({ where: { id: { in: ids } } });
    const action: ExecutedAction = { tool: 'clear_completed', summary: `Đã dọn sạch ${ids.length} việc đã hoàn thành.`, affectedTaskIds: ids };
    ctx.executedActions.push(action);
    return action;
  }

  return { tool: name, summary: `Unknown tool: ${name}`, affectedTaskIds: [] };
}

export const getTodayDate = () => getVietnamToday();
