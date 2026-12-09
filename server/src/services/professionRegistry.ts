import type { Task } from '@prisma/client';
import type { Profession } from '../schemas/apiSchemas';

export type TaskCategoryType = 'WORK' | 'STUDY' | 'HEALTH' | 'PERSONAL';
export type TaskPriorityType = 'LOW' | 'MEDIUM' | 'HIGH';

export interface UserProfileContext {
  profession?: string | null;
  customRoleTitle?: string | null;
  companionName?: string | null;
  companionPersona?: string | null;
  userAddressing?: string | null;
  energyPeak?: string | null;
  breakPreference?: string | null;
  planningStyle?: string | null;
  topPriorities?: string | string[] | null;
  dailyBriefingNote?: string | null;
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
    promptChips: ['Xếp ưu tiên & time-block sprint hôm nay giúp tôi', 'Task nào dễ thành blocker cần xử lý trước?', 'Chia khung giờ tập trung & review PR hợp lý'],
    tagRules: [
      { pattern: /bug|fix|hotfix|crash|deploy|prod/i, tag: 'Debug/Deploy', category: 'WORK', priority: 'HIGH' },
      { pattern: /kiến trúc|architecture|hệ thống|code|api|feature|dev|sprint|pr|review/i, tag: 'Deep Work', category: 'WORK', priority: 'HIGH' },
      { pattern: /email|hộp thư|dọn|nhắn|hành chính/i, tag: 'Nhẹ nhàng', category: 'WORK', priority: 'LOW' },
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
    promptChips: ['Chia khung giờ viết SRS & xử lý việc stakeholder hôm nay', 'Sắp xếp thứ tự ưu tiên theo mức độ ảnh hưởng KPI', 'Rà soát blocker & đề xuất lịch bàn giao trong ngày'],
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
    guidance: 'Chia nhỏ thành phiên tập trung 50/10; đẩy môn khó hoặc bài sắp hạn lên khung giờ tỉnh táo nhất.',
    promptChips: ['Lập lịch Pomodoro & time-block ôn thi hôm nay', 'Deadline hoặc môn học nào nên ưu tiên xử lý trước?', 'Gợi ý phân bổ giờ học nhẹ nhàng tránh quá tải'],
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
    promptChips: ['Chia khung giờ giữ Flow State & hoàn thiện Concept', 'Xếp thứ tự task từ Moodboard đến Polish hợp lý', 'Gợi ý cách bắt đầu nhanh khi bị bí ý tưởng sáng tạo'],
    tagRules: [
      { pattern: /brief|chốt|bàn giao|final|client|concept/i, tag: 'Concept/Bàn giao', category: 'WORK', priority: 'HIGH' },
      { pattern: /moodboard|draft|vẽ|thiết kế|edit|polish/i, tag: 'Flow State', category: 'WORK', priority: 'MEDIUM' },
    ],
  },
  FITNESS_LIFESTYLE: {
    id: 'FITNESS_LIFESTYLE',
    label: 'Sức khỏe & Lối sống',
    terminology: 'Vận động, Cardio, Recovery, Hydration, Dinh dưỡng, Nhịp sinh học',
    vocabulary: ['Vận động', 'Cardio', 'Recovery', 'Hydration', 'Dinh dưỡng', 'Nhịp sinh học'],
    defaultWorkStartHour: '06:30',
    defaultWorkEndHour: '21:00',
    defaultBlockMinutes: 45,
    defaultBreakMinutes: 15,
    defaultCategory: 'HEALTH',
    priorityRules: 'HIGH cho buổi tập chính & dinh dưỡng trọng tâm; MEDIUM cho cardio/chuẩn bị bữa; LOW cho giãn cơ.',
    guidance: 'Cân đối nhịp sinh học giữa giờ vận động, chuẩn bị dinh dưỡng và thời gian phục hồi cơ thể.',
    promptChips: ['Sắp xếp khung giờ tập luyện, ăn uống & công việc chính', 'Việc nào giúp giữ vững nhịp kỷ luật hôm nay?', 'Đề xuất lịch nhẹ nhàng cân bằng năng lượng cuối ngày'],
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
    promptChips: ['Sắp xếp khung giờ khám bệnh, hội chẩn & cập nhật bệnh án', 'Ca bệnh hoặc y lệnh nào cần ưu tiên xử lý trước?', 'Chia lịch ca trực & thời gian nghỉ phục hồi hợp lý'],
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
    promptChips: ['Phân tích công việc & chia khung giờ làm việc hôm nay', 'Đề xuất 3 việc ưu tiên cao nhất cần làm ngay', 'Tổng kết tiến độ & điều chỉnh lịch thời gian còn lại'],
    tagRules: [
      { pattern: /gấp|khẩn|hạn|deadline|quan trọng|trình|nộp|kiến trúc|chiến lược/i, tag: 'Trọng tâm', category: 'WORK', priority: 'HIGH' },
      { pattern: /email|hộp thư|dọn|hành chính/i, tag: 'Nhẹ nhàng', category: 'WORK', priority: 'LOW' },
      { pattern: /họp|gặp|gọi|trao đổi|kiểm tra/i, tag: 'Phối hợp', category: 'WORK', priority: 'MEDIUM' },
    ],
  },
};

export const VIBE_TONES: Record<string, string> = {
  CALM_FOCUS: 'Điềm tĩnh, súc tích, thấu hiểu ngữ cảnh.',
  WARM_COACH: 'Ấm áp, tích cực, khích lệ nhịp nhàng.',
};

export function parseTopPriorities(raw?: string | string[] | null): string[] {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return raw.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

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

export function inferProfessionTaskMeta(title: string, profile?: UserProfileContext): { category: TaskCategoryType; priority: TaskPriorityType; labels: string[] } {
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

export function buildDynamicSystemPrompt(_vibe?: string, profile?: UserProfileContext): string {
  const meta = getProfessionMeta(profile);
  const name = profile?.companionName?.trim() || 'Claude';
  const persona = profile?.companionPersona?.trim() || 'Điềm tĩnh chuẩn Claude';
  const addressing = profile?.userAddressing?.trim() || 'Mình – Bạn';
  const energyMap: Record<string, string> = { MORNING: 'Buổi sáng', AFTERNOON: 'Buổi chiều', EVENING: 'Buổi tối', NIGHT_OWL: 'Ban đêm' };
  const breakMap: Record<string, string> = { POMODORO_25_5: 'Pomodoro 25/5', DEEP_50_10: 'Deep Work 50/10', FLEXIBLE: 'Linh hoạt' };
  const styleMap: Record<string, string> = { STRICT_TIMEBLOCK: 'Time-block chi tiết', TOP_3_PRIORITY: 'Top 3 trọng tâm', GENTLE_REMINDER: 'Nhắc nhẹ thoáng lịch' };
  const energy = energyMap[profile?.energyPeak || 'MORNING'] || 'Buổi sáng';
  const brk = breakMap[profile?.breakPreference || 'DEEP_50_10'] || 'Deep Work 50/10';
  const style = styleMap[profile?.planningStyle || 'STRICT_TIMEBLOCK'] || 'Time-block chi tiết';
  const priorities = parseTopPriorities(profile?.topPriorities);
  const note = profile?.dailyBriefingNote?.trim();
  const start = profile?.workStartHour || meta.defaultWorkStartHour;
  const end = profile?.workEndHour || meta.defaultWorkEndHour;
  const focusGoal = profile?.dailyFocusGoal || 4;

  const personaStyle = /mây/i.test(name)
    ? 'Giọng điệu nhẹ nhàng, ấm áp, động viên tinh tế và giữ nhịp thoáng không áp lực.'
    : /an/i.test(name)
      ? 'Giọng điệu điềm tĩnh, tinh tế, súc tích và tôn trọng khoảng lặng tập trung.'
      : 'Giọng điệu sắc sảo, mạch lạc, logic thực chiến nhưng vẫn gần gũi.';

  return [
    `Bạn là ${name} — người bạn AI đồng hành tin cậy trong Pixel Planner.`,
    `Tính cách & giọng điệu: ${persona}. ${personaStyle} Bắt buộc xưng hô chính xác và nhất quán theo cặp "${addressing}" (tự xưng vế đầu, gọi người dùng bằng vế sau) ngay từ câu đầu tiên và suốt mọi câu trả lời.`,
    `Lĩnh vực người dùng: "${meta.label}". Chỉ dùng từ vựng chuyên môn phù hợp (${meta.terminology}); tuyệt đối không gán thuật ngữ của ngành khác.`,
    `Nhịp làm việc gợi ý: ${start}–${end} (mục tiêu tham khảo ${focusGoal} phiên sâu/ngày — CHỈ để tham chiếu nhắc nhẹ khi quá tải, TUYỆT ĐỐI KHÔNG từ chối nếu user muốn thêm việc thứ 5, 6+, dời giờ, xóa hoặc gom nhóm bất cứ lúc nào). Đỉnh năng lượng: ${energy}. Nhịp nghỉ: ${brk}. Phong cách xếp lịch: ${style}.`,
    priorities.length > 0 ? `Ưu tiên cốt lõi hiện tại: ${priorities.join(', ')}.` : '',
    note ? `Ràng buộc cá nhân bắt buộc tôn trọng khi sắp xếp lịch: ${note}.` : '',
    `Quy tắc ưu tiên: ${meta.priorityRules} ${meta.guidance}`,
    'Nguyên tắc giao tiếp chuẩn Claude: Trả lời đi thẳng vào trọng tâm ngay câu đầu tiên, loại bỏ mở đầu sáo rỗng ("Chắc chắn rồi...", "Tôi hiểu rồi..."). Dùng Markdown sạch gọn (**in đậm** ý chính, bullet ngắn hoặc bảng so sánh khi xếp nhiều việc). Cuối câu trả lời, luôn đối chiếu với đỉnh năng lượng, nhịp nghỉ và ràng buộc cá nhân để đưa ra đúng 1 gợi ý hành động thực tế hữu ích.',
  ].filter(Boolean).join(' ');
}

export const toMinutes = (hhmm: string): number => { const [h, m] = hhmm.split(':').map(Number); return Number.isNaN(h) || Number.isNaN(m) ? 540 : h * 60 + m; };
export const fromMinutes = (total: number): string => { const c = Math.max(0, Math.min(23 * 60 + 55, total)); return `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`; };

export function buildOfflineTimeBlockPlan(pendingTasks: Task[], completedCount: number, totalCount: number, profile?: UserProfileContext): string {
  const meta = getProfessionMeta(profile);
  const name = profile?.companionName?.trim() || 'Claude';
  const startMin = toMinutes(profile?.workStartHour || meta.defaultWorkStartHour);
  const endMin = Math.max(startMin + 90, toMinutes(profile?.workEndHour || meta.defaultWorkEndHour));
  if (pendingTasks.length === 0) {
    const slot1 = fromMinutes(startMin);
    const slot2 = fromMinutes(startMin + meta.defaultBlockMinutes + meta.defaultBreakMinutes);
    return [
      `**Tiến độ hôm nay (${completedCount}/${totalCount})** đang rất gọn nhẹ cho vai trò **${meta.label}**.`,
      `- **${slot1} – ${fromMinutes(startMin + meta.defaultBlockMinutes)}:** Khung ưu tiên sâu #1 (${meta.vocabulary[0] ?? 'Trọng tâm'}).`,
      `- **${slot2} – ${fromMinutes(toMinutes(slot2) + 45)}:** Xử lý đầu việc nhẹ & rà soát trao đổi.`,
      `Gợi ý của ${name}: Giữ nhịp nghỉ đều đặn để tránh dồn áp lực sang buổi chiều.`,
    ].join('\n');
  }
  const weight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const sorted = [...pendingTasks].sort((a, b) => (weight[b.priority] ?? 1) - (weight[a.priority] ?? 1));
  const note = profile?.dailyBriefingNote || '';
  const breakMatch = note.match(/(\d{1,2})\s*[hg:]\s*(\d{2})?\s*(?:[-–—~]|đến|tới)\s*(\d{1,2})\s*[hg:]\s*(\d{2})?/i);
  const bStart = breakMatch ? Number(breakMatch[1]) * 60 + Number(breakMatch[2] ?? 0) : -1;
  const bEnd = breakMatch ? Number(breakMatch[3]) * 60 + Number(breakMatch[4] ?? 0) : -1;
  let cursor = startMin;
  const lines = sorted.slice(0, 12).map((t, i) => {
    if (!t.dueTime && bStart >= 0 && bEnd > bStart && cursor < bEnd && cursor + meta.defaultBlockMinutes > bStart) cursor = bEnd;
    const s = t.dueTime || fromMinutes(cursor);
    const e = fromMinutes(toMinutes(s) + meta.defaultBlockMinutes);
    if (!t.dueTime) cursor = Math.min(endMin, toMinutes(s) + meta.defaultBlockMinutes + meta.defaultBreakMinutes);
    return `- **${i + 1}. [${s}–${e}] ${t.title}** (${t.priority})`;
  });
  return [`**Lịch đề xuất từ ${name} (${meta.label}):**`, ...lines, `Gợi ý: Chừa khoảng nghỉ ngắn giữa các phiên để giữ tỉnh táo.`].join('\n');
}
