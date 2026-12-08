import type { Profession, UserSetting } from '../types/models';

export const DEFAULT_USER_SETTING: UserSetting = {
  id: 1,
  sfxEnabled: true,
  sfxVolume: 0.35,
  bgmEnabled: false,
  bgmVolume: 0,
  currentBgmTrack: 'none',
  motivationEnabled: true,
  aiVibe: 'IT_CODER',
  profession: 'IT_DEV',
  customRoleTitle: null,
  workStartHour: '09:00',
  workEndHour: '18:00',
  dailyFocusGoal: 4,
  theme: 'PASTEL_CREAM',
  morningBriefTime: '07:30',
  eveningReviewTime: '21:30',
};

export interface ClientProfessionOption {
  id: Profession;
  label: string;
  shortLabel: string;
  keywords: string;
  promptChips: [string, string, string];
}

export const PROFESSION_OPTIONS: Record<Profession, ClientProfessionOption> = {
  IT_DEV: {
    id: 'IT_DEV',
    label: 'IT / Lập trình viên',
    shortLabel: 'IT / Dev',
    keywords: 'Sprint, PR, Deploy, Deep Work',
    promptChips: [
      'Xếp ưu tiên & time-block sprint hôm nay giúp tôi',
      'Task nào dễ thành blocker cần debug hoặc ship trước?',
      'Chia khung giờ code tập trung & review PR hợp lý',
    ],
  },
  BUSINESS_BA: {
    id: 'BUSINESS_BA',
    label: 'Business / BA / PM',
    shortLabel: 'BA / PM',
    keywords: 'SRS, Stakeholder, KPI, UAT',
    promptChips: [
      'Chia khung giờ viết SRS & xử lý việc stakeholder hôm nay',
      'Sắp xếp thứ tự ưu tiên theo mức độ ảnh hưởng KPI',
      'Rà soát blocker & đề xuất lịch bàn giao trong ngày',
    ],
  },
  STUDENT: {
    id: 'STUDENT',
    label: 'Sinh viên / Học tập',
    shortLabel: 'Sinh viên',
    keywords: 'Pomodoro, Deadline, Exam',
    promptChips: [
      'Lập lịch Pomodoro & time-block ôn thi hôm nay',
      'Deadline hoặc môn học nào nên ưu tiên xử lý trước?',
      'Gợi ý phân bổ giờ học nhẹ nhàng tránh quá tải',
    ],
  },
  CREATIVE: {
    id: 'CREATIVE',
    label: 'Sáng tạo / Thiết kế',
    shortLabel: 'Creative',
    keywords: 'Moodboard, Concept, Brief, Polish',
    promptChips: [
      'Chia khung giờ giữ Flow State & hoàn thiện Concept',
      'Xếp thứ tự task từ Moodboard đến Polish hợp lý',
      'Gợi ý cách bắt đầu nhanh khi bị bí ý tưởng sáng tạo',
    ],
  },
  FITNESS_LIFESTYLE: {
    id: 'FITNESS_LIFESTYLE',
    label: 'Fitness / Lối sống',
    shortLabel: 'Fitness',
    keywords: 'Set, Cardio, Recovery, Streak',
    promptChips: [
      'Sắp xếp khung giờ tập luyện, ăn uống & công việc chính',
      'Việc nào giúp giữ vững streak kỷ luật hôm nay?',
      'Đề xuất lịch nhẹ nhàng cân bằng năng lượng cuối ngày',
    ],
  },
  CUSTOM: {
    id: 'CUSTOM',
    label: 'Vai trò tùy chỉnh',
    shortLabel: 'Tùy chỉnh',
    keywords: 'Time-blocking, Focus Block, Mục tiêu',
    promptChips: [
      'Phân tích task & chia khung giờ làm việc hôm nay',
      'Đề xuất 3 việc ưu tiên cao nhất cần làm ngay',
      'Tổng kết tiến độ & điều chỉnh lịch thời gian còn lại',
    ],
  },
};

export function getProfessionOption(
  profession?: Profession | null,
  customRoleTitle?: string | null
): ClientProfessionOption {
  const key: Profession =
    profession && profession in PROFESSION_OPTIONS ? profession : 'IT_DEV';
  const base = PROFESSION_OPTIONS[key];
  if (key === 'CUSTOM' && customRoleTitle?.trim()) {
    return { ...base, label: customRoleTitle.trim(), shortLabel: customRoleTitle.trim() };
  }
  return base;
}
