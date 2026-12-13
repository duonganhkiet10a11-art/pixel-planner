import { getActiveLanguage } from './I18nContext';
import type { AppLanguage } from './locales/vi/common';
import type { Profession } from '../types/models';

export type ExecutionStepKey =
  | 'intent_analysis'
  | 'schedule_context'
  | 'web_fetch'
  | 'memory_lookup'
  | 'synthesizing';

export interface SlashCommandDef {
  command: '/lich' | '/cadem' | '/taptrung' | '/quetweb' | '/donfile' | '/tomtat';
  title: string;
  description: string;
  actionType: 'prompt' | 'tool_focus' | 'tool_disk' | 'tool_audit' | 'prefill';
  payload: string;
}

interface ExtensionCopy {
  proactiveStudio: {
    badge: string;
    greetingNight: string;
    greetingDay: string;
    subtitle: string;
    cards: Array<{
      id: 'schedule' | 'disk' | 'audit';
      badge: string;
      title: string;
      description: string;
      cta: string;
    }>;
    schedulePromptNight: string;
    schedulePromptDay: string;
    signature: string;
  };
  slashMenu: {
    header: string;
    hint: string;
    commands: SlashCommandDef[];
  };
  thinking: {
    liveTitle: string;
    collapsedTitle: string;
    stopBtn: string;
    steps: Record<ExecutionStepKey, string>;
  };
  persona: {
    nightShift: string;
    dayShift: string;
    roles: Record<Profession, string>;
  };
  offline: {
    localFallbackBadge: string;
    localModeChip: string;
    outboxPending: string;
    outboxSynced: string;
    turnstileNotice: string;
    turnstileRetry: string;
  };
}

const VI_EXT: ExtensionCopy = {
  proactiveStudio: {
    badge: 'Proactive Studio Canvas',
    greetingNight: 'Chào {name} — Nhịp Ca Đêm ({start}–{end}) sẵn sàng',
    greetingDay: 'Chào {name} — Nhịp Ca Ngày ({start}–{end}) sẵn sàng',
    subtitle: 'Chọn nhanh 1 thao tác bên dưới hoặc gõ / để mở bảng lệnh thông minh tức thì.',
    cards: [
      {
        id: 'schedule',
        badge: '01 · 1-Chạm Xếp Ca',
        title: 'Lên khung giờ Ca làm hôm nay',
        description: 'Tự chia khối Deep Work và chèn mốc nghỉ giữa ca vắt qua 00:00 thông minh.',
        cta: 'Xếp lịch ngay',
      },
      {
        id: 'disk',
        badge: '02 · Dọn Thư Mục',
        title: 'Dọn & phân loại tải về (Disk Organizer)',
        description: 'Quét nhanh thư mục cục bộ và gom nhóm tài liệu, ảnh, bộ cài chỉ trong 1 chạm.',
        cta: 'Mở Disk Organizer',
      },
      {
        id: 'audit',
        badge: '03 · Web Auditor',
        title: 'Kiểm tra & tóm tắt một trang web',
        description: 'Đọc nhanh nội dung, kiểm tra SEO, bảo mật và tốc độ trang web công khai an toàn.',
        cta: 'Mở Web Auditor',
      },
    ],
    schedulePromptNight: 'Hãy lên khung giờ Ca Đêm ({start}–{end}) hôm nay, tự động chèn nghỉ giữa ca lúc 00:00 và ưu tiên việc trọng tâm trước.',
    schedulePromptDay: 'Hãy lên khung giờ Ca Ngày ({start}–{end}) hôm nay theo các khung Deep Work rõ ràng và có khoảng nghỉ hợp lý.',
    signature: 'Crafted by Anh Kiệt · Pixel Planner Studio',
  },
  slashMenu: {
    header: 'Lệnh nhanh Studio',
    hint: '↑ ↓ Enter để chọn',
    commands: [
      { command: '/lich', title: 'Xếp khung giờ làm việc hôm nay', description: 'Tự sắp xếp đầu việc vào trục giờ trống', actionType: 'prompt', payload: 'Xếp khung giờ làm việc hôm nay theo thứ tự ưu tiên và giữ nhịp nghỉ hợp lý.' },
      { command: '/cadem', title: 'Lập lịch Ca Đêm vắt qua 00:00', description: 'Tạo trục ca đêm có nghỉ giữa ca lúc 00:00', actionType: 'prompt', payload: 'Lập lịch Ca Đêm từ 18:00 đến 06:00, tự chèn nghỉ giữa ca lúc 00:00 và deploy lúc 01:30.' },
      { command: '/taptrung', title: 'Khởi động phiên Deep Work', description: 'Mở đồng hồ tập trung cho việc ưu tiên', actionType: 'tool_focus', payload: '' },
      { command: '/quetweb', title: 'Phân tích nội dung một đường link web', description: 'Dán URL để AI đọc và đánh giá nhanh', actionType: 'prefill', payload: 'Kiểm tra và tóm tắt nhanh trang web: https://' },
      { command: '/donfile', title: 'Mở công cụ dọn & phân loại thư mục', description: 'Khởi chạy Disk Organizer ngay lập tức', actionType: 'tool_disk', payload: '' },
      { command: '/tomtat', title: 'Tổng kết tiến độ & quỹ giờ còn lại', description: 'Xem nhanh việc xong, việc chờ và giờ trống', actionType: 'prompt', payload: 'Tổng kết tiến độ các đầu việc hiện tại và quỹ giờ còn lại trong ca của mình.' },
    ],
  },
  thinking: {
    liveTitle: 'AI đang suy nghĩ & xử lý',
    collapsedTitle: '✦ Đã suy nghĩ & xử lý · {secs}s',
    stopBtn: 'Dừng',
    steps: {
      intent_analysis: 'Phân tích ý định',
      schedule_context: 'Đối chiếu quỹ giờ Ca Ngày / Ca Đêm',
      web_fetch: 'Truy xuất & kiểm tra trang web',
      memory_lookup: 'Truy xuất ngữ cảnh hội thoại',
      synthesizing: 'Tổng hợp phương án',
    },
  },
  persona: {
    nightShift: 'Night Shift',
    dayShift: 'Day Shift',
    roles: {
      IT_DEV: 'Developer',
      BUSINESS_BA: 'Business / BA',
      STUDENT: 'Researcher',
      CREATIVE: 'Creator',
      FITNESS_LIFESTYLE: 'Coach',
      HEALTHCARE: 'Clinician',
      CUSTOM: 'Workspace Pro',
    },
  },
  offline: {
    localFallbackBadge: '⚡ Dự phòng Cục bộ (Mất kết nối máy chủ)',
    localModeChip: 'Cục bộ',
    outboxPending: '⏳ Đã lưu cục bộ · Tự động gửi khi có mạng',
    outboxSynced: '✓ Đã đồng bộ đám mây',
    turnstileNotice: 'Cloudflare Turnstile phản hồi chậm — đã mở khóa gửi an toàn dự phòng.',
    turnstileRetry: 'Thử tải lại xác thực',
  },
};

const EN_EXT: ExtensionCopy = {
  proactiveStudio: {
    badge: 'Proactive Studio Canvas',
    greetingNight: 'Hi {name} — Night Shift ({start}–{end}) ready',
    greetingDay: 'Hi {name} — Day Shift ({start}–{end}) ready',
    subtitle: 'Pick a 1-tap action card below or type / to open quick Studio commands.',
    cards: [
      {
        id: 'schedule',
        badge: '01 · 1-Tap Shift',
        title: "Plan today's Day / Night shift",
        description: 'Balance Deep Work blocks and insert clean recovery breaks across midnight.',
        cta: 'Schedule Shift',
      },
      {
        id: 'disk',
        badge: '02 · Disk Hygiene',
        title: 'Clean & sort Downloads (Disk Organizer)',
        description: 'Inspect a local folder and sort docs, media, and installers safely in 1 tap.',
        cta: 'Open Disk Organizer',
      },
      {
        id: 'audit',
        badge: '03 · Web Auditor',
        title: 'Inspect & summarize any public webpage',
        description: 'Run safe SSRF-guarded content reading, SEO, security header & mobile checks.',
        cta: 'Open Web Auditor',
      },
    ],
    schedulePromptNight: 'Plan my Night Shift ({start}–{end}) schedule today, insert a 00:00 mid-shift break and prioritize high-impact work.',
    schedulePromptDay: 'Build my Day Shift ({start}–{end}) time-blocked plan today with clear Deep Work windows and balanced breaks.',
    signature: 'Crafted by Anh Kiệt · Pixel Planner Studio',
  },
  slashMenu: {
    header: 'Studio Slash Commands',
    hint: '↑ ↓ Enter to select',
    commands: [
      { command: '/lich', title: "Build today's time-blocked schedule", description: 'Arrange pending tasks into free time slots', actionType: 'prompt', payload: 'Organize my pending tasks into a time-blocked schedule for today with breaks.' },
      { command: '/cadem', title: 'Plan Cross-Midnight Night Shift (00:00)', description: 'Build an 18:00–06:00 timeline past midnight', actionType: 'prompt', payload: 'Plan my Night Shift 18:00–06:00 with a 00:00 mid-shift break and deployment slot.' },
      { command: '/taptrung', title: 'Start Deep Work Focus Session', description: 'Launch the timer for your top priority task', actionType: 'tool_focus', payload: '' },
      { command: '/quetweb', title: 'Analyze & summarize a webpage URL', description: 'Paste a public link to inspect safely', actionType: 'prefill', payload: 'Inspect and summarize this webpage: https://' },
      { command: '/donfile', title: 'Launch Smart Disk Organizer', description: 'Open local folder organizer modal right away', actionType: 'tool_disk', payload: '' },
      { command: '/tomtat', title: 'Summarize shift progress & capacity', description: 'Review completed tasks and free hours left', actionType: 'prompt', payload: 'Summarize my current progress and remaining focus hours in this shift.' },
    ],
  },
  thinking: {
    liveTitle: 'AI is thinking & executing',
    collapsedTitle: '✦ Thought & processed · {secs}s',
    stopBtn: 'Stop',
    steps: {
      intent_analysis: 'Analyzing intent',
      schedule_context: 'Checking Day / Night shift capacity',
      web_fetch: 'Fetching & inspecting webpage',
      memory_lookup: 'Retrieving session context',
      synthesizing: 'Synthesizing plan',
    },
  },
  persona: {
    nightShift: 'Night Shift',
    dayShift: 'Day Shift',
    roles: VI_EXT.persona.roles,
  },
  offline: {
    localFallbackBadge: '⚡ Local Fallback (Server Unreachable)',
    localModeChip: 'Local',
    outboxPending: '⏳ Saved locally · Auto-syncs when online',
    outboxSynced: '✓ Synced to cloud',
    turnstileNotice: 'Cloudflare Turnstile timed out — safe fallback verification unlocked.',
    turnstileRetry: 'Retry verification',
  },
};

const JA_EXT: ExtensionCopy = {
  proactiveStudio: {
    badge: 'Proactive Studio Canvas',
    greetingNight: '{name}さん — 夜勤モード ({start}–{end}) の準備が整いました',
    greetingDay: '{name}さん — 日勤モード ({start}–{end}) の準備が整いました',
    subtitle: '下のワンタップ操作を選ぶか、/ を入力してスマートコマンドを呼び出せます。',
    cards: [
      {
        id: 'schedule',
        badge: '01 · ワンタップ予定',
        title: '本日の日勤 / 夜勤スケジュール作成',
        description: '00:00跨ぎの休憩ブロックを含めてDeep Workの時間割を自動設計します。',
        cta: 'スケジュール作成',
      },
      {
        id: 'disk',
        badge: '02 · フォルダ整理',
        title: 'ダウンロード整理 (Disk Organizer)',
        description: 'ローカルフォルダ内の書類・画像・インストーラを安全に自動仕分けします。',
        cta: 'Disk Organizerを開く',
      },
      {
        id: 'audit',
        badge: '03 · Web Auditor',
        title: '公開Webページの要約と品質チェック',
        description: 'SSRF保護のもと、内容要約・SEO・セキュリティヘッダーを素早く診断します。',
        cta: 'Web Auditorを開く',
      },
    ],
    schedulePromptNight: '本日の夜勤シフト（{start}–{end}）の予定を組み、00:00に休憩を入れて優先タスクを配置してください。',
    schedulePromptDay: '本日の日勤シフト（{start}–{end}）のタイムブロック予定をバランス良く作成してください。',
    signature: 'Crafted by Anh Kiệt · Pixel Planner Studio',
  },
  slashMenu: {
    header: 'Studio クイックコマンド',
    hint: '↑ ↓ Enter で選択',
    commands: [
      { command: '/lich', title: '本日のタイムブロック予定を作成', description: '未完了タスクを空き時間帯へ自動配置', actionType: 'prompt', payload: '本日のタスクを優先度順にタイムブロックで整理してください。' },
      { command: '/cadem', title: '00:00跨ぎ夜勤スケジュール作成', description: '18:00〜06:00の深夜シフトを自動生成', actionType: 'prompt', payload: '18:00〜06:00の夜勤予定を作成し、00:00に休憩ブロックを入れてください。' },
      { command: '/taptrung', title: 'ディープワーク集中を開始', description: '最優先タスクの集中タイマーを起動', actionType: 'tool_focus', payload: '' },
      { command: '/quetweb', title: 'Webページの内容を安全に解析・要約', description: '公開URLを入力して診断を実行', actionType: 'prefill', payload: 'このWebページを要約してチェックしてください: https://' },
      { command: '/donfile', title: 'フォルダ整理 (Disk Organizer) を開く', description: 'ローカル整理ツールをすぐ起動', actionType: 'tool_disk', payload: '' },
      { command: '/tomtat', title: 'シフト進捗と残り時間をまとめる', description: '完了状況と残りの稼働可能時間を集計', actionType: 'prompt', payload: '現在のタスク進捗とシフト内の残り時間を要約してください。' },
    ],
  },
  thinking: {
    liveTitle: 'AIが思考・ツールを実行中',
    collapsedTitle: '✦ 思考・処理完了 · {secs}秒',
    stopBtn: '停止',
    steps: {
      intent_analysis: '意図を解析中',
      schedule_context: '日勤・夜勤シフトの空き時間を確認中',
      web_fetch: 'Webページを取得・検証中',
      memory_lookup: '会話コンテキストを参照中',
      synthesizing: '最適なプランを統合中',
    },
  },
  persona: {
    nightShift: 'Night Shift',
    dayShift: 'Day Shift',
    roles: VI_EXT.persona.roles,
  },
  offline: {
    localFallbackBadge: '⚡ ローカル予備エンジン（サーバー未接続）',
    localModeChip: 'ローカル',
    outboxPending: '⏳ ローカル保存済み · 接続復旧時に自動送信',
    outboxSynced: '✓ クラウド同期完了',
    turnstileNotice: 'Cloudflare認証がタイムアウトしたため、安全な予備検証を有効化しました。',
    turnstileRetry: '認証を再読み込み',
  },
};

export function getStudioExtensionCopy(lang: AppLanguage = getActiveLanguage()): ExtensionCopy {
  if (lang === 'en') return EN_EXT;
  if (lang === 'ja') return JA_EXT;
  return VI_EXT;
}
