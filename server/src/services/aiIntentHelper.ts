export type ChatIntent = 'general_chat' | 'schedule_action';
export type ScheduleSubType = 'plan_proposal' | 'direct_mutate';

export interface ShiftUpdateMeta {
  shiftMode: 'DAY' | 'NIGHT' | 'CUSTOM';
  workStartHour: string;
  workEndHour: string;
  energyPeak?: 'NIGHT_OWL' | 'MORNING';
}

export interface ProposedTaskItem {
  title: string;
  scheduledTime?: string;
  dueDate?: string;
  durationMinutes?: number;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  category?: 'WORK' | 'STUDY' | 'HEALTH' | 'PERSONAL';
  fixed?: boolean;
  action?: 'create' | 'reschedule';
}

export const PROPOSE_SCHEDULE_TOOL = {
  name: 'propose_schedule',
  description:
    'Xuất câu trả lời tiếng Việt ngắn gọn đi thẳng vào việc chốt lịch (kèm giải thích nếu được hỏi) và danh sách công việc đề xuất cho lượt chat hiện tại.',
  parameters: {
    type: 'object',
    properties: {
      reply: { type: 'string', description: 'Câu trả lời tiếng Việt súc tích, đi thẳng vào kết quả, không văn mẫu mở đầu.' },
      tasks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            scheduledTime: { type: 'string', description: 'Giờ bắt đầu định dạng 24h HH:mm (vd 20:00 cho 8h tối)' },
            dueDate: { type: 'string', description: 'Ngày thực hiện YYYY-MM-DD (mặc định hôm nay; dùng ngày mai nếu user nói mai/ngày mai)' },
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

export function detectIllogicalOrPastSchedule(msg: string): boolean {
  const lower = msg.trim().toLowerCase();
  const hasImpossibleClock =
    /\b(?:2[5-9]|[3-9]\d)\s*[:hg]\s*\d{0,2}\b/i.test(lower) ||
    /\b24\s*[:hg]\s*(?:0[1-9]|[1-5]\d)\b/i.test(lower) ||
    /\b\d{1,2}\s*[:hg]\s*[6-9]\d\b/i.test(lower);
  const hasPastRef = /\b(?:tối\s+qua|đêm\s+qua|sáng\s+qua|chiều\s+qua|hôm\s+qua|hom\s+qua|toi\s+qua|hôm\s+kia|tuần\s+trước|tháng\s+trước|năm\s+ngoái)\b/i.test(lower);
  const isDurationCalc = /\b(?:là\s+mấy\s+tiếng|mấy\s+tiếng|bao\s+nhiêu\s+tiếng|bao\s+nhiêu\s+giờ)\b/i.test(lower);
  return hasImpossibleClock || hasPastRef || isDurationCalc;
}

/** Classifies whether user prompt strictly asks to create/schedule/reschedule tasks vs pure chat/Q&A. */
export function classifyChatIntent(
  userMessage: string,
  hasAttachment = false
): { intent: ChatIntent; subType: ScheduleSubType } {
  const lower = userMessage.trim().toLowerCase();
  if (detectIllogicalOrPastSchedule(lower)) return { intent: 'general_chat', subType: 'plan_proposal' };
  if (detectDirectMutationCommand(lower)) return { intent: 'schedule_action', subType: 'direct_mutate' };

  const isKnowledgeIntro = /^(?:chia\s+sẻ(?:\s+về)?|nhắc\s+lại)\b/i.test(lower);
  const hasExplicitScheduleVerb =
    /\b(?:xếp|sắp\s*xếp|chia|lên)\s+(?:lại\s+)?(?:giúp|cho|hộ)?\s*(?:mình|tôi|em|anh|chị|bạn)?\s*(?:\d+\s*)?(?:lịch|việc|đầu\s+việc|task|công\s+việc|phiên|khung\s+giờ|buổi)\b/i.test(lower)
    || /\b(?:tạo|thêm|chèn|bổ\s+sung|nhắc|đặt)\s+(?:gấp\s+)?(?:giúp|cho|hộ|vào)?\s*(?:mình|tôi|em|anh|chị|bạn)?\s*(?:\d+\s*)?(?:việc|đầu\s+việc|task|công\s+việc|cuộc\s+họp|lịch|phiên)\b/i.test(lower)
    || (!isKnowledgeIntro && /^(?:tạo|thêm|lên|xếp|sắp\s*xếp|chia|dời|chuyển|chèn|nhắc|đặt\s+lịch)\b/i.test(lower))
    || /\b(?:dời|chuyển|đổi\s*giờ)\s+(?:lịch|việc|task|công\s+việc|[\p{L}\d\s]{2,40}?)\s+(?:sang|tới|đến|vào|lúc)\s+\d{1,2}[:hg]\d{0,2}/iu.test(lower)
    || /\b(?:đưa\s+vào\s+lịch|vào\s+khung\s+giờ\s+vàng|time-?block)\b/i.test(lower);

  const hasCasualTimePinnedTask =
    !/(?:là\s+gì|tại\s+sao|vì\s+sao|sao\s+nãy|mấy\s+tiếng|bao\s+nhiêu\s+tiếng|\blag\b|\blỗi\b)/i.test(lower) &&
    (
      /\b(?:tối\s+nay|toi\s+nay|khuya\s+nay|hôm\s+nay|hom\s+nay|sáng\s+mai|sang\s+mai|trưa\s+mai|chiều\s+mai|tối\s+mai|toi\s+mai|sáng\s+mốt|sang\s+mot|ngày\s+mai|ngay\s+mai|mai)\s+(?:lúc\s+)?\d{1,2}\s*[:hg]\s*(?:\d{2})?\s+\p{L}+/iu.test(lower) ||
      /\b\d{1,2}\s*[:hg]\s*\d{0,2}\s+\p{L}+.*\b(?:tối\s+nay|khuya\s+nay|hôm\s+nay|mai|mốt|nha|nhé|ok\s*k|đi\b)/iu.test(lower)
    );

  const attachmentSchedule = hasAttachment && /\b(?:xếp|thêm|tạo|đưa\s+vào\s+lịch|lên\s+lịch|chia\s+lịch)\b/i.test(lower);
  const slashOrShift =
    /^\/(?:lich|cadem)\b/i.test(lower) ||
    /\b(?:ca\s*đêm|night\s*shift|ca\s*ngày|day\s*shift)\b/i.test(lower) && /\b(?:xếp|chia|lên|chuyển|đổi|lập|plan|schedule|switch)\b/i.test(lower) ||
    /\b(?:schedule|plan|add|create|organize)\s+(?:my|a|1|today'?s)?\s*(?:task|shift|schedule|night|day|block|focus)/i.test(lower) ||
    /(?:スケジュール|予定|夜勤|日勤).*(?:組|作成|変更|シフト)/.test(userMessage);
  if (hasExplicitScheduleVerb || hasCasualTimePinnedTask || attachmentSchedule || slashOrShift) return { intent: 'schedule_action', subType: 'plan_proposal' };
  return { intent: 'general_chat', subType: 'plan_proposal' };
}

export function detectRequestedShift(userMessage: string): ShiftUpdateMeta | null {
  const trimmed = userMessage.trim();
  const lower = trimmed.toLowerCase();
  const rangeMatch = trimmed.match(/\b([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)?\s*(?:-|–|—|đến|tới|to|~)\s*([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)?\b/i);
  const hasShiftWord = /\b(?:ca\s*đêm|ca\s*ngày|night\s*shift|day\s*shift|ca\s+làm|giờ\s+làm|shift)\b|\/cadem|夜勤|日勤|シフト/i.test(lower);

  if (rangeMatch && (hasShiftWord || /\b(?:xếp|chia|lên|chuyển|đổi|đặt|set|switch)\b/i.test(lower))) {
    const startH = rangeMatch[1].padStart(2, '0');
    const startM = (rangeMatch[2] ?? '00').padStart(2, '0');
    const endH = rangeMatch[3].padStart(2, '0');
    const endM = (rangeMatch[4] ?? '00').padStart(2, '0');
    const workStartHour = `${startH}:${startM}`;
    const workEndHour = `${endH}:${endM}`;
    const startMin = Number(startH) * 60 + Number(startM);
    const endMin = Number(endH) * 60 + Number(endM);
    if (endMin < startMin) {
      return { shiftMode: 'NIGHT', workStartHour, workEndHour, energyPeak: 'NIGHT_OWL' };
    }
    if (workStartHour === '06:00' && workEndHour === '23:00') {
      return { shiftMode: 'DAY', workStartHour, workEndHour };
    }
    return { shiftMode: 'CUSTOM', workStartHour, workEndHour };
  }

  if (/\b(?:ca\s*đêm|night\s*shift)\b|\/cadem|夜勤/i.test(lower)) {
    return { shiftMode: 'NIGHT', workStartHour: '18:00', workEndHour: '06:00', energyPeak: 'NIGHT_OWL' };
  }
  if (/\b(?:ca\s*ngày|day\s*shift)\b|日勤/i.test(lower) && /\b(?:chuyển|đổi|xếp|chia|lên|switch|plan|schedule)\b/i.test(lower)) {
    return { shiftMode: 'DAY', workStartHour: '06:00', workEndHour: '23:00', energyPeak: 'MORNING' };
  }
  return null;
}

export function buildDefaultShiftPlan(
  shift: ShiftUpdateMeta | null,
  userMessage: string,
  language: 'vi' | 'en' | 'ja' = 'vi'
): ProposedTaskItem[] {
  const isNight = shift?.shiftMode === 'NIGHT' || /\b(?:ca\s*đêm|night\s*shift)\b|\/cadem|夜勤/i.test(userMessage);
  if (isNight) {
    if (language === 'en') {
      return [
        { title: 'Night Shift Warmup & Priority Check', scheduledTime: '18:30', durationMinutes: 45, priority: 'MEDIUM', category: 'WORK', action: 'create' },
        { title: 'Deep Work Block 1 · Core Execution', scheduledTime: '20:00', durationMinutes: 120, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: 'Mid-Shift Break & Hydration', scheduledTime: '00:00', durationMinutes: 45, priority: 'LOW', category: 'HEALTH', fixed: true, action: 'create' },
        { title: 'Deep Work Block 2 · Ship & Verify', scheduledTime: '01:30', durationMinutes: 120, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: 'Shift Wrap-Up & Handover', scheduledTime: '04:30', durationMinutes: 45, priority: 'MEDIUM', category: 'WORK', action: 'create' },
      ];
    }
    if (language === 'ja') {
      return [
        { title: '夜勤スタート＆優先事項の確認', scheduledTime: '18:30', durationMinutes: 45, priority: 'MEDIUM', category: 'WORK', action: 'create' },
        { title: 'ディープワーク第1枠 · 主要タスク', scheduledTime: '20:00', durationMinutes: 120, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: '深夜シフト休憩・リカバリー', scheduledTime: '00:00', durationMinutes: 45, priority: 'LOW', category: 'HEALTH', fixed: true, action: 'create' },
        { title: 'ディープワーク第2枠 · 実装と検証', scheduledTime: '01:30', durationMinutes: 120, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: '夜勤まとめ・引き継ぎ整理', scheduledTime: '04:30', durationMinutes: 45, priority: 'MEDIUM', category: 'WORK', action: 'create' },
      ];
    }
    return [
      { title: 'Khởi động Ca Đêm & Rà soát ưu tiên', scheduledTime: '18:30', durationMinutes: 45, priority: 'MEDIUM', category: 'WORK', action: 'create' },
      { title: 'Deep Work Khối 1 · Tác vụ trọng tâm', scheduledTime: '20:00', durationMinutes: 120, priority: 'HIGH', category: 'WORK', action: 'create' },
      { title: 'Nghỉ giữa ca & Phục hồi năng lượng', scheduledTime: '00:00', durationMinutes: 45, priority: 'LOW', category: 'HEALTH', fixed: true, action: 'create' },
      { title: 'Deep Work Khối 2 · Triển khai & Kiểm thử', scheduledTime: '01:30', durationMinutes: 120, priority: 'HIGH', category: 'WORK', action: 'create' },
      { title: 'Tổng kết Ca Đêm & Bàn giao', scheduledTime: '04:30', durationMinutes: 45, priority: 'MEDIUM', category: 'WORK', action: 'create' },
    ];
  }

  if (/\b(?:xếp|chia|lên|tạo|thêm|lập|plan|schedule|add|create)\b|\/lich/i.test(userMessage)) {
    if (language === 'en') {
      return [
        { title: 'Top Priority Deep Work Block', scheduledTime: '09:00', durationMinutes: 90, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: 'Midday Break & Recharge', scheduledTime: '12:00', durationMinutes: 60, priority: 'LOW', category: 'HEALTH', fixed: true, action: 'create' },
        { title: 'Execution & Follow-up Sprint', scheduledTime: '14:00', durationMinutes: 90, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: 'Daily Wrap-up & Tomorrow Prep', scheduledTime: '17:00', durationMinutes: 30, priority: 'MEDIUM', category: 'WORK', action: 'create' },
      ];
    }
    if (language === 'ja') {
      return [
        { title: '最優先ディープワーク集中枠', scheduledTime: '09:00', durationMinutes: 90, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: '昼休憩・リフレッシュ', scheduledTime: '12:00', durationMinutes: 60, priority: 'LOW', category: 'HEALTH', fixed: true, action: 'create' },
        { title: '午後スプリント＆レビュー', scheduledTime: '14:00', durationMinutes: 90, priority: 'HIGH', category: 'WORK', action: 'create' },
        { title: '本日の振り返り・翌日の準備', scheduledTime: '17:00', durationMinutes: 30, priority: 'MEDIUM', category: 'WORK', action: 'create' },
      ];
    }
    return [
      { title: 'Khối Deep Work · Việc trọng tâm số 1', scheduledTime: '09:00', durationMinutes: 90, priority: 'HIGH', category: 'WORK', action: 'create' },
      { title: 'Nghỉ trưa & Nạp lại năng lượng', scheduledTime: '12:00', durationMinutes: 60, priority: 'LOW', category: 'HEALTH', fixed: true, action: 'create' },
      { title: 'Triển khai & Xử lý đầu việc ưu tiên', scheduledTime: '14:00', durationMinutes: 90, priority: 'HIGH', category: 'WORK', action: 'create' },
      { title: 'Tổng kết tiến độ & Chuẩn bị ngày mai', scheduledTime: '17:00', durationMinutes: 30, priority: 'MEDIUM', category: 'WORK', action: 'create' },
    ];
  }
  return [];
}

function extractTimeBlocksFromMarkdown(text: string): ProposedTaskItem[] {
  const items: ProposedTaskItem[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/\*\*([^*]+)\*\*/g, '$1');
    if (!line || /^\|?(\s*:?-+:?\s*\|)+$/.test(line)) continue;
    const match = line.match(/(?:^|\|\s*|[-*•]\s*|\d+[.)]\s*)(?:\[)?([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)(?:\s*(?:-|–|—|~|to|đến)\s*(?:[01]?\d|2[0-3])\s*[:h]\s*[0-5]\d)?(?:\])?\s*(?:[:|–—-]\s*|\s+)(.+)/i);
    if (!match) continue;
    const scheduledTime = `${match[1].padStart(2, '0')}:${match[2]}`;
    const rawTitle = match[3]
      .replace(/\|.*$/, '')
      .replace(/^[:|–—-]+\s*/, '')
      .trim()
      .slice(0, 120);
    if (rawTitle.length < 3) continue;
    const priority: 'LOW' | 'MEDIUM' | 'HIGH' = /ưu tiên|khẩn|trọng tâm|deep work|high|deploy|priority/i.test(rawTitle) ? 'HIGH' : /nghỉ|break|thư giãn|rest|休憩/i.test(rawTitle) ? 'LOW' : 'MEDIUM';
    const category: 'WORK' | 'HEALTH' = /nghỉ|break|thư giãn|rest|休憩/i.test(rawTitle) ? 'HEALTH' : 'WORK';
    items.push({ title: rawTitle, scheduledTime, priority, category, action: 'create' });
    if (items.length >= 12) break;
  }
  return items;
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
    const rawDue = typeof obj.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dueDate.trim()) ? obj.dueDate.trim() : undefined;
    items.push({
      title,
      scheduledTime: normalizeTime(obj.scheduledTime ?? obj.dueTime),
      ...(rawDue ? { dueDate: rawDue } : {}),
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
  if (intent === 'general_chat' && !blockMatch?.[1]) {
    return { reply: cleanReply, proposedTasks: [] };
  }
  if (blockMatch?.[1]) {
    try {
      const parsed = JSON.parse(blockMatch[1].replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim());
      const normalized = normalizeProposedTaskList(parsed);
      if (normalized.length > 0) return { reply: cleanReply, proposedTasks: normalized };
    } catch {
      // fall through to markdown extraction
    }
  }
  return { reply: cleanReply, proposedTasks: extractTimeBlocksFromMarkdown(cleanReply) };
}
