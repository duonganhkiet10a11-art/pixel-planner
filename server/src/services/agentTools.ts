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
    description: 'Time-blocking tự động sắp xếp giờ không chồng chéo trong khung workStartHour - workEndHour.',
    parameters: {
      type: 'object',
      properties: {
        dueDate: { type: 'string' },
        titles: { type: 'array', items: { type: 'string' } },
        taskIds: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'complete_tasks',
    description: 'Đánh dấu hoàn thành các công việc khớp ngữ nghĩa.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } },
    },
  },
  {
    name: 'delete_tasks',
    description: 'Xóa hoặc hủy các công việc khớp ngữ nghĩa.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' }, titles: { type: 'array', items: { type: 'string' } }, taskIds: { type: 'array', items: { type: 'string' } }, dueDate: { type: 'string' } },
    },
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

async function ensureSnapshot(ctx: AgentExecutionContext, label: string): Promise<void> {
  if (!ctx.snapshotId) ctx.snapshotId = await capturePreviousSnapshot(label);
}

/** Non-overlapping Time-blocking within workStartHour - workEndHour. */
export async function runTimeBlockSchedule(
  ctx: AgentExecutionContext,
  args: { dueDate?: string; titles?: string[]; taskIds?: string[] }
): Promise<ExecutedAction> {
  const targetDate = args.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(args.dueDate) ? args.dueDate : ctx.today;
  const meta = getProfessionMeta(ctx.profile);
  const startMin = toMinutes(ctx.profile.workStartHour || meta.defaultWorkStartHour);
  const endMin = Math.max(startMin + 60, toMinutes(ctx.profile.workEndHour || meta.defaultWorkEndHour));

  const pending = await prisma.task.findMany({ where: { dueDate: targetDate, isCompleted: false }, orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] });
  const candidates = args.taskIds?.length || args.titles?.length ? pending.filter((t) => matchesTaskSemantic(t, args.taskIds, args.titles)) : pending;
  if (candidates.length === 0) return { tool: 'reschedule_tasks', summary: 'Không có công việc chờ nào cần chia lịch.', affectedTaskIds: [] };

  await ensureSnapshot(ctx, `reschedule:${targetDate}`);
  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const sorted = [...candidates].sort((a, b) => (weight[b.priority] ?? 2) - (weight[a.priority] ?? 2) || a.orderIndex - b.orderIndex);

  const span = Math.max(30, endMin - startMin);
  let block = meta.defaultBlockMinutes;
  let gap = meta.defaultBreakMinutes;
  if (sorted.length * block + (sorted.length - 1) * gap > span) {
    gap = sorted.length * block <= span ? Math.floor((span - sorted.length * block) / Math.max(1, sorted.length - 1)) : 0;
    if (sorted.length * block > span) block = Math.max(15, Math.floor(span / sorted.length));
  }

  let cursor = startMin;
  const slots: Array<{ id: string; title: string; dueTime: string }> = [];
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < sorted.length; i += 1) {
      const dueTime = fromMinutes(Math.min(endMin - 10, cursor));
      await tx.task.update({ where: { id: sorted[i].id }, data: { dueTime, reminderAt: buildVietnamReminderDate(targetDate, dueTime), orderIndex: i } });
      slots.push({ id: sorted[i].id, title: sorted[i].title, dueTime });
      cursor += block + gap;
    }
  });

  const action: ExecutedAction = {
    tool: 'reschedule_tasks',
    summary: `Đã time-block ${slots.length} việc không chồng chéo trong khung ${fromMinutes(startMin)}–${fromMinutes(endMin)}.`,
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
    const endMin = Math.max(startMin + 60, toMinutes(ctx.profile.workEndHour || meta.defaultWorkEndHour));
    const existing = await prisma.task.findMany({ where: { dueDate: ctx.today } });
    const occupied = new Set(existing.map((t) => t.dueTime).filter(Boolean) as string[]);
    let nextSlot = startMin;
    let maxOrder = existing.reduce((m, t) => Math.max(m, t.orderIndex), -1);

    const createdIds: string[] = [];
    const createdTitles: string[] = [];
    for (const item of items) {
      const title = String(item.title ?? '').trim();
      if (!title) continue;
      const inferred = inferProfessionTaskMeta(title, ctx.profile);
      const dueDate = typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? item.dueDate : ctx.today;
      let dueTime = isValidTime(String(item.scheduledTime ?? item.dueTime ?? '')) ? String(item.scheduledTime ?? item.dueTime) : null;
      if (!dueTime) {
        while (occupied.has(fromMinutes(nextSlot)) && nextSlot + meta.defaultBlockMinutes <= endMin) nextSlot += meta.defaultBlockMinutes + meta.defaultBreakMinutes;
        dueTime = fromMinutes(Math.min(endMin - 15, nextSlot));
        occupied.add(dueTime);
        nextSlot += meta.defaultBlockMinutes + meta.defaultBreakMinutes;
      }
      const labels = Array.isArray(item.labels) && item.labels.length > 0 ? item.labels.map(String) : inferred.labels;
      const description = typeof item.description === 'string' && item.description.trim() ? `${item.description.trim()} [${labels.join(' · ')}]` : `[${labels.join(' · ')}]`;
      const category = (['WORK', 'STUDY', 'HEALTH', 'PERSONAL'].includes(String(item.category)) ? String(item.category) : inferred.category) as TaskCategoryType;
      const priority = (['LOW', 'MEDIUM', 'HIGH'].includes(String(item.priority)) ? String(item.priority) : inferred.priority) as TaskPriorityType;
      maxOrder += 1;
      const task = await prisma.task.create({
        data: { title, description, category, priority, dueDate, dueTime, reminderAt: buildVietnamReminderDate(dueDate, dueTime), orderIndex: maxOrder },
      });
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
