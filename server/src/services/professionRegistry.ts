import type { Task } from '@prisma/client';
import type { AIVibe, Profession } from '../schemas/apiSchemas';

export type TaskCategoryType = 'WORK' | 'STUDY' | 'HEALTH' | 'PERSONAL';
export type TaskPriorityType = 'LOW' | 'MEDIUM' | 'HIGH';

export interface UserProfileContext {
  profession?: string | null;
  customRoleTitle?: string | null;
  workStartHour?: string | null;
  workEndHour?: string | null;
  dailyFocusGoal?: number | null;
}

interface TagRule {
  pattern: RegExp;
  tag: string;
  category?: TaskCategoryType;
  priority?: TaskPriorityType;
}

export interface ProfessionMeta {
  id: Profession;
  label: string;
  terminology: string;
  vocabulary: string[];
  defaultWorkStartHour: string;
  defaultWorkEndHour: string;
  defaultBlockMinutes: number;
  defaultBreakMinutes: number;
  defaultCategory: TaskCategoryType;
  priorityRules: string;
  guidance: string;
  promptChips: [string, string, string];
  tagRules: TagRule[];
}

export const PROFESSION_PROFILES: Record<Profession, ProfessionMeta> = {
  IT_DEV: {
    id: 'IT_DEV',
    label: 'IT / Lập trình viên',
    terminology: 'Sprint, PR, Code Review, CI/CD, Deploy, Debug, Deep Work',
    vocabulary: ['Sprint', 'PR', 'Code Review', 'CI/CD', 'Deploy', 'Debug', 'Deep Work'],
    defaultWorkStartHour: '09:00',
    defaultWorkEndHour: '18:00',
    defaultBlockMinutes: 75,
    defaultBreakMinutes: 15,
    defaultCategory: 'WORK',
    priorityRules: 'HIGH cho blocker/bug/deploy/feature chính; MEDIUM cho PR review & refactor; LOW cho dọn docs.',
    guidance: 'Ưu tiên Deep Work 75-90 phút không gián đoạn; gom PR review & standup vào đầu hoặc cuối khung giờ.',
    promptChips: [
      'Xếp ưu tiên & time-block sprint hôm nay giúp tôi',
      'Task nào dễ thành blocker cần debug hoặc ship trước?',
      'Chia khung giờ code tập trung & review PR hợp lý',
    ],
    tagRules: [
      { pattern: /bug|fix|hotfix|crash|deploy|prod/i, tag: 'Debug/Deploy', category: 'WORK', priority: 'HIGH' },
      { pattern: /code|api|feature|dev|sprint|pr|review/i, tag: 'Deep Work', category: 'WORK', priority: 'HIGH' },
      { pattern: /test|ci|cd|refactor/i, tag: 'QA/CI', category: 'WORK', priority: 'MEDIUM' },
    ],
  },
  BUSINESS_BA: {
    id: 'BUSINESS_BA',
    label: 'Business / BA / PM',
    terminology: 'SRS, Stakeholder, KPI, UAT, Roadmap, Action Item, Milestone',
    vocabulary: ['SRS', 'Stakeholder', 'KPI', 'UAT', 'Roadmap', 'Action Item', 'Milestone'],
    defaultWorkStartHour: '08:30',
    defaultWorkEndHour: '17:30',
    defaultBlockMinutes: 60,
    defaultBreakMinutes: 15,
    defaultCategory: 'WORK',
    priorityRules: 'HIGH cho deadline stakeholder, chốt SRS & UAT; MEDIUM cho họp sync/báo cáo KPI; LOW cho lưu biên bản.',
    guidance: 'Tách rõ khung giờ phân tích nghiệp vụ/viết SRS khỏi giờ họp stakeholder và theo dõi action item.',
    promptChips: [
      'Chia khung giờ viết SRS & xử lý việc stakeholder hôm nay',
      'Sắp xếp thứ tự ưu tiên theo mức độ ảnh hưởng KPI',
      'Rà soát blocker & đề xuất lịch bàn giao trong ngày',
    ],
    tagRules: [
      { pattern: /srs|uat|kpi|stakeholder|khách hàng|hợp đồng/i, tag: 'Stakeholder', category: 'WORK', priority: 'HIGH' },
      { pattern: /họp|sync|báo cáo|roadmap|milestone/i, tag: 'Điều phối', category: 'WORK', priority: 'MEDIUM' },
    ],
  },
  STUDENT: {
    id: 'STUDENT',
    label: 'Sinh viên / Học tập',
    terminology: 'Pomodoro, Deadline, Ôn thi, Flashcard, Note-taking, Tiểu luận',
    vocabulary: ['Pomodoro', 'Deadline', 'Ôn thi', 'Flashcard', 'Note-taking', 'Tiểu luận'],
    defaultWorkStartHour: '08:00',
    defaultWorkEndHour: '21:30',
    defaultBlockMinutes: 50,
    defaultBreakMinutes: 10,
    defaultCategory: 'STUDY',
    priorityRules: 'HIGH cho bài tập sắp hạn/thi cử; MEDIUM cho đọc giáo trình & flashcard; LOW cho sắp tài liệu.',
    guidance: 'Chia nhỏ thành phiên Pomodoro 50/10; đẩy môn khó hoặc bài sắp hạn lên khung giờ tỉnh táo nhất.',
    promptChips: [
      'Lập lịch Pomodoro & time-block ôn thi hôm nay',
      'Deadline hoặc môn học nào nên ưu tiên xử lý trước?',
      'Gợi ý phân bổ giờ học nhẹ nhàng tránh quá tải',
    ],
    tagRules: [
      { pattern: /thi|exam|nộp|deadline|tiểu luận|đồ án/i, tag: 'Deadline Học tập', category: 'STUDY', priority: 'HIGH' },
      { pattern: /ôn|học|flashcard|đọc|bài giảng|pomodoro/i, tag: 'Ôn tập', category: 'STUDY', priority: 'MEDIUM' },
    ],
  },
  CREATIVE: {
    id: 'CREATIVE',
    label: 'Sáng tạo / Thiết kế',
    terminology: 'Moodboard, Concept, Brief, Draft, Iterate, Polish, Flow State',
    vocabulary: ['Moodboard', 'Concept', 'Brief', 'Draft', 'Iterate', 'Polish', 'Flow State'],
    defaultWorkStartHour: '09:30',
    defaultWorkEndHour: '18:30',
    defaultBlockMinutes: 75,
    defaultBreakMinutes: 15,
    defaultCategory: 'WORK',
    priorityRules: 'HIGH cho chốt brief & bàn giao bản final; MEDIUM cho concept/draft; LOW cho gom moodboard.',
    guidance: 'Dành giờ năng lượng sáng tạo cao cho ideation/concept; gom chỉnh sửa chi tiết và xuất file vào cuối buổi.',
    promptChips: [
      'Chia khung giờ giữ Flow State & hoàn thiện Concept',
      'Xếp thứ tự task từ Moodboard đến Polish hợp lý',
      'Gợi ý cách bắt đầu nhanh khi bị bí ý tưởng sáng tạo',
    ],
    tagRules: [
      { pattern: /brief|chốt|bàn giao|final|client|concept/i, tag: 'Concept/Bàn giao', category: 'WORK', priority: 'HIGH' },
      { pattern: /moodboard|draft|vẽ|thiết kế|edit|polish/i, tag: 'Flow State', category: 'WORK', priority: 'MEDIUM' },
    ],
  },
  FITNESS_LIFESTYLE: {
    id: 'FITNESS_LIFESTYLE',
    label: 'Fitness / Sức khỏe & Lối sống',
    terminology: 'Set, Rep, Cardio, Recovery, Hydration, Macro, Streak',
    vocabulary: ['Set', 'Rep', 'Cardio', 'Recovery', 'Hydration', 'Macro', 'Streak'],
    defaultWorkStartHour: '06:30',
    defaultWorkEndHour: '21:00',
    defaultBlockMinutes: 45,
    defaultBreakMinutes: 15,
    defaultCategory: 'HEALTH',
    priorityRules: 'HIGH cho buổi tập chính & dinh dưỡng trọng tâm; MEDIUM cho cardio/chuẩn bị bữa; LOW cho giãn cơ.',
    guidance: 'Cân đối nhịp sinh học giữa giờ vận động, chuẩn bị dinh dưỡng Macro và thời gian phục hồi cơ thể.',
    promptChips: [
      'Sắp xếp khung giờ tập luyện, ăn uống & công việc chính',
      'Việc nào giúp giữ vững streak kỷ luật hôm nay?',
      'Đề xuất lịch nhẹ nhàng cân bằng năng lượng cuối ngày',
    ],
    tagRules: [
      { pattern: /tập|gym|chạy|cardio|squat|workout/i, tag: 'Vận động', category: 'HEALTH', priority: 'HIGH' },
      { pattern: /ăn|macro|protein|nước|ngủ|giãn cơ|recovery/i, tag: 'Dinh dưỡng/Phục hồi', category: 'HEALTH', priority: 'MEDIUM' },
    ],
  },
  HEALTHCARE: {
    id: 'HEALTHCARE',
    label: 'Bác sĩ / Y tế & Lâm sàng',
    terminology: 'Ca trực, Giao ban, Khám lâm sàng, Hội chẩn, Hồ sơ bệnh án, Y lệnh, Cận lâm sàng',
    vocabulary: ['Ca trực', 'Giao ban', 'Khám lâm sàng', 'Hội chẩn', 'Hồ sơ bệnh án', 'Y lệnh', 'Cận lâm sàng'],
    defaultWorkStartHour: '07:00',
    defaultWorkEndHour: '17:00',
    defaultBlockMinutes: 45,
    defaultBreakMinutes: 15,
    defaultCategory: 'WORK',
    priorityRules: 'HIGH cho cấp cứu, hội chẩn, khám lâm sàng & y lệnh gấp; MEDIUM cho cận lâm sàng & bệnh án; LOW cho đọc y khoa.',
    guidance: 'Ưu tiên an toàn người bệnh: xếp giao ban và khám lâm sàng vào đầu giờ sáng, tách khối bệnh án và nghỉ giữa ca.',
    promptChips: [
      'Sắp xếp khung giờ khám bệnh, hội chẩn & cập nhật bệnh án',
      'Ca bệnh hoặc y lệnh nào cần ưu tiên xử lý trước?',
      'Chia lịch ca trực & thời gian nghỉ phục hồi hợp lý',
    ],
    tagRules: [
      { pattern: /cấp cứu|hội chẩn|y lệnh|khám|phẫu thuật|ca trực|giao ban/i, tag: 'Lâm sàng/Khám chữa', category: 'WORK', priority: 'HIGH' },
      { pattern: /bệnh án|cận lâm sàng|xét nghiệm|đơn thuốc|tái khám/i, tag: 'Hồ sơ bệnh án', category: 'WORK', priority: 'MEDIUM' },
      { pattern: /nghỉ|phục hồi|trực đêm|uống nước|y khoa/i, tag: 'Sức khỏe kíp trực', category: 'HEALTH', priority: 'MEDIUM' },
    ],
  },
  CUSTOM: {
    id: 'CUSTOM',
    label: 'Chuyên môn tùy chỉnh',
    terminology: 'Ưu tiên trọng tâm, Khung giờ tập trung, Bàn giao, Rà soát mục tiêu',
    vocabulary: ['Ưu tiên trọng tâm', 'Khung giờ tập trung', 'Bàn giao', 'Rà soát mục tiêu'],
    defaultWorkStartHour: '08:30',
    defaultWorkEndHour: '17:30',
    defaultBlockMinutes: 60,
    defaultBreakMinutes: 15,
    defaultCategory: 'WORK',
    priorityRules: 'HIGH cho việc có hạn chót hoặc tác động mục tiêu chính; MEDIUM cho phối hợp; LOW cho hành chính.',
    guidance: 'Tập trung xử lý nhóm việc đòn bẩy cao trong khung giờ vàng và gom việc hành chính vào cuối ngày.',
    promptChips: [
      'Phân tích công việc & chia khung giờ làm việc hôm nay',
      'Đề xuất 3 việc ưu tiên cao nhất cần làm ngay',
      'Tổng kết tiến độ & điều chỉnh lịch thời gian còn lại',
    ],
    tagRules: [
      { pattern: /gấp|khẩn|hạn|deadline|quan trọng|trình|nộp/i, tag: 'Trọng tâm', category: 'WORK', priority: 'HIGH' },
      { pattern: /họp|gặp|gọi|trao đổi|kiểm tra/i, tag: 'Phối hợp', category: 'WORK', priority: 'MEDIUM' },
    ],
  },
};

export const VIBE_TONES: Record<AIVibe, string> = {
  IT_CODER: 'Giọng điệu thân thiện, thông minh, súc tích, thực tế và tôn trọng đúng ngữ cảnh chuyên môn.',
  GYMER_BRO: 'Giọng điệu năng lượng cao, quyết đoán, truyền lửa kỷ luật từng bước nhưng vẫn chuẩn mực nghề nghiệp.',
};

export function normalizeProfession(val?: string | null): Profession {
  return val && val in PROFESSION_PROFILES ? (val as Profession) : 'IT_DEV';
}

export function getProfessionMeta(profile?: UserProfileContext): ProfessionMeta {
  const id = normalizeProfession(profile?.profession);
  const base = PROFESSION_PROFILES[id];
  if (id === 'CUSTOM' && profile?.customRoleTitle?.trim()) {
    const customLabel = profile.customRoleTitle.trim();
    return { ...base, label: customLabel, terminology: `Chuyên môn ${customLabel}, Ưu tiên trọng tâm, Khung giờ tập trung, Bàn giao` };
  }
  return base;
}

export function inferProfessionTaskMeta(
  title: string,
  profile?: UserProfileContext
): { category: TaskCategoryType; priority: TaskPriorityType; labels: string[] } {
  const meta = getProfessionMeta(profile);
  let category: TaskCategoryType = meta.defaultCategory;
  let priority: TaskPriorityType = 'MEDIUM';
  const labels = new Set<string>();
  for (const rule of meta.tagRules) {
    if (rule.pattern.test(title)) {
      labels.add(rule.tag);
      if (rule.category) category = rule.category;
      if (rule.priority) priority = rule.priority;
    }
  }
  if (labels.size === 0) labels.add(meta.vocabulary[0] ?? meta.label);
  return { category, priority, labels: Array.from(labels) };
}

export function buildDynamicSystemPrompt(vibe: AIVibe, profile?: UserProfileContext): string {
  const meta = getProfessionMeta(profile);
  const start = profile?.workStartHour || meta.defaultWorkStartHour;
  const end = profile?.workEndHour || meta.defaultWorkEndHour;
  const focusGoal = profile?.dailyFocusGoal || 4;
  return [
    'Bạn là Trợ lý AI điều phối công việc tự hành trong Pixel Planner.',
    VIBE_TONES[vibe] ?? VIBE_TONES.IT_CODER,
    `Ngành nghề/vai trò hiện tại: "${meta.label}".`,
    `Chỉ sử dụng từ vựng phù hợp ngành này (${meta.terminology}); tuyệt đối không dùng thuật ngữ của ngành khác.`,
    `Khung giờ năng suất chính: ${start}–${end} (mục tiêu ${focusGoal} phiên tập trung/ngày, mỗi phiên ~${meta.defaultBlockMinutes} phút).`,
    `Quy tắc ưu tiên: ${meta.priorityRules}`,
    `Nguyên tắc điều phối: ${meta.guidance}`,
    'Luôn phản hồi bằng tiếng Việt tự nhiên, ngắn gọn, rõ ràng.',
  ].join(' ');
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? 540 : h * 60 + m;
}

export function fromMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, total));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export function buildOfflineTimeBlockPlan(
  pendingTasks: Task[],
  completedCount: number,
  totalCount: number,
  profile?: UserProfileContext
): string {
  const meta = getProfessionMeta(profile);
  const startMin = toMinutes(profile?.workStartHour || meta.defaultWorkStartHour);
  const endMin = Math.max(startMin + 90, toMinutes(profile?.workEndHour || meta.defaultWorkEndHour));
  const focusGoal = profile?.dailyFocusGoal || 4;
  if (pendingTasks.length === 0) {
    return `[${meta.label}] Tiến độ ${completedCount}/${totalCount} việc đã hoàn tất! Bạn sẵn sàng nghỉ ngơi hoặc thêm việc cho khung ${fromMinutes(startMin)}–${fromMinutes(endMin)}.`;
  }
  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const sorted = [...pendingTasks].sort((a, b) => (weight[b.priority] ?? 1) - (weight[a.priority] ?? 1) || (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99'));
  const maxSlots = Math.min(sorted.length, Math.max(3, focusGoal));
  const blockLen = Math.max(30, Math.min(meta.defaultBlockMinutes, Math.floor((endMin - startMin) / maxSlots)));
  let cursor = startMin;
  const lines = sorted.slice(0, maxSlots).map((task, idx) => {
    const slotStart = task.dueTime || fromMinutes(cursor);
    const slotStartMin = toMinutes(slotStart);
    const slotEnd = fromMinutes(slotStartMin + blockLen);
    if (!task.dueTime) cursor = Math.min(endMin, slotStartMin + blockLen + meta.defaultBreakMinutes);
    return `${idx + 1}. [${slotStart}–${slotEnd}] "${task.title}" (${task.priority})`;
  });
  return [`Gợi ý Time-blocking (${meta.label} · ${focusGoal} phiên):`, ...lines].join('\n');
}
