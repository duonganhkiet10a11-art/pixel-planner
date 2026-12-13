import type { ParsedAttachment, Profession, Task, UserSetting } from '../types/models';
import type { PlanTaskCandidate } from '../components/companion/ResearchSourceCard';
import { parseBrainDumpText } from './brainDumpParser';
import { isCrossMidnightShift } from './timeScheduleUtils';

export interface ClientShiftUpdate {
  shiftMode: 'DAY' | 'NIGHT' | 'CUSTOM';
  workStartHour: string;
  workEndHour: string;
  energyPeak?: 'NIGHT_OWL' | 'MORNING';
}

export interface LocalFallbackResponse {
  reply: string;
  intent: 'general_chat' | 'schedule_action';
  proposedTasks: PlanTaskCandidate[];
  shiftUpdate?: ClientShiftUpdate;
  mutatedTasks?: Array<{ type: 'complete' | 'delete' | 'clear_completed' | 'reschedule'; query?: string; scheduledTime?: string }>;
  providerUsed: 'local-fallback';
  modelUsed: 'local-fallback-engine-v2';
}

export function detectClientRequestedShift(message: string): ClientShiftUpdate | undefined {
  const lower = message.trim().toLowerCase();
  const rangeMatch = message.match(/\b([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)?\s*(?:-|–|—|đến|tới|to|~)\s*([01]?\d|2[0-3])\s*[:h]\s*([0-5]\d)?\b/i);
  const hasShiftWord = /\b(?:ca\s*đêm|ca\s*ngày|night\s*shift|day\s*shift|ca\s+làm|giờ\s+làm|shift)\b|\/cadem|夜勤|日勤|シフト/i.test(lower);

  if (rangeMatch && (hasShiftWord || /\b(?:xếp|chia|lên|chuyển|đổi|đặt|set|switch)\b/i.test(lower))) {
    const startH = rangeMatch[1].padStart(2, '0');
    const startM = (rangeMatch[2] ?? '00').padStart(2, '0');
    const endH = rangeMatch[3].padStart(2, '0');
    const endM = (rangeMatch[4] ?? '00').padStart(2, '0');
    const workStartHour = `${startH}:${startM}`;
    const workEndHour = `${endH}:${endM}`;
    if (Number(endH) * 60 + Number(endM) < Number(startH) * 60 + Number(startM)) {
      return { shiftMode: 'NIGHT', workStartHour, workEndHour, energyPeak: 'NIGHT_OWL' };
    }
    if (workStartHour === '06:00' && workEndHour === '23:00') {
      return { shiftMode: 'DAY', workStartHour, workEndHour, energyPeak: 'MORNING' };
    }
    return { shiftMode: 'CUSTOM', workStartHour, workEndHour };
  }
  if (/\b(?:ca\s*đêm|night\s*shift)\b|\/cadem|夜勤/i.test(lower)) {
    return { shiftMode: 'NIGHT', workStartHour: '18:00', workEndHour: '06:00', energyPeak: 'NIGHT_OWL' };
  }
  if (/\b(?:ca\s*ngày|day\s*shift)\b|日勤/i.test(lower) && /\b(?:chuyển|đổi|xếp|chia|lên|switch|plan|schedule)\b/i.test(lower)) {
    return { shiftMode: 'DAY', workStartHour: '06:00', workEndHour: '23:00', energyPeak: 'MORNING' };
  }
  return undefined;
}

export function buildClientShiftPreset(shift: ClientShiftUpdate | undefined, language: 'vi' | 'en' | 'ja'): PlanTaskCandidate[] {
  const isNight = shift?.shiftMode === 'NIGHT';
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

interface AcronymMeaning {
  term: string;
  byRole?: Partial<Record<Profession, string>>;
  commonMeanings: string[];
}

const ACRONYM_KNOWLEDGE: Record<string, AcronymMeaning> = {
  PT: {
    term: 'PT',
    byRole: {
      BUSINESS_BA: '**Performance Testing** (Kiểm thử hiệu năng/tải hệ thống khi nghiệm thu SRS/UAT) hoặc **Penetration Testing** (Kiểm thử xâm nhập bảo mật)',
      IT_DEV: '**Performance Testing** (Kiểm thử hiệu năng), **Penetration Testing** (Pentest bảo mật), hoặc **PyTorch** (`.pt` model weights)',
      FITNESS_LIFESTYLE: '**Personal Trainer** (Huấn luyện viên thể hình cá nhân)',
      HEALTHCARE: '**Physical Therapy** (Vật lý trị liệu) hoặc **Prothrombin Time** (Xét nghiệm đông máu)',
      STUDENT: '**Part-time** (Làm thêm bán thời gian) hoặc **Phương trình** (Toán học)',
    },
    commonMeanings: [
      '**Performance Testing** (Kiểm thử hiệu năng trong IT/BA)',
      '**Personal Trainer** (Huấn luyện viên cá nhân)',
      '**Part-time** (Việc làm bán thời gian)',
    ],
  },
  API: {
    term: 'API',
    commonMeanings: ['**Application Programming Interface** — giao diện lập trình cho phép các phần mềm trao đổi dữ liệu với nhau.'],
  },
  KPI: {
    term: 'KPI',
    commonMeanings: ['**Key Performance Indicator** — chỉ số đo lường hiệu quả công việc cốt lõi theo mục tiêu.'],
  },
  OKR: {
    term: 'OKR',
    commonMeanings: ['**Objectives and Key Results** — khung quản trị mục tiêu (Objective) gắn với các kết quả then chốt đo được (Key Results).'],
  },
  SRS: {
    term: 'SRS',
    commonMeanings: ['**Software Requirements Specification** — tài liệu đặc tả yêu cầu phần mềm chi tiết cho đội phát triển & kiểm thử.'],
  },
  UAT: {
    term: 'UAT',
    commonMeanings: ['**User Acceptance Testing** — kiểm thử chấp nhận của người dùng cuối/nghiệp vụ trước khi bàn giao go-live.'],
  },
  SLA: {
    term: 'SLA',
    byRole: {
      BUSINESS_BA: '**Service Level Agreement** — cam kết mức độ dịch vụ (thời gian phản hồi, SLA xử lý ticket, uptime) làm chuẩn nghiệm thu vận hành',
      IT_DEV: '**Service Level Agreement** — cam kết thời gian phản hồi API, uptime (vd 99.9%) và SLA khắc phục sự cố production',
    },
    commonMeanings: [
      '**Service Level Agreement** — thỏa thuận cam kết chất lượng & thời gian phục vụ',
    ],
  },
  POMODORO: {
    term: 'Pomodoro',
    commonMeanings: ['Kỹ thuật quản trị tập trung theo chu kỳ **25 phút làm việc sâu + 5 phút nghỉ ngắn** (hoặc **50/10** cho Deep Work).'],
  },
};

function detectAcronymQuestion(message: string): string | null {
  const trimmed = message.trim();
  if (/^(?:tạo|thêm|lên|xếp|sắp\s*xếp|chia(?!\s+sẻ)|dời|chuyển|chèn|nhắc(?!\s+lại)|xóa|hủy|hoàn\s+thành)(?=$|\s)/i.test(trimmed)) return null;
  if (/^(?:pt|api|kpi|okr|srs|uat|sla|pomodoro)\??$/i.test(trimmed)) return trimmed.replace(/\?+$/, '').toUpperCase();
  const match = trimmed.match(/\b(pt|api|kpi|okr|srs|uat|sla|pomodoro)\b/i);
  if (match && /(?:là\s+gì|nghĩa|giải\s+thích|hiểu|viết\s+tắt|hỏi\s+về|khái\s+niệm|tìm\s+hiểu|chia\s+sẻ)/i.test(trimmed)) {
    return match[1].toUpperCase();
  }
  return null;
}

function summarizeAttachmentLocally(attachment: ParsedAttachment, settings: UserSetting): LocalFallbackResponse {
  const lines = attachment.extractedContext
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3)
    .slice(0, 12);

  const previewLines = lines.slice(0, 5).map((l) => `- ${l.slice(0, 140)}`);
  const candidates = parseBrainDumpText(lines.slice(0, 6).join('\n'), [], settings).map((c) => ({
    title: c.title,
    scheduledTime: c.scheduledTime,
    durationMinutes: c.durationMinutes,
    priority: c.priority,
    category: c.category,
    fixed: false,
    action: 'create' as const,
  }));

  return {
    reply: [
      `Đã đọc tệp **${attachment.fileName}** hoàn toàn ngoại tuyến (${lines.length} dòng chính):`,
      ...(previewLines.length > 0 ? previewLines : ['- Không tìm thấy dòng văn bản rõ ràng.']),
      '',
      candidates.length > 0
        ? `Mình đã trích sẵn **${candidates.length} đầu việc** theo nhịp ${isCrossMidnightShift(settings.workStartHour, settings.workEndHour) ? 'Ca Đêm' : 'Ca Ngày'} (${settings.workStartHour}–${settings.workEndHour}), bạn bấm nút bên dưới để đưa vào lịch nhé.`
        : 'Bạn có thể nhắn thêm yêu cầu cụ thể để mình lọc tiếp dữ liệu từ tệp này.',
    ].join('\n'),
    intent: candidates.length > 0 ? 'schedule_action' : 'general_chat',
    proposedTasks: candidates,
    providerUsed: 'local-fallback',
    modelUsed: 'local-fallback-engine-v2',
  };
}

export function runLocalFallbackAi(params: {
  message: string;
  tasks: Task[];
  settings: UserSetting;
  attachment?: ParsedAttachment | null;
  language?: 'vi' | 'en' | 'ja';
  voiceMode?: boolean;
}): LocalFallbackResponse {
  const { message, tasks, settings, attachment, language = 'vi', voiceMode = false } = params;
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  const companion = settings.companionName?.trim() || 'Claude';

  // 1. Handle attachment locally
  if (attachment && attachment.extractedContext.trim()) {
    return summarizeAttachmentLocally(attachment, settings);
  }

  // 2. Direct task mutations
  if (/dọn\s+(?:sạch\s+)?(?:việc|task|đã\s+xong)|clear\s+completed/i.test(lower)) {
    return {
      reply: 'Đã dọn sạch các công việc đã hoàn thành trên thiết bị.',
      intent: 'schedule_action',
      proposedTasks: [],
      mutatedTasks: [{ type: 'clear_completed' }],
      providerUsed: 'local-fallback',
      modelUsed: 'local-fallback-engine-v2',
    };
  }
  if (/^(hoàn\s+thành|xong|check)\s+/i.test(lower)) {
    const query = trimmed.replace(/^(hoàn\s+thành|xong|check)\s+(?:task|việc|công\s+việc)?/i, '').trim();
    return {
      reply: `Đã đánh dấu hoàn thành công việc khớp "${query}" trên bộ nhớ cục bộ.`,
      intent: 'schedule_action',
      proposedTasks: [],
      mutatedTasks: [{ type: 'complete', query }],
      providerUsed: 'local-fallback',
      modelUsed: 'local-fallback-engine-v2',
    };
  }
  if (/^(xóa|hủy)\s+/i.test(lower)) {
    const query = trimmed.replace(/^(xóa|hủy)\s+(?:task|việc|công\s+việc)?/i, '').trim();
    return {
      reply: `Đã xóa công việc khớp "${query}" trên bộ nhớ cục bộ.`,
      intent: 'schedule_action',
      proposedTasks: [],
      mutatedTasks: [{ type: 'delete', query }],
      providerUsed: 'local-fallback',
      modelUsed: 'local-fallback-engine-v2',
    };
  }

  // Reschedule existing task offline ("Dời việc X sang 02:30", "Chuyển task Y tới 19:00", "Đổi giờ X sang 21:00")
  const reschedMatch = trimmed.match(
    /^(?:hãy|giúp\s+mình|nhờ\s+bạn)?\s*(?:dời|chuyển|đổi\s*giờ|lùi|đẩy(?:\s+sang)?)\s+(?:lịch|task|việc|công\s+việc)?\s*(.+?)\s+(?:sang|tới|đến|vào|lúc)\s+(\d{1,2})\s*[:hg]\s*(\d{2})?/i
  );
  if (reschedMatch) {
    const query = reschedMatch[1].trim();
    const hh = String(Math.min(23, Number(reschedMatch[2]))).padStart(2, '0');
    const mm = String(Math.min(59, Number(reschedMatch[3] ?? 0))).padStart(2, '0');
    const scheduledTime = `${hh}:${mm}`;
    const matchedTask = tasks.find((t) => t.title.toLowerCase().includes(query.toLowerCase()));
    if (!matchedTask) {
      return {
        reply: `Không tìm thấy công việc khớp "${query}" để dời sang ${scheduledTime}.`,
        intent: 'general_chat',
        proposedTasks: [],
        providerUsed: 'local-fallback',
        modelUsed: 'local-fallback-engine-v2',
      };
    }
    return {
      reply: `Đã dời **"${matchedTask.title}"** sang **${scheduledTime}** trên bộ nhớ cục bộ.`,
      intent: 'schedule_action',
      proposedTasks: [],
      mutatedTasks: [{ type: 'reschedule', query: matchedTask.title, scheduledTime }],
      providerUsed: 'local-fallback',
      modelUsed: 'local-fallback-engine-v2',
    };
  }

  // 3. Knowledge / Acronym Disambiguation (zero occupational PM bias)
  const acronym = detectAcronymQuestion(trimmed);
  if (acronym && ACRONYM_KNOWLEDGE[acronym]) {
    const entry = ACRONYM_KNOWLEDGE[acronym];
    const roleSpecific = entry.byRole?.[settings.profession];
    const lines = [
      roleSpecific
        ? `Trong ngữ cảnh vai trò hiện tại của bạn, **${entry.term}** thường là ${roleSpecific}.`
        : `**${entry.term}** có các nghĩa chính sau:`,
      '',
      'Các nghĩa phổ biến khác tùy ngữ cảnh:',
      ...entry.commonMeanings.map((m) => `- ${m}`),
      '',
      'Bạn đang muốn tìm hiểu sâu theo ngữ cảnh nào để mình giải thích tiếp?',
    ];
    return {
      reply: lines.join('\n'),
      intent: 'general_chat',
      proposedTasks: [],
      providerUsed: 'local-fallback',
      modelUsed: 'local-fallback-engine-v2',
    };
  }

  // 4. Schedule / Brain Dump creation & Day/Night Shift allocation (VI · EN · JA)
  const shiftUpdate = detectClientRequestedShift(trimmed);
  const isKnowledgeIntro = /^(?:chia\s+sẻ(?:\s+về)?|nhắc\s+lại|explain|what\s+is)\b/i.test(lower);
  const isScheduleAsk =
    Boolean(shiftUpdate) ||
    (!isKnowledgeIntro && /^(?:tạo|thêm|lên|xếp|sắp\s*xếp|chia|chèn|nhắc|plan|schedule|add|create|organize|\/lich|\/cadem)\b/i.test(lower)) ||
    /\b(?:xếp\s+lịch|chia\s+khung\s+giờ|tạo\s+việc|thêm\s+việc|thêm\s+\d+\s+việc|time-?block|night\s*shift|day\s*shift|ca\s*đêm|ca\s*ngày)\b/i.test(lower) ||
    /(?:スケジュール|予定|夜勤|日勤|タスク.*作成|時間割)/.test(trimmed);

  if (isScheduleAsk) {
    const effectiveSettings = shiftUpdate
      ? { ...settings, workStartHour: shiftUpdate.workStartHour, workEndHour: shiftUpdate.workEndHour }
      : settings;
    const isGenericShiftAsk =
      Boolean(shiftUpdate) && !/[,;\n]/.test(trimmed);
    const stripped = trimmed
      .replace(/^(?:hãy|giúp\s+mình|nhờ\s+bạn|please)?\s*(?:tạo|thêm|lên\s+lịch|xếp\s+lịch|sắp\s*xếp|chia\s+giờ|plan|schedule|create|organize)\s*(?:my|today'?s|việc|task|công\s+việc)?[:\s]*/i, '')
      .replace(/^(?:hôm nay|tối nay|đêm nay|ngày mai|today|tonight|本日の|今日の)\s+/i, '')
      .trim();
    const parsed = isGenericShiftAsk ? [] : parseBrainDumpText(stripped || trimmed, tasks, effectiveSettings);
    const candidates: PlanTaskCandidate[] =
      parsed.length > 0
        ? parsed.map((c) => ({
            title: c.title,
            scheduledTime: c.scheduledTime,
            durationMinutes: c.durationMinutes,
            priority: c.priority,
            category: c.category,
            fixed: false,
            action: 'create' as const,
          }))
        : buildClientShiftPreset(shiftUpdate, language);

    if (candidates.length > 0) {
      const isNight = isCrossMidnightShift(effectiveSettings.workStartHour, effectiveSettings.workEndHour);
      const shiftType =
        language === 'ja'
          ? `${isNight ? '夜勤シフト' : '日勤シフト'} (${effectiveSettings.workStartHour}–${effectiveSettings.workEndHour})`
          : language === 'en'
            ? `${isNight ? 'Night Shift' : 'Day Shift'} (${effectiveSettings.workStartHour}–${effectiveSettings.workEndHour})`
            : `${isNight ? 'Ca Đêm' : 'Ca Ngày'} (${effectiveSettings.workStartHour}–${effectiveSettings.workEndHour})`;
      const bullets = candidates.map(
        (c) => `- **${c.scheduledTime ?? '--:--'}** — ${c.title} (${c.durationMinutes ?? 45}p · ${c.priority ?? 'MEDIUM'})`
      );
      const headerLine =
        language === 'ja'
          ? `${companion} が ${shiftType} に ${candidates.length} 件の予定を即座に登録しました：`
          : language === 'en'
            ? `${companion} scheduled and applied ${candidates.length} block(s) to ${shiftType}:`
            : `${companion} đã xếp và đẩy thẳng ${candidates.length} khung giờ vào ${shiftType}:`;
      return {
        reply: `${headerLine}\n${bullets.join('\n')}`,
        intent: 'schedule_action',
        proposedTasks: candidates,
        shiftUpdate,
        providerUsed: 'local-fallback',
        modelUsed: 'local-fallback-engine-v2',
      };
    }
  }

  // 5. General offline status / progress answer
  const pending = tasks.filter((t) => !t.isCompleted);
  const done = tasks.filter((t) => t.isCompleted);
  const nextTitle = pending[0]?.title;
  const nextTime = pending[0]?.dueTime;

  let reply = '';
  if (language === 'ja') {
    reply = voiceMode
      ? `${companion}です。現在${done.length}/${tasks.length}件完了しています。${nextTitle ? `次は「${nextTitle}」${nextTime ? `（${nextTime}）` : ''}です。` : 'すべて完了しました。'}`
      : `${companion}は端末内でオフライン動作中です。現在 ${done.length}/${tasks.length} 件完了しています${nextTitle ? `。次の予定は **${nextTitle}**${nextTime ? ` (${nextTime})` : ''} です` : ''}。`;
  } else if (language === 'en') {
    reply = voiceMode
      ? `${companion} here. You have completed ${done.length} of ${tasks.length} tasks.${nextTitle ? ` Next up is ${nextTitle}${nextTime ? ` at ${nextTime}` : ''}.` : ''}`
      : `${companion} is running locally on your device. You have completed ${done.length}/${tasks.length} tasks${nextTitle ? `. Next priority: **${nextTitle}**${nextTime ? ` (${nextTime})` : ''}` : ''}.`;
  } else {
    reply = voiceMode
      ? `Mình là ${companion}. Bạn đã xong ${done.length}/${tasks.length} việc${nextTitle ? `, việc tiếp theo là ${nextTitle}${nextTime ? ` lúc ${nextTime}` : ''}` : ''}.`
      : `${companion} đang chạy ngoại tuyến trên thiết bị. Hiện tại bạn đã xong ${done.length}/${tasks.length} việc${nextTitle ? ` — việc ưu tiên tiếp theo: **${nextTitle}**${nextTime ? ` (${nextTime})` : ''}` : ''}. Bạn có thể gõ \`tạo việc <tên việc> lúc HH:mm\` hoặc đính kèm tài liệu để mình xử lý ngay.`;
  }

  return {
    reply,
    intent: 'general_chat',
    proposedTasks: [],
    providerUsed: 'local-fallback',
    modelUsed: 'local-fallback-engine-v2',
  };
}
