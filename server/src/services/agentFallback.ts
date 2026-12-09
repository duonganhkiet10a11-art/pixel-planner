import { executeAgentTool, type AgentExecutionContext, type AgentTraceStep } from './agentTools';
import type { ChatIntent, ProposedTaskItem } from './aiIntentHelper';
import { buildOfflineWebResearchReply, type WebSourceDoc } from './webContextService';

export interface AttachmentFallbackInfo {
  fileName?: string;
  context?: string;
  webSources?: WebSourceDoc[];
}

export interface OfflineFallbackResult {
  reply: string;
  proposedTasks: ProposedTaskItem[];
}

/** Strict non-template fallback when all upstream LLMs are unreachable (zero hardcoded Q&A or canned schedules). */
export async function runOfflineAgentFallback(
  userMessage: string,
  intent: ChatIntent,
  ctx: AgentExecutionContext,
  trace: AgentTraceStep[],
  attachment?: AttachmentFallbackInfo
): Promise<OfflineFallbackResult> {
  const text = userMessage.trim();
  const lower = text.toLowerCase();

  if (intent === 'schedule_action') {
    if (/dọn|xóa hết.*(đã xong|hoàn thành)|clear/.test(lower)) {
      const act = await executeAgentTool('clear_completed', { dueDate: ctx.today }, ctx);
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
      return { reply: act.summary, proposedTasks: [] };
    }
    if (/^(xóa|hủy)\b/.test(lower)) {
      const query = text.replace(/^(xóa|hủy)\s+(task|việc|công việc)?/i, '').trim();
      const act = await executeAgentTool('delete_tasks', { query, dueDate: ctx.today }, ctx);
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
      return { reply: act.summary, proposedTasks: [] };
    }
    if (/^(hoàn thành|xong|check)\b/.test(lower)) {
      const query = text.replace(/^(hoàn thành|xong|check)\s+(task|việc|công việc)?/i, '').trim();
      const act = await executeAgentTool('complete_tasks', { query, dueDate: ctx.today }, ctx);
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: act.summary });
      return { reply: act.summary, proposedTasks: [] };
    }
  }

  if (attachment?.webSources && attachment.webSources.length > 0) {
    return {
      reply: buildOfflineWebResearchReply(attachment.webSources, ctx.profile.companionName?.trim() || 'Claude'),
      proposedTasks: [],
    };
  }

  return {
    reply:
      'Hiện chưa kết nối được mô hình AI (Gemini / Local AI) để phân tích câu hỏi này. Bạn vui lòng kiểm tra kết nối mạng hoặc cấu hình mô hình trong phần Cài đặt rồi thử lại nhé.',
    proposedTasks: [],
  };
}
