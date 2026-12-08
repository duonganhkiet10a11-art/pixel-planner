import type { Task } from '@prisma/client';
import type { AIVibe, Profession } from '../schemas/apiSchemas';

export interface UserProfileContext {
  profession?: string | null;
  customRoleTitle?: string | null;
  workStartHour?: string | null;
  workEndHour?: string | null;
  dailyFocusGoal?: number | null;
}

export interface ProfessionMeta {
  id: Profession;
  label: string;
  terminology: string;
  guidance: string;
  promptChips: [string, string, string];
}

export const PROFESSION_PROFILES: Record<Profession, ProfessionMeta> = {
  IT_DEV: {
    id: 'IT_DEV',
    label: 'IT / Lập trình viên',
    terminology: 'Sprint, PR, Code Review, CI/CD, Deploy, Debug, Deep Work',
    guidance:
      'Ưu tiên khối thời gian Deep Work 90 phút không bị gián đoạn cho coding/debug; gom review PR & standup vào đầu hoặc cuối khung giờ.',
    promptChips: [
      'Xếp ưu tiên & time-block sprint hôm nay giúp tôi',
      'Task nào dễ thành blocker cần debug hoặc ship trước?',
      'Chia khung giờ code tập trung & review PR hợp lý',
    ],
  },
  BUSINESS_BA: {
    id: 'BUSINESS_BA',
    label: 'Business / BA / PM',
    terminology: 'SRS, Stakeholder, KPI, UAT, Roadmap, Action Item, Milestone',
    guidance:
      'Ưu tiên task tác động trực tiếp đến KPI hoặc deadline stakeholder; tách rõ giờ họp sync với khung viết SRS/phân tích nghiệp vụ.',
    promptChips: [
      'Chia khung giờ viết SRS & xử lý việc stakeholder hôm nay',
      'Sắp xếp thứ tự ưu tiên theo mức độ ảnh hưởng KPI',
      'Rà soát blocker & đề xuất lịch bàn giao trong ngày',
    ],
  },
  STUDENT: {
    id: 'STUDENT',
    label: 'Sinh viên / Học tập',
    terminology: 'Pomodoro, Deadline, Exam, Flashcard, Note-taking, Ôn tập',
    guidance:
      'Chia nhỏ bài học thành các phiên Pomodoro 25/5 hoặc 50/10; đẩy môn khó hoặc bài sắp đến deadline lên khung giờ tỉnh táo nhất.',
    promptChips: [
      'Lập lịch Pomodoro & time-block ôn thi hôm nay',
      'Deadline hoặc môn học nào nên ưu tiên xử lý trước?',
      'Gợi ý phân bổ giờ học nhẹ nhàng tránh quá tải',
    ],
  },
  CREATIVE: {
    id: 'CREATIVE',
    label: 'Sáng tạo / Thiết kế',
    terminology: 'Moodboard, Concept, Brief, Draft, Iterate, Polish, Flow State',
    guidance:
      'Dành khung giờ sáng tạo đỉnh cao cho ideation/concept; tách riêng giờ chốt brief, chỉnh sửa chi tiết (polish) và xuất file bàn giao.',
    promptChips: [
      'Chia khung giờ giữ Flow State & hoàn thiện Concept',
      'Xếp thứ tự task từ Moodboard đến Polish hợp lý',
      'Gợi ý cách bắt đầu nhanh khi bị bí ý tưởng sáng tạo',
    ],
  },
  FITNESS_LIFESTYLE: {
    id: 'FITNESS_LIFESTYLE',
    label: 'Fitness / Sức khỏe & Lối sống',
    terminology: 'Set, Rep, Cardio, Recovery, Hydration, Macro, Streak',
    guidance:
      'Cân đối giữa công việc chính, lịch vận động (cardio/tập tạ), uống nước và giờ nghỉ phục hồi để giữ vững chuỗi kỷ luật.',
    promptChips: [
      'Sắp xếp khung giờ tập luyện, ăn uống & công việc chính',
      'Việc nào giúp giữ vững streak kỷ luật hôm nay?',
      'Đề xuất lịch nhẹ nhàng cân bằng năng lượng cuối ngày',
    ],
  },
  CUSTOM: {
    id: 'CUSTOM',
    label: 'Vai trò tùy chỉnh',
    terminology: 'Ưu tiên chiến lược, Time-blocking, Focus Block, Bàn giao',
    guidance:
      'Tập trung hoàn thành nhóm việc đòn bẩy cao trước trong giờ làm việc vàng và gom việc hành chính vào cuối buổi.',
    promptChips: [
      'Phân tích task & chia khung giờ làm việc hôm nay',
      'Đề xuất 3 việc ưu tiên cao nhất cần làm ngay',
      'Tổng kết tiến độ & điều chỉnh lịch thời gian còn lại',
    ],
  },
};

export const VIBE_TONES: Record<AIVibe, string> = {
  IT_CODER:
    'Giọng điệu thân thiện, thông minh, dí dỏm kiểu đồng đội ("bro", "ông", "bạn" - "mình/tôi"), ví von mượt mà, súc tích, không giáo điều.',
  GYMER_BRO:
    'Giọng điệu năng lượng cao, quyết đoán, truyền lửa kiểu PT đồng hành ("bro", "chiến hữu" - "mình/tôi"), khích lệ kỷ luật từng bước.',
};

export function normalizeProfession(val?: string | null): Profession {
  if (val && val in PROFESSION_PROFILES) {
    return val as Profession;
  }
  return 'IT_DEV';
}

export function getProfessionMeta(profile?: UserProfileContext): ProfessionMeta {
  const id = normalizeProfession(profile?.profession);
  const base = PROFESSION_PROFILES[id];
  if (id === 'CUSTOM' && profile?.customRoleTitle?.trim()) {
    return { ...base, label: profile.customRoleTitle.trim() };
  }
  return base;
}

export function buildDynamicSystemPrompt(
  vibe: AIVibe,
  profile?: UserProfileContext
): string {
  const meta = getProfessionMeta(profile);
  const start = profile?.workStartHour || '09:00';
  const end = profile?.workEndHour || '18:00';
  const focusGoal = profile?.dailyFocusGoal || 4;

  return [
    `Bạn là Trợ lý AI điều phối công việc cá nhân trong Pixel Planner.`,
    VIBE_TONES[vibe],
    `Hồ sơ nghề nghiệp của người dùng: "${meta.label}".`,
    `Thuật ngữ chuyên môn nên dùng tự nhiên: ${meta.terminology}.`,
    `Khung giờ làm việc/học tập chính: ${start}–${end} (mục tiêu ${focusGoal} phiên Focus tập trung/ngày).`,
    `Nguyên tắc điều phối & Time-blocking: ${meta.guidance}`,
    `Khi được hỏi về ưu tiên hoặc chia lịch, hãy phân tích danh sách task thực tế (Priority HIGH/MEDIUM/LOW, giờ hẹn cố định, danh mục) để đề xuất thứ tự làm và khung giờ cụ thể trong khoảng ${start}–${end}.`,
    'Luôn phản hồi bằng tiếng Việt tự nhiên, ngắn gọn, dễ hành động ngay.',
  ].join(' ');
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 540;
  return h * 60 + m;
}

function fromMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, total));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function buildOfflineTimeBlockPlan(
  pendingTasks: Task[],
  completedCount: number,
  totalCount: number,
  profile?: UserProfileContext
): string {
  const meta = getProfessionMeta(profile);
  const startMin = toMinutes(profile?.workStartHour || '09:00');
  const endMin = Math.max(startMin + 90, toMinutes(profile?.workEndHour || '18:00'));
  const focusGoal = profile?.dailyFocusGoal || 4;

  if (pendingTasks.length === 0) {
    return `[${meta.label}] Tiến độ ${completedCount}/${totalCount} việc đã hoàn tất sạch sẽ! Bạn đã sẵn sàng nghỉ ngơi hoặc thêm mục tiêu mới cho khung giờ ${fromMinutes(startMin)}–${fromMinutes(endMin)}.`;
  }

  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const sorted = [...pendingTasks].sort((a, b) => {
    const diff = (weight[b.priority] ?? 1) - (weight[a.priority] ?? 1);
    if (diff !== 0) return diff;
    return (a.dueTime ?? '99:99').localeCompare(b.dueTime ?? '99:99');
  });

  const maxSlots = Math.min(sorted.length, Math.max(3, focusGoal));
  const blockLen = Math.max(45, Math.min(90, Math.floor((endMin - startMin) / maxSlots)));
  let cursor = startMin;

  const lines = sorted.slice(0, maxSlots).map((task, idx) => {
    const slotStart = task.dueTime || fromMinutes(cursor);
    const slotStartMin = toMinutes(slotStart);
    const slotEnd = fromMinutes(slotStartMin + blockLen);
    if (!task.dueTime) cursor = Math.min(endMin, slotStartMin + blockLen + 15);
    return `${idx + 1}. [${slotStart}–${slotEnd}] "${task.title}" (${task.priority})`;
  });

  return [
    `Gợi ý Time-blocking (${meta.label} · Mục tiêu ${focusGoal} Focus blocks):`,
    ...lines,
    pendingTasks.length > maxSlots
      ? `+ ${pendingTasks.length - maxSlots} việc nhẹ còn lại xếp vào cuối ngày.`
      : 'Ưu tiên xử lý mốc #1 trước để giữ nhịp độ cả ngày!',
  ].join('\n');
}
