import type { BreakPreference, EnergyPeak, PlanningStyle } from '../types/models';

export const COMPANION_NAME_PRESETS = ['Claude', 'Nova', 'Aria', 'Sage'] as const;

export const COMPANION_PERSONA_PRESETS = [
  { id: 'Điềm tĩnh chuẩn Claude', desc: 'Sâu sắc, điềm tĩnh, phân tích rõ ràng và tinh tế' },
  { id: 'Ấm áp & Thấu hiểu', desc: 'Nhẹ nhàng, lắng nghe, khích lệ bền bỉ không áp lực' },
  { id: 'Ngắn gọn & Thực tế', desc: 'Đi thẳng trọng tâm, ưu tiên hành động và kết quả' },
] as const;

export const USER_ADDRESSING_PRESETS = [
  'Mình – Bạn',
  'Tôi – Bạn',
  'Trợ lý – Sếp',
  'Em – Anh/Chị',
] as const;

export const PRIORITY_GOAL_PRESETS = [
  'Học tập & Nghiên cứu',
  'Tăng hiệu suất công việc',
  'Cân bằng sức khỏe & nghỉ ngơi',
  'Xây dựng dự án cá nhân',
] as const;

export const ENERGY_PEAK_OPTIONS: { id: EnergyPeak; label: string; hint: string }[] = [
  { id: 'MORNING', label: 'Buổi sáng', hint: '07:00 – 12:00 · Tỉnh táo nhất' },
  { id: 'AFTERNOON', label: 'Buổi chiều', hint: '13:00 – 17:30 · Ổn định sâu' },
  { id: 'EVENING', label: 'Buổi tối', hint: '18:00 – 22:00 · Yên tĩnh tập trung' },
  { id: 'NIGHT_OWL', label: 'Cú đêm', hint: 'Sau 21:00 · Sáng tạo ban đêm' },
];

export const BREAK_PREFERENCE_OPTIONS: { id: BreakPreference; label: string; hint: string }[] = [
  { id: 'POMODORO_25_5', label: 'Pomodoro 25/5', hint: '25p làm · 5p thở' },
  { id: 'DEEP_50_10', label: 'Deep Work 50/10', hint: '50p sâu · 10p nghỉ' },
  { id: 'FLEXIBLE', label: 'Linh hoạt theo ngành', hint: 'Tự cân đối theo độ khó' },
];

export const PLANNING_STYLE_OPTIONS: { id: PlanningStyle; label: string; hint: string }[] = [
  { id: 'STRICT_TIMEBLOCK', label: 'Time-block chi tiết', hint: 'Xếp giờ từng việc không chồng chéo' },
  { id: 'TOP_3_PRIORITY', label: 'Chốt Top 3 trọng tâm', hint: 'Chỉ khóa 3 việc quan trọng nhất' },
  { id: 'GENTLE_REMINDER', label: 'Nhắc nhẹ thoáng lịch', hint: 'Chừa nhiều khoảng thở tự nhiên' },
];
