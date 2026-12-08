import type { Task } from '@prisma/client';
import { executeAgentTool, type AgentExecutionContext, type AgentTraceStep } from './agentTools';
import { buildOfflineTimeBlockPlan, getProfessionMeta, type UserProfileContext } from './professionRegistry';

/** Deterministic Vietnamese command parser used when upstream LLMs fail or skip tool calls. */
export async function runOfflineAgentFallback(
  userMessage: string,
  todayTasks: Task[],
  profile: UserProfileContext,
  ctx: AgentExecutionContext,
  trace: AgentTraceStep[]
): Promise<string> {
  const text = userMessage.trim();
  const lower = text.toLowerCase();
  const meta = getProfessionMeta(profile);

  if (/dọn|xóa hết.*(đã xong|hoàn thành)|clear/.test(lower)) {
    const act = await executeAgentTool('clear_completed', { dueDate: ctx.today }, ctx);
    trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
    return act.summary;
  }
  if (/^(xóa|hủy)\b/.test(lower)) {
    const query = text.replace(/^(xóa|hủy)\s+(task|việc|công việc)?/i, '').trim();
    const act = await executeAgentTool('delete_tasks', { query, dueDate: ctx.today }, ctx);
    trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
    return act.summary;
  }
  if (/^(hoàn thành|xong|check)\b/.test(lower)) {
    const query = text.replace(/^(hoàn thành|xong|check)\s+(task|việc|công việc)?/i, '').trim();
    const act = await executeAgentTool('complete_tasks', { query, dueDate: ctx.today }, ctx);
    trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
    return act.summary;
  }

  const wantsCreate = /^(tạo|thêm|lên|nhắc)\b/.test(lower);
  const wantsSchedule = /chia lịch|tự\s*chia\s*(giờ|lịch)|chia\s*giờ|time.?block|sắp xếp|xếp lịch|tự động/.test(lower);
  if (wantsCreate) {
    const body = text
      .replace(/^(tạo|thêm|lên|nhắc)\b/i, '')
      .replace(/\b(và\s+)?(tự\s*)?(chia\s*(giờ|lịch)|sắp\s*xếp\s*lịch)\b.*$/i, '')
      .replace(/\b(\d+\s*)?(các|những)?\s*(task|việc|công việc|lịch)\b/gi, '')
      .replace(/\b(giúp tôi|cho tôi|hôm nay)\b/gi, '')
      .replace(/^[\s:,-]+/, '')
      .trim();
    const parts = body.split(/[,;\n]|(?:\s+và\s+)/i).map((s) => s.trim()).filter((s) => s.length >= 2);
    const items = (parts.length > 0 ? parts : [body || `Đầu việc ${meta.label}`]).map((p) => {
      const m = p.match(/(\d{1,2})[:h](\d{2})?/);
      const scheduledTime = m ? `${m[1].padStart(2, '0')}:${(m[2] ?? '00').padStart(2, '0')}` : undefined;
      return { title: p.replace(/\s*(lúc|vào)?\s*\d{1,2}[:h]\d{0,2}\s*/gi, ' ').trim() || p, scheduledTime };
    });
    const act = await executeAgentTool('create_tasks', { tasks: items }, ctx);
    trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
    if (wantsSchedule) {
      const sched = await executeAgentTool('reschedule_tasks', { dueDate: ctx.today }, ctx);
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: sched.summary });
      return `${act.summary}\n${sched.summary}`;
    }
    return act.summary;
  }

  if (wantsSchedule) {
    const act = await executeAgentTool('reschedule_tasks', { dueDate: ctx.today }, ctx);
    trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
    return act.summary;
  }

  const pending = todayTasks.filter((t) => !t.isCompleted);
  return buildOfflineTimeBlockPlan(pending, todayTasks.length - pending.length, todayTasks.length, profile);
}
