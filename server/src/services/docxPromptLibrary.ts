import type { Profession } from '../schemas/apiSchemas';
import {
  getProfessionMeta,
  normalizeProfession,
  parseTopPriorities,
  type ProfessionMeta,
} from './professionRegistry';

export interface GuideProfileInput {
  companionName?: string | null;
  companionPersona?: string | null;
  userAddressing?: string | null;
  profession?: string | null;
  customRole?: string | null;
  customRoleTitle?: string | null;
  energyPeak?: string | null;
  breakPreference?: string | null;
  planningStyle?: string | null;
  topPriorities?: string | string[] | null;
  dailyBriefingNote?: string | null;
  workStartHour?: string | null;
  workEndHour?: string | null;
  dailyFocusGoal?: number | null;
}

export interface ResolvedGuideProfile {
  companionName: string;
  companionPersona: string;
  userAddressing: string;
  professionId: Profession;
  professionMeta: ProfessionMeta;
  roleTitle: string;
  energyPeak: string;
  energyLabel: string;
  breakPreference: string;
  breakLabel: string;
  planningStyle: string;
  planningLabel: string;
  topPriorities: string[];
  dailyBriefingNote: string;
  workStartHour: string;
  workEndHour: string;
  dailyFocusGoal: number;
  safeFilename: string;
}

export interface PromptGuideItem {
  group: string;
  command: string;
  outcome: string;
}

const ENERGY_LABELS: Record<string, string> = {
  MORNING: 'Buổi sáng (07:00 – 12:00 · Tỉnh táo nhất)',
  AFTERNOON: 'Buổi chiều (13:00 – 17:30 · Ổn định sâu)',
  EVENING: 'Buổi tối (18:00 – 22:00 · Yên tĩnh tập trung)',
  NIGHT_OWL: 'Cú đêm (Sau 21:00 · Sáng tạo ban đêm)',
};

const BREAK_LABELS: Record<string, string> = {
  POMODORO_25_5: 'Pomodoro 25/5 (25 phút tập trung · 5 phút nghỉ)',
  DEEP_50_10: 'Deep Work 50/10 (50 phút sâu · 10 phút thở)',
  FLEXIBLE: 'Linh hoạt theo nhịp công việc & mức độ ưu tiên',
};

const STYLE_LABELS: Record<string, string> = {
  STRICT_TIMEBLOCK: 'Time-block chi tiết (khóa giờ từng việc không chồng chéo)',
  TOP_3_PRIORITY: 'Chốt Top 3 trọng tâm mỗi ngày',
  GENTLE_REMINDER: 'Nhắc nhẹ thoáng lịch (chừa nhiều khoảng thở)',
};

const slugify = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Custom';

export function resolveGuideProfile(input: GuideProfileInput): ResolvedGuideProfile {
  const customRoleTitle = input.customRole?.trim() || input.customRoleTitle?.trim() || '';
  const professionId = normalizeProfession(input.profession);
  const professionMeta = getProfessionMeta({ profession: professionId, customRoleTitle });
  const companionName = input.companionName?.trim() || 'Claude';
  const companionPersona = input.companionPersona?.trim() || 'Điềm tĩnh chuẩn Claude';
  const userAddressing = input.userAddressing?.trim() || 'Mình – Bạn';
  const energyPeak = input.energyPeak?.trim() || 'MORNING';
  const breakPreference = input.breakPreference?.trim() || 'DEEP_50_10';
  const planningStyle = input.planningStyle?.trim() || 'STRICT_TIMEBLOCK';
  const topPriorities = parseTopPriorities(input.topPriorities);
  const dailyBriefingNote = input.dailyBriefingNote?.trim() || 'Chưa thiết lập ràng buộc cố định';
  const workStartHour = input.workStartHour?.trim() || professionMeta.defaultWorkStartHour;
  const workEndHour = input.workEndHour?.trim() || professionMeta.defaultWorkEndHour;
  const dailyFocusGoal = input.dailyFocusGoal && input.dailyFocusGoal > 0 ? input.dailyFocusGoal : 4;
  const roleTitle = customRoleTitle || professionMeta.label;
  const roleSlug = professionId === 'CUSTOM' && customRoleTitle ? slugify(customRoleTitle) : professionId;

  return {
    companionName,
    companionPersona,
    userAddressing,
    professionId,
    professionMeta,
    roleTitle,
    energyPeak,
    energyLabel: ENERGY_LABELS[energyPeak] || energyPeak,
    breakPreference,
    breakLabel: BREAK_LABELS[breakPreference] || breakPreference,
    planningStyle,
    planningLabel: STYLE_LABELS[planningStyle] || planningStyle,
    topPriorities: topPriorities.length > 0 ? topPriorities : ['Cân bằng hiệu suất & nhịp nghỉ'],
    dailyBriefingNote,
    workStartHour,
    workEndHour,
    dailyFocusGoal,
    safeFilename: `Pixel-Planner-Cam-Nang-${slugify(companionName)}-${roleSlug}.docx`,
  };
}

const DOMAIN_ACTIONS: Record<Profession, [string, string, string, string]> = {
  HEALTHCARE: ['Khám & hội chẩn sáng', 'Cập nhật hồ sơ bệnh án', 'Đọc nghiên cứu y khoa', 'Bàn giao ca trực'],
  BUSINESS_BA: ['Viết tài liệu BRD/SRS', 'Họp chốt scope với khách hàng', 'Phân tích KPI tuần', 'Soạn biên bản bàn giao'],
  STUDENT: ['Ôn bài giảng trọng tâm', 'Làm đề thi thử & bài tập', 'Viết báo cáo/tiểu luận', 'Tổng hợp flashcard'],
  IT_DEV: ['Deep work xử lý tính năng/bug', 'Review Pull Request & CI', 'Tối ưu database & API', 'Viết test & tài liệu kỹ thuật'],
  CREATIVE: ['Lên concept & storyboard', 'Sản xuất/chỉnh sửa bản nháp', 'Thu thập feedback khách hàng', 'Xuất bản & lưu trữ asset'],
  FITNESS_LIFESTYLE: ['Buổi tập chính theo giáo án', 'Chuẩn bị dinh dưỡng & meal prep', 'Giãn cơ phục hồi & cardio nhẹ', 'Đo chỉ số tuần mới'],
  CUSTOM: ['Xử lý đầu việc chuyên môn chính', 'Trao đổi & phản hồi đối tác', 'Nghiên cứu nâng cao nghiệp vụ', 'Tổng kết & bàn giao'],
};

export function buildProfessionPrompts(profile: ResolvedGuideProfile): PromptGuideItem[] {
  const ai = profile.companionName;
  const role = profile.roleTitle;
  const [a1, a2, a3, a4] = DOMAIN_ACTIONS[profile.professionId];

  const rows: Array<[string, string, string]> = [
    ['Khởi động ngày', `${ai}, hãy lập lịch hôm nay cho vai trò ${role} theo đỉnh năng lượng ${profile.energyLabel}.`, 'Xếp tự động khung giờ tập trung cao & giờ đệm'],
    ['Tạo việc nhanh', `${ai}, tạo task "${a1}" mức ưu tiên HIGH vào khung giờ ${profile.workStartHour}.`, 'Tạo task chuẩn tag chuyên môn + giờ cụ thể'],
    ['Chia nhỏ đầu việc', `Chia nhỏ "${a2}" thành 3 bước ngắn gọn kèm ước lượng phút hoàn thành.`, 'Tạo danh sách subtask rõ tiến độ'],
    ['Dồn việc khó', `Kiểm tra lịch hôm nay và chuyển việc nặng sang khung năng lượng cao của mình.`, 'Bảo vệ giờ vàng cho việc quan trọng nhất'],
    ['Chống quá tải', `Lịch hôm nay đang dày quá, ${ai} giúp dời 2 việc LOW sang ngày mai nhé.`, 'Giảm tải ngay, giữ Top 3 trọng tâm'],
    ['Lập lịch học/đọc', `Xếp thêm 45 phút "${a3}" sau giờ nghỉ trưa để tránh ngắt mạch tập trung.`, 'Chèn block phục hồi không chồng lịch'],
    ['Chuẩn bị bàn giao', `Tạo checklist chuẩn bị "${a4}" trước giờ kết thúc ${profile.workEndHour}.`, 'Đảm bảo đóng ngày gọn gàng không sót việc'],
    ['Xử lý phát sinh', `Mình vừa có cuộc hẹn đột xuất lúc 14:30 (60 phút), hãy dời các việc bị trùng giúp mình.`, 'Tự động tái sắp xếp toàn bộ slot bị ảnh hưởng'],
    ['Tập trung ngắn', `Bật 1 phiên ${profile.breakLabel} cho đầu việc ưu tiên số 1 ngay bây giờ.`, 'Khởi chạy Focus Timer đồng bộ tiến độ'],
    ['Đánh dấu hoàn tất', `Mình đã xong "${a1}", đánh dấu DONE và gợi ý việc kế tiếp phù hợp sức lực.`, 'Cập nhật trạng thái + chuỗi thói quen'],
    ['Rà soát deadline', `Lọc giúp mình các việc quá hạn hoặc sắp đến hạn trong 48 giờ tới.`, 'Cảnh báo sớm rủi ro trễ hạn'],
    ['Gom nhóm đầu việc', `Gom các việc nhỏ dưới 15 phút vào một khung 30 phút cuối chiều.`, 'Tránh bị phân mảnh sự chú ý ban ngày'],
    ['Đồng bộ thói quen', `Nhớ luôn giữ nguyên khung cố định "${profile.dailyBriefingNote}" khi xếp lịch mới.`, 'Tuân thủ 100% ràng buộc sinh hoạt'],
    ['Tổng kết buổi tối', `${ai}, tóm tắt những việc đã xong hôm nay và 3 việc đầu tiên cho sáng mai.`, 'Chốt ngày nhẹ nhàng & sẵn sàng ngày mới'],
    ['Khi mệt mỏi', `Hôm nay mình hơi thiếu ngủ, hãy chuyển sang chế độ Nhắc nhẹ thoáng lịch.`, 'Điều chỉnh khối lượng phù hợp thể trạng'],
    ['Lập kế hoạch tuần', `Phác thảo lịch 5 ngày tới cho mục tiêu "${profile.topPriorities[0]}" của ${role}.`, 'Phân bổ đều tải trọng suốt tuần'],
    ['Hoàn tác nhanh', `Mình vừa đổi ý, hoàn tác lại thao tác xếp lịch gần nhất giúp mình.`, 'Khôi phục nguyên trạng 1 chạm (Undo)'],
    ['Kiểm tra xung đột', `Rà soát xem giữa các khung giờ từ ${profile.workStartHour} đến ${profile.workEndHour} có bị trùng không.`, 'Phát hiện và tách khung giờ đè nhau'],
    ['Chuẩn bị cuộc họp', `Tạo task chuẩn bị tài liệu 30 phút trước buổi "${a2}" ngày mai.`, 'Đặt nhắc nhở sớm trước giờ G'],
    ['Tinh chỉnh phong cách', `Từ hôm nay hãy trả lời theo phong cách "${profile.companionPersona}" với xưng hô ${profile.userAddressing}.`, 'Cá nhân hóa giọng điệu đồng hành'],
    ['Đồng bộ thiết bị', `${ai}, kiểm tra lại toàn bộ lịch ngày mai trước khi mình đóng máy chuyển sang iPhone PWA.`, 'Đảm bảo dữ liệu thống nhất PC & Mobile'],
  ];

  return rows.map(([group, command, outcome]) => ({ group, command, outcome }));
}
