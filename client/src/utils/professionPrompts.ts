import { getActiveLanguage } from '../i18n/I18nContext';
import { EN_PROFESSIONS, JA_PROFESSIONS } from '../i18n/professionLocales';
import type {
  Profession,
  TaskCategory,
  TaskPriority,
  UserSetting,
} from '../types/models';

export interface QuickTaskTemplate {
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueTime?: string;
}

export interface ClientProfessionOption {
  id: Profession;
  label: string;
  shortLabel: string;
  description: string;
  keywords: string;
  greeting: string;
  promptChips: [string, string, string];
  quickTemplates: [QuickTaskTemplate, QuickTaskTemplate, QuickTaskTemplate];
}

export const DEFAULT_USER_SETTING: UserSetting = {
  id: 1,
  sfxEnabled: false,
  sfxVolume: 0.25,
  bgmEnabled: false,
  bgmVolume: 0,
  currentBgmTrack: 'none',
  motivationEnabled: true,
  aiVibe: 'CALM_FOCUS',
  displayName: '',
  profession: 'IT_DEV',
  customRoleTitle: null,
  companionName: 'Claude',
  companionPersona: 'Điềm tĩnh chuẩn Claude',
  userAddressing: 'Mình – Bạn',
  energyPeak: 'MORNING',
  breakPreference: 'DEEP_50_10',
  planningStyle: 'STRICT_TIMEBLOCK',
  topPriorities: ['Tăng hiệu suất công việc'],
  dailyBriefingNote: '',
  aiProvider: 'freellmapi',
  localAiUrl: 'http://localhost:3002/v1',
  localAiModel: 'auto',
  fastLocalModel: 'auto:fast',
  deepLocalModel: 'auto:balanced',
  localOnlyLock: false,
  ragFolderPath: '',
  workStartHour: '09:00',
  workEndHour: '18:00',
  dailyFocusGoal: 4,
  onboardingCompleted: false,
  theme: 'PASTEL_CREAM',
  morningBriefTime: '07:30',
  eveningReviewTime: '21:30',
};

export const PROFESSION_OPTIONS: Record<Profession, ClientProfessionOption> = {
  IT_DEV: {
    id: 'IT_DEV',
    label: 'Lập trình viên IT',
    shortLabel: 'IT / Dev',
    description: 'Ưu tiên Deep Work, Sprint, PR & Deploy mượt mà',
    keywords: 'Sprint · PR · Deploy',
    greeting: 'Cùng giữ nhịp tập trung sâu và hoàn thành gọn các đầu việc ưu tiên hôm nay.',
    promptChips: [
      'Xếp ưu tiên & time-block sprint hôm nay giúp tôi',
      'Task nào dễ thành blocker cần debug hoặc ship trước?',
      'Chia khung giờ code tập trung & review PR hợp lý',
    ],
    quickTemplates: [
      { title: 'Standup & Review Pull Request', category: 'WORK', priority: 'HIGH', dueTime: '09:15' },
      { title: 'Deep Work: Coding Feature chính', category: 'WORK', priority: 'HIGH', dueTime: '10:00' },
      { title: 'Kiểm thử CI/CD & Dọn tech debt', category: 'WORK', priority: 'MEDIUM', dueTime: '16:00' },
    ],
  },
  BUSINESS_BA: {
    id: 'BUSINESS_BA',
    label: 'Business Analyst / PM',
    shortLabel: 'BA / PM',
    description: 'Tối ưu viết SRS, họp Stakeholder & theo sát KPI',
    keywords: 'SRS · Stakeholder · KPI',
    greeting: 'Chào chiến lược gia! Mọi SRS, Stakeholder & KPI hôm nay đã sẵn sàng gọn gàng.',
    promptChips: [
      'Chia khung giờ viết SRS & xử lý việc stakeholder hôm nay',
      'Sắp xếp thứ tự ưu tiên theo mức độ ảnh hưởng KPI',
      'Rà soát blocker & đề xuất lịch bàn giao trong ngày',
    ],
    quickTemplates: [
      { title: 'Soạn thảo & Cập nhật tài liệu SRS', category: 'WORK', priority: 'HIGH', dueTime: '09:30' },
      { title: 'Họp Sync Stakeholder & Chốt scope', category: 'WORK', priority: 'HIGH', dueTime: '14:00' },
      { title: 'Kiểm tra UAT & Action Items cuối ngày', category: 'WORK', priority: 'MEDIUM', dueTime: '16:30' },
    ],
  },
  STUDENT: {
    id: 'STUDENT',
    label: 'Sinh viên / Nghiên cứu',
    shortLabel: 'Sinh viên',
    description: 'Học theo Pomodoro, bám sát Deadline & ôn thi Exam',
    keywords: 'Pomodoro · Deadline · Exam',
    greeting: 'Chào bạn học chăm chỉ! Chia nhỏ bài tập thành từng phiên Pomodoro nhẹ nhàng thôi.',
    promptChips: [
      'Lập lịch Pomodoro & time-block ôn thi hôm nay',
      'Deadline hoặc môn học nào nên ưu tiên xử lý trước?',
      'Gợi ý phân bổ giờ học nhẹ nhàng tránh quá tải',
    ],
    quickTemplates: [
      { title: '2 phiên Pomodoro ôn tập môn trọng tâm', category: 'STUDY', priority: 'HIGH', dueTime: '09:00' },
      { title: 'Hoàn thành bài tập / Lab sắp hạn', category: 'STUDY', priority: 'HIGH', dueTime: '14:30' },
      { title: 'Tổng hợp Note-taking & Flashcard', category: 'STUDY', priority: 'LOW', dueTime: '20:00' },
    ],
  },
  CREATIVE: {
    id: 'CREATIVE',
    label: 'Thiết kế / Sáng tạo',
    shortLabel: 'Creative',
    description: 'Giữ Flow State từ Moodboard, Concept đến Polish',
    keywords: 'Moodboard · Concept · Polish',
    greeting: 'Chào người nghệ sĩ! Bảo vệ Flow State cho Moodboard và Concept rực rỡ hôm nay nhé.',
    promptChips: [
      'Chia khung giờ giữ Flow State & hoàn thiện Concept',
      'Xếp thứ tự task từ Moodboard đến Polish hợp lý',
      'Gợi ý cách bắt đầu nhanh khi bị bí ý tưởng sáng tạo',
    ],
    quickTemplates: [
      { title: 'Nghiên cứu Brief & Dựng Moodboard', category: 'WORK', priority: 'MEDIUM', dueTime: '09:30' },
      { title: 'Phác thảo Concept & Design chính', category: 'WORK', priority: 'HIGH', dueTime: '10:30' },
      { title: 'Polish chi tiết & Xuất file bàn giao', category: 'WORK', priority: 'MEDIUM', dueTime: '16:00' },
    ],
  },
  FITNESS_LIFESTYLE: {
    id: 'FITNESS_LIFESTYLE',
    label: 'Thể hình & Đời sống',
    shortLabel: 'Sức khỏe',
    description: 'Cân bằng công việc, lịch tập, Macro & Streak kỷ luật',
    keywords: 'Set · Cardio · Recovery',
    greeting: 'Giữ vững nhịp sinh học, cân bằng tập luyện, dinh dưỡng và công việc hôm nay.',
    promptChips: [
      'Sắp xếp khung giờ tập luyện, ăn uống & công việc chính',
      'Việc nào giúp giữ vững streak kỷ luật hôm nay?',
      'Đề xuất lịch nhẹ nhàng cân bằng năng lượng cuối ngày',
    ],
    quickTemplates: [
      { title: 'Chuẩn bị bữa ăn đủ Protein & Macro', category: 'HEALTH', priority: 'MEDIUM', dueTime: '08:00' },
      { title: 'Tập luyện chính + Cardio 20 phút', category: 'HEALTH', priority: 'HIGH', dueTime: '17:30' },
      { title: 'Uống đủ 2L nước & Giãn cơ phục hồi', category: 'HEALTH', priority: 'LOW', dueTime: '21:00' },
    ],
  },
  HEALTHCARE: {
    id: 'HEALTHCARE',
    label: 'Bác sĩ / Y tế & Lâm sàng',
    shortLabel: 'Y tế / Bác sĩ',
    description: 'Điều phối ca trực, giao ban, khám bệnh, hội chẩn & hồ sơ bệnh án',
    keywords: 'Ca trực · Hội chẩn · Bệnh án',
    greeting: 'Chào Bác sĩ! Cùng điều phối ca khám, hội chẩn và hồ sơ bệnh án khoa học hôm nay.',
    promptChips: [
      'Sắp xếp khung giờ khám bệnh, hội chẩn & cập nhật bệnh án',
      'Ca bệnh hoặc y lệnh nào cần ưu tiên xử lý trước?',
      'Chia lịch ca trực & thời gian nghỉ phục hồi hợp lý',
    ],
    quickTemplates: [
      { title: 'Giao ban khoa & Rà soát bệnh án nội trú', category: 'WORK', priority: 'HIGH', dueTime: '07:30' },
      { title: 'Khám ngoại trú & Xử lý cận lâm sàng', category: 'WORK', priority: 'HIGH', dueTime: '09:00' },
      { title: 'Hội chẩn liên khoa & Hoàn thiện y lệnh', category: 'HEALTH', priority: 'MEDIUM', dueTime: '14:30' },
    ],
  },
  CUSTOM: {
    id: 'CUSTOM',
    label: 'Tự nhập ngành nghề riêng',
    shortLabel: 'Tùy chỉnh',
    description: 'Tự đặt chức danh và khung giờ năng suất cá nhân hóa',
    keywords: 'Focus Block · Mục tiêu riêng',
    greeting: 'Chào mừng trở lại! Cùng giữ nhịp Focus Block và giải quyết việc ưu tiên hôm nay.',
    promptChips: [
      'Phân tích task & chia khung giờ làm việc hôm nay',
      'Đề xuất 3 việc ưu tiên cao nhất cần làm ngay',
      'Tổng kết tiến độ & điều chỉnh lịch thời gian còn lại',
    ],
    quickTemplates: [
      { title: 'Hoàn thành công việc đòn bẩy cao #1', category: 'WORK', priority: 'HIGH', dueTime: '09:00' },
      { title: 'Xử lý đầu việc giao tiếp & phản hồi', category: 'WORK', priority: 'MEDIUM', dueTime: '14:00' },
      { title: 'Rà soát mục tiêu & Lên lịch ngày mai', category: 'PERSONAL', priority: 'LOW', dueTime: '17:30' },
    ],
  },
};

export function getProfessionOption(
  profession?: Profession | null,
  customRoleTitle?: string | null,
  lang = getActiveLanguage()
): ClientProfessionOption {
  const key: Profession =
    profession && profession in PROFESSION_OPTIONS ? profession : 'IT_DEV';
  const viBase = PROFESSION_OPTIONS[key];
  const loc = lang === 'en' ? EN_PROFESSIONS[key] : lang === 'ja' ? JA_PROFESSIONS[key] : null;
  const base: ClientProfessionOption = loc
    ? {
        ...viBase,
        label: loc.shortLabel,
        shortLabel: loc.shortLabel,
        description: loc.description,
        greeting: loc.greeting,
        promptChips: loc.promptChips,
        quickTemplates: [
          loc.quickTemplates[0] ?? viBase.quickTemplates[0],
          loc.quickTemplates[1] ?? viBase.quickTemplates[1],
          loc.quickTemplates[2] ?? viBase.quickTemplates[2],
        ],
      }
    : viBase;

  if (key === 'CUSTOM' && customRoleTitle?.trim()) {
    const clean = customRoleTitle.trim();
    const customGreeting =
      lang === 'en'
        ? `Welcome ${clean}! Let's plan focused blocks for your top goals today.`
        : lang === 'ja'
          ? `${clean}様、おかえりなさい！重要目標の集中スケジュールを組みましょう。`
          : `Chào ${clean}! Cùng chia khung giờ hợp lý cho các mục tiêu quan trọng hôm nay.`;
    return {
      ...base,
      label: clean,
      shortLabel: clean,
      greeting: customGreeting,
    };
  }
  return base;
}
