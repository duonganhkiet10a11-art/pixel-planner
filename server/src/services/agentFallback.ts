import type { Task } from '@prisma/client';
import { executeAgentTool, type AgentExecutionContext, type AgentTraceStep } from './agentTools';
import { buildOfflineTimeBlockPlan, getProfessionMeta, type UserProfileContext } from './professionRegistry';
import { buildOfflineWebResearchReply, type WebSourceDoc } from './webContextService';

export interface AttachmentFallbackInfo {
  fileName?: string;
  context?: string;
  webSources?: WebSourceDoc[];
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

  if (attachment?.context?.trim()) {
    const docName = attachment.fileName || 'tài liệu đính kèm';
    const extracted = extractItemsFromAttachment(attachment.context);
    const wantsImport = /xếp|thêm|tạo|đưa vào lịch|lên lịch|trong file|từ file|tài liệu/i.test(lower);
    if (wantsImport && extracted.length > 0) {
      const act = await executeAgentTool('create_tasks', { tasks: extracted }, ctx);
      trace.push({ step: trace.length + 1, phase: 'fallback', detail: `attachment:${act.summary}` });
      return `Đã trích xuất **${extracted.length} đầu việc** từ **${docName}** và đưa vào lịch hôm nay:\n${extracted.map((t, i) => `${i + 1}. **${t.title}**${t.scheduledTime ? ` (${t.scheduledTime})` : ''}`).join('\n')}`;
    }
  }

  const wantsCreate = /^(tạo|thêm|lên|nhắc)\b/.test(lower);
  const wantsSchedule = /chia lịch|tự\s*chia\s*(giờ|lịch)|chia\s*giờ|time.?block|sắp xếp|xếp lịch|tự động/.test(lower);
  if (wantsCreate) {
    const countMatch = text.match(/\b(\d+)\s*(?:task|việc|công việc|mục|đầu việc)\b/i);
    const requestedCount = countMatch ? Math.min(6, Math.max(1, Number(countMatch[1]))) : 1;
    const body = text
      .replace(/^(tạo|thêm|lên|nhắc)\b/i, '')
      .replace(/\b(kèm|và)?\s*(tự\s*)?(chia\s*(giờ|lịch)|sắp\s*xếp\s*lịch|xếp\s*lịch)(?:\s*tự\s*động)?\b.*$/i, '')
      .replace(/\b(\d+\s*)?(các|những)?\s*(task|việc|công việc|lịch|đầu việc)\b/gi, '')
      .replace(/\b(giúp mình|cho mình|giúp tôi|cho tôi|hôm nay)\b/gi, '')
      .replace(/^[\s:,-]+/, '')
      .trim();
    const parts = body.split(/[,;\n]|(?:\s+và\s+)/i).map((s) => s.trim()).filter((s) => s.length >= 2);
    const fallbackSeeds = meta.vocabulary.slice(0, requestedCount).map((term, idx) => `${term} — Phiên #${idx + 1} (${meta.label})`);
    const rawTitles = parts.length > 0 ? parts : fallbackSeeds.length > 0 ? fallbackSeeds : [`Đầu việc ${meta.label}`];
    const items = rawTitles.map((p) => {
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

  if (/mệt|nên làm gì|bắt đầu từ|nên bắt đầu|quá tải|nản|chọn việc/.test(lower) && !wantsSchedule) {
    const aiName = profile.companionName?.trim() || 'Claude';
    const [selfPronoun, userPronoun] = (profile.userAddressing || `${aiName} – Bạn`)
      .split(/\s*[-–—]\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    const me = selfPronoun || aiName;
    const you = (userPronoun || 'bạn').toLowerCase();
    const nextTask = todayTasks.find((t) => !t.isCompleted);
    const startAdvice = nextTask
      ? `bắt đầu nhẹ 15 phút với **"${nextTask.title}"**`
      : `chọn đúng **1 việc ${meta.vocabulary[0] ?? 'trọng tâm'} nhỏ nhất** để lấy đà`;
    const toneLine = /mây/i.test(aiName)
      ? `${me} hiểu hôm nay ${you} đang hơi đuối sức. Đừng tự ép mình giải quyết hết mọi thứ cùng lúc — hãy ${startAdvice}, rồi nghỉ ngắn 5 phút uống nước nhé.`
      : /an/i.test(aiName)
        ? `Khi năng lượng xuống thấp, ${me} khuyên ${you} giảm nhiễu ngay: tạm gác việc phụ, chỉ ${startAdvice} trong không gian yên tĩnh.`
        : `${me} gợi ý ${you} cắt bớt ma sát ra quyết định: khoanh đúng 1 đầu việc đòn bẩy cao và ${startAdvice}, sau đó đánh giá lại sức lực ở khung ${profile.energyPeak === 'AFTERNOON' ? 'buổi chiều' : 'giờ vàng'}.`;
    return [
      toneLine,
      `- **Nhịp nghỉ phù hợp:** ${profile.breakPreference === 'POMODORO_25_5' ? 'Pomodoro 25/5' : 'Deep Work 50/10 (hoặc 15 phút khởi động)'}.`,
    ].join('\n');
  }

  if (/bảng|markdown|mẹo|bí quyết|tập trung|gợi ý/.test(lower) && !wantsSchedule) {
    const aiName = profile.companionName?.trim() || 'Claude';
    return [
      `### Gợi ý tập trung từ **${aiName}** (${meta.label})`,
      '| Khung nhịp | Nguyên tắc thực chiến | Mục tiêu áp dụng |',
      '| :--- | :--- | :--- |',
      `| **Giờ vàng (${profile.energyPeak || 'MORNING'})** | **Ưu tiên 1 việc tác động cao nhất** trước khi mở tin nhắn | Giữ mạch sâu |`,
      `| **Nhịp nghỉ (${profile.breakPreference || 'DEEP_50_10'})** | **Nghỉ ngắn chủ động** giữa các phiên làm việc | Tránh hụt sức cuối ngày |`,
      `| **Ràng buộc cá nhân** | **Tuân thủ khung nghỉ** (${profile.dailyBriefingNote?.trim() || 'tôn trọng giờ nghỉ trưa'}) | Cân bằng bền vững |`,
      `\n- **Bắt đầu nhỏ 5 phút:** Chọn ngay 1 đầu việc **${meta.vocabulary[0] ?? 'trọng tâm'}** để tạo đà.`,
      `- **Chống phân mảnh:** Gom email và trao đổi nhanh vào một khung cố định cuối buổi.`,
    ].join('\n');
  }

  if (attachment?.webSources && attachment.webSources.length > 0) {
    return buildOfflineWebResearchReply(attachment.webSources, profile.companionName?.trim() || 'Claude');
  }

  const pending = todayTasks.filter((t) => !t.isCompleted);
  return buildOfflineTimeBlockPlan(pending, todayTasks.length - pending.length, todayTasks.length, profile);
}
