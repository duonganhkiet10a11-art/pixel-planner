import type { Task } from '@prisma/client';
import { executeAgentTool, type AgentExecutionContext, type AgentTraceStep } from './agentTools';
import { buildOfflineTimeBlockPlan, getProfessionMeta, type UserProfileContext } from './professionRegistry';

export interface AttachmentFallbackInfo {
  fileName?: string;
  context?: string;
}

function extractItemsFromAttachment(context: string): Array<{ title: string; scheduledTime?: string; priority: 'HIGH' | 'MEDIUM' | 'LOW' }> {
  const lines = context.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items: Array<{ title: string; scheduledTime?: string; priority: 'HIGH' | 'MEDIUM' | 'LOW' }> = [];
  for (const line of lines) {
    if (/^\|[\s-|]+\|$/.test(line) || /^###\s*Bảng:/i.test(line) || /^\[.../.test(line)) continue;
    let rawTitle = '';
    if (/^[•*-]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      rawTitle = line.replace(/^(?:[•*-]|\d+[.)])\s+/, '').trim();
    } else if (line.startsWith('|') && line.endsWith('|')) {
      const cols = line.split('|').slice(1, -1).map((c) => c.trim()).filter((c) => c && c !== '—');
      if (cols.length >= 1 && !/^(hạng mục|tên việc|công việc|st[t]|task|item)/i.test(cols[0])) {
        rawTitle = cols.slice(0, 3).join(' · ');
      }
    }
    if (!rawTitle || rawTitle.length < 4) continue;
    const timeMatch = rawTitle.match(/\b(\d{1,2})[:h](\d{2})?\b/);
    const scheduledTime = timeMatch ? `${timeMatch[1].padStart(2, '0')}:${(timeMatch[2] ?? '00').padStart(2, '0')}` : undefined;
    const priority: 'HIGH' | 'MEDIUM' | 'LOW' = /cao|high|khẩn|gấp/i.test(rawTitle) ? 'HIGH' : /thấp|low/i.test(rawTitle) ? 'LOW' : 'MEDIUM';
    items.push({ title: rawTitle.slice(0, 120), scheduledTime, priority });
    if (items.length >= 6) break;
  }
  return items;
}

/** Deterministic Vietnamese command parser used when upstream LLMs fail or skip tool calls. */
export async function runOfflineAgentFallback(
  userMessage: string,
  todayTasks: Task[],
  profile: UserProfileContext,
  ctx: AgentExecutionContext,
  trace: AgentTraceStep[],
  attachment?: AttachmentFallbackInfo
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

  if (attachment?.context?.trim()) {
    const docName = attachment.fileName || 'tài liệu đính kèm';
    const extracted = extractItemsFromAttachment(attachment.context);
    const wantsImport = /xếp|thêm|tạo|đưa vào lịch|lên lịch/i.test(lower);
    if (wantsImport && extracted.length > 0) {
      const act = await executeAgentTool('create_tasks', { tasks: extracted }, ctx);
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: `attachment:${act.summary}` });
      return `Đã trích xuất **${extracted.length} đầu việc** từ **${docName}** và đưa vào lịch hôm nay:\n${extracted.map((t, i) => `${i + 1}. **${t.title}**${t.scheduledTime ? ` (${t.scheduledTime})` : ''}`).join('\n')}`;
    }
    const previewLines = attachment.context.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('[...')).slice(0, 6);
    if (previewLines.length > 0) {
      return [
        `### Tóm tắt nội dung từ **${docName}**`,
        ...previewLines.map((line) => (line.startsWith('|') || line.startsWith('•') || line.startsWith('-') ? line : `- ${line}`)),
        extracted.length > 0
          ? `\nMình đã nhận diện **${extracted.length} đầu việc/mục chính** trong tệp. Bạn có thể bấm nút gợi ý **"Tự động xếp toàn bộ việc trong file này vào lịch"** để mình đưa ngay vào lịch trình nhé.`
          : '',
      ].filter(Boolean).join('\n');
    }
  }

  const pending = todayTasks.filter((t) => !t.isCompleted);
  return buildOfflineTimeBlockPlan(pending, todayTasks.length - pending.length, todayTasks.length, profile);
}
