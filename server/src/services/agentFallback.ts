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

function resolveOfflineAcronym(text: string, profession?: string | null): string | null {
  const trimmed = text.trim();
  if (/^(?:chia\s+sẻ|nhắc\s+lại|tạo|thêm|lên|xếp|sắp\s*xếp|chia|dời|chuyển|chèn|nhắc|xóa|hủy|hoàn\s+thành)(?=$|\s)/i.test(trimmed)) return null;
  const isBareOrQuestion =
    /^(?:pt|api|kpi|okr|srs|uat|sla)\??$/i.test(trimmed) ||
    /(?:là\s+gì|nghĩa|giải\s+thích|hiểu|viết\s+tắt|hỏi\s+về|khái\s+niệm|tìm\s+hiểu)/i.test(trimmed);
  if (!isBareOrQuestion) return null;
  const m = trimmed.match(/\b(pt|api|kpi|okr|srs|uat|sla)\b/i);
  if (!m) return null;
  const term = m[1].toUpperCase();
  if (term === 'PT') {
    const isBaOrDev = profession === 'BUSINESS_BA' || profession === 'IT_DEV';
    const isMed = profession === 'MEDICAL';
    const primary = isBaOrDev
      ? 'Trong bối cảnh **BA / IT**, **PT** thường là **Performance Testing** (Kiểm thử hiệu năng/tải hệ thống) hoặc **Penetration Testing** (Kiểm thử bảo mật).'
      : isMed
        ? 'Trong **Y tế**, **PT** là **Physical Therapy** (Vật lý trị liệu) hoặc **Prothrombin Time** (Xét nghiệm thời gian đông máu).'
        : '**PT** là từ viết tắt đa nghĩa tùy ngữ cảnh:';
    return `${primary}\n\nCác nghĩa phổ biến khác:\n- **Personal Trainer** (Huấn luyện viên cá nhân)\n- **Part-time** (Làm thêm bán thời gian)\n\nBạn đang hỏi **PT** theo ngữ cảnh nào để mình giải thích sâu hơn?`;
  }
  const map: Record<string, string> = {
    API: '**API (Application Programming Interface)** là giao diện lập trình cho phép các hệ thống hoặc dịch vụ giao tiếp và trao đổi dữ liệu với nhau.',
    KPI: '**KPI (Key Performance Indicator)** là chỉ số đo lường hiệu suất công việc then chốt gắn với mục tiêu cụ thể.',
    OKR: '**OKR (Objectives and Key Results)** là phương pháp quản trị theo Mục tiêu (Objective) và Kết quả then chốt đo được (Key Results).',
    SRS: '**SRS (Software Requirements Specification)** là tài liệu đặc tả yêu cầu phần mềm chi tiết giữa BA, Dev và QA.',
    UAT: '**UAT (User Acceptance Testing)** là giai đoạn kiểm thử chấp nhận của người dùng cuối/nghiệp vụ trước khi bàn giao.',
    SLA: '**SLA (Service Level Agreement)** là cam kết mức độ dịch vụ giữa nhà cung cấp và khách hàng/nghiệp vụ (về thời gian phản hồi, uptime và xử lý sự cố).',
  };
  return map[term] ?? null;
}

/** Strict non-template fallback when all upstream LLMs are unreachable (supports local tools, acronyms & attachments). */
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

  if (attachment?.context?.trim()) {
    const lines = attachment.context.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 3).slice(0, 5);
    return {
      reply: `Đã trích xuất nội dung chính từ **${attachment.fileName || 'tài liệu'}**:\n${lines.map((l) => `- ${l.slice(0, 140)}`).join('\n')}`,
      proposedTasks: [],
    };
  }

  const acronymReply = resolveOfflineAcronym(text, ctx.profile.profession);
  if (acronymReply) {
    return { reply: acronymReply, proposedTasks: [] };
  }

  return {
    reply:
      'Hiện chưa kết nối được mô hình AI từ xa; bạn có thể kiểm tra Gemini API Key / Ollama Local hoặc sử dụng các lệnh công cụ nội bộ trực tiếp.',
    proposedTasks: [],
  };
}
