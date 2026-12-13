export type ChatIntent = 'general_chat' | 'schedule_action';
export type ScheduleSubType = 'plan_proposal' | 'direct_mutate';

export interface ProposedTaskItem {
  title: string;
  scheduledTime?: string;
  durationMinutes?: number;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  category?: 'WORK' | 'STUDY' | 'HEALTH' | 'PERSONAL';
  fixed?: boolean;
  action?: 'create' | 'reschedule';
}

export const PROPOSE_SCHEDULE_TOOL = {
  name: 'propose_schedule',
  description:
    'Xuất câu trả lời tiếng Việt (kèm giải thích kiến thức nếu được hỏi hoặc cảnh báo nhẹ nếu trùng nghỉ trưa 12:00-13:30) và danh sách công việc đề xuất cho lượt chat hiện tại.',
  parameters: {
    type: 'object',
    properties: {
      reply: { type: 'string', description: 'Câu trả lời tiếng Việt tự nhiên, súc tích, đúng xưng hô.' },
      tasks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            scheduledTime: { type: 'string', description: 'Giờ bắt đầu định dạng HH:mm' },
            durationMinutes: { type: 'number' },
            priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] },
            category: { type: 'string', enum: ['WORK', 'STUDY', 'HEALTH', 'PERSONAL'] },
            fixed: { type: 'boolean' },
            action: { type: 'string', enum: ['create', 'reschedule'] },
          },
          required: ['title', 'scheduledTime'],
        },
      },
    },
    required: ['reply', 'tasks'],
  },
} as const;

export function detectDirectMutationCommand(msg: string): boolean {
  const lower = msg.trim().toLowerCase();
  return /\b(dọn\s+(?:sạch\s+)?(?:việc|task|đã\s+xong)|xóa\s+hết.*(?:đã\s+xong|hoàn\s+thành)|clear\s+completed)\b/i.test(lower)
    || /^(xóa|hủy|hoàn\s+thành|đánh\s+dấu\s+xong|check)\s+(?:task|việc|công\s+việc|mục)/i.test(lower);
}

/** Classifies whether user prompt strictly asks to create/schedule/reschedule tasks vs pure chat/Q&A. */
export function classifyChatIntent(
  userMessage: string,
  hasAttachment = false
): { intent: ChatIntent; subType: ScheduleSubType } {
  const lower = userMessage.trim().toLowerCase();
  if (detectDirectMutationCommand(lower)) return { intent: 'schedule_action', subType: 'direct_mutate' };

  const isKnowledgeIntro = /^(?:chia\s+sẻ(?:\s+về)?|nhắc\s+lại)\b/i.test(lower);
  const hasExplicitScheduleVerb =
    /\b(?:xếp|sắp\s*xếp|chia|lên)\s+(?:lại\s+)?(?:giúp|cho|hộ)?\s*(?:mình|tôi|em|anh|chị|bạn)?\s*(?:\d+\s*)?(?:lịch|việc|đầu\s+việc|task|công\s+việc|phiên|khung\s+giờ|buổi)\b/i.test(lower)
    || /\b(?:tạo|thêm|chèn|bổ\s+sung|nhắc)\s+(?:gấp\s+)?(?:giúp|cho|hộ|vào)?\s*(?:mình|tôi|em|anh|chị|bạn)?\s*(?:\d+\s*)?(?:việc|đầu\s+việc|task|công\s+việc|cuộc\s+họp|lịch|phiên)\b/i.test(lower)
    || (!isKnowledgeIntro && /^(?:tạo|thêm|lên|xếp|sắp\s*xếp|chia|dời|chuyển|chèn|nhắc)\b/i.test(lower))
    || /\b(?:dời|chuyển|đổi\s*giờ)\s+(?:lịch|việc|task|công\s+việc|[\p{L}\d\s]{2,40}?)\s+(?:sang|tới|đến|vào|lúc)\s+\d{1,2}[:hg]\d{0,2}/iu.test(lower)
    || /\b(?:đưa\s+vào\s+lịch|vào\s+khung\s+giờ\s+vàng|time-?block)\b/i.test(lower);

  const attachmentSchedule = hasAttachment && /\b(?:xếp|thêm|tạo|đưa\s+vào\s+lịch|lên\s+lịch|chia\s+lịch)\b/i.test(lower);
  if (hasExplicitScheduleVerb || attachmentSchedule) return { intent: 'schedule_action', subType: 'plan_proposal' };
  return { intent: 'general_chat', subType: 'plan_proposal' };
}

export function stripProposedTagsForStream(cleaned: string): string {
  const openIdx = cleaned.search(/<proposed_tasks\b|<proposed_/i);
  return openIdx >= 0 ? cleaned.slice(0, openIdx).trimEnd() : cleaned.trim();
}

function normalizeTime(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const m = raw.trim().replace(/[hg]/i, ':').match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined;
}

export function normalizeProposedTaskList(rawList: unknown): ProposedTaskItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: ProposedTaskItem[] = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const title = String(obj.title ?? '').trim().slice(0, 180);
    if (!title) continue;
    const dur = Number(obj.durationMinutes);
    items.push({
      title,
      scheduledTime: normalizeTime(obj.scheduledTime ?? obj.dueTime),
      durationMinutes: Number.isFinite(dur) && dur >= 15 && dur <= 360 ? Math.round(dur) : undefined,
      priority: obj.priority === 'HIGH' || obj.priority === 'LOW' ? obj.priority : 'MEDIUM',
      category: obj.category === 'STUDY' || obj.category === 'HEALTH' || obj.category === 'PERSONAL' ? obj.category : 'WORK',
      fixed: Boolean(obj.fixed),
      action: obj.action === 'reschedule' ? 'reschedule' : 'create',
    });
    if (items.length >= 15) break;
  }
  return items;
}

export function extractProposedTasksFromReply(rawReply: string, intent: ChatIntent): { reply: string; proposedTasks: ProposedTaskItem[] } {
  const blockMatch = rawReply.match(/<proposed_tasks>([\s\S]*?)<\/proposed_tasks>/i);
  const cleanReply = stripProposedTagsForStream(rawReply.replace(/<proposed_tasks>[\s\S]*?<\/proposed_tasks>/gi, ''));
  if (intent === 'general_chat' || !blockMatch?.[1]) return { reply: cleanReply, proposedTasks: [] };
  try {
    const parsed = JSON.parse(blockMatch[1].replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim());
    return { reply: cleanReply, proposedTasks: normalizeProposedTaskList(parsed) };
  } catch {
    return { reply: cleanReply, proposedTasks: [] };
  }
}
