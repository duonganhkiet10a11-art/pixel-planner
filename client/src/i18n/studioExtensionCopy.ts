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
  defaultFollowUps: [string, string];
  guestLimit: {
    badge: string;
    title: string;
    description: string;
    loginCta: string;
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
    hint: '↑ ↓ Enter để chèn mẫu',
    commands: [
      { command: '/lich', title: 'Xếp khung giờ làm việc hôm nay', description: 'Chèn mẫu sắp xếp đầu việc vào trục giờ', actionType: 'prefill', payload: 'Xếp khung giờ làm việc hôm nay theo thứ tự ưu tiên: <chi tiết đầu việc>' },
      { command: '/cadem', title: 'Lập lịch Ca Đêm vắt qua 00:00', description: 'Chèn mẫu tạo trục ca đêm qua nửa đêm', actionType: 'prefill', payload: 'Lập lịch Ca Đêm từ 18:00 đến 06:00, nghỉ giữa ca lúc 00:00: <chi tiết ca>' },
      { command: '/taptrung', title: 'Khởi động phiên Deep Work', description: 'Chèn mẫu thiết lập phiên tập trung sâu', actionType: 'prefill', payload: 'Khởi động phiên Deep Work 50 phút cho nhiệm vụ: <tên nhiệm vụ>' },
      { command: '/quetweb', title: 'Phân tích nội dung một đường link web', description: 'Chèn mẫu phân tích URL trang web công khai', actionType: 'prefill', payload: 'Kiểm tra và tóm tắt nhanh trang web: <nhập URL>' },
      { command: '/donfile', title: 'Dọn & phân loại thư mục cục bộ', description: 'Chèn mẫu lập kế hoạch sắp xếp thư mục', actionType: 'prefill', payload: 'Lập kế hoạch dọn dẹp và phân loại thư mục: <tên thư mục>' },
      { command: '/tomtat', title: 'Tổng kết tiến độ & quỹ giờ còn lại', description: 'Chèn mẫu tổng hợp việc xong và giờ trống', actionType: 'prefill', payload: 'Tổng kết tiến độ công việc hiện tại và quỹ giờ còn lại: <ghi chú thêm>' },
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
  defaultFollowUps: [
    'Giúp mình thêm 1 việc trọng tâm hôm nay',
    'Chốt Top 3 mục tiêu nhẹ nhàng nhất hôm nay',
  ],
  guestLimit: {
    badge: 'Giới hạn khách · 3/3 lượt miễn phí',
    title: 'Bạn đã dùng hết 3 lượt trò chuyện miễn phí',
    description:
      'Đăng nhập để tiếp tục cuộc trò chuyện này, toàn bộ lịch sử chat hiện tại sẽ được giữ nguyên và đồng bộ tự động vào tài khoản của bạn.',
    loginCta: 'Đăng nhập để tiếp tục',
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
    hint: '↑ ↓ Enter to insert',
    commands: [
      { command: '/lich', title: "Build today's time-blocked schedule", description: 'Insert time-blocking prompt for pending tasks', actionType: 'prefill', payload: "Build today's time-blocked schedule by priority: <task details>" },
      { command: '/cadem', title: 'Plan Cross-Midnight Night Shift (00:00)', description: 'Insert 18:00–06:00 night shift schedule prompt', actionType: 'prefill', payload: 'Plan my Night Shift 18:00–06:00 with a 00:00 mid-shift break: <shift details>' },
      { command: '/taptrung', title: 'Start Deep Work Focus Session', description: 'Insert prompt to plan a Deep Work focus block', actionType: 'prefill', payload: 'Prepare a 50-minute Deep Work session for: <task name>' },
      { command: '/quetweb', title: 'Analyze & summarize a webpage URL', description: 'Insert prompt to inspect a public webpage safely', actionType: 'prefill', payload: 'Inspect and summarize this webpage: <enter URL>' },
      { command: '/donfile', title: 'Organize & categorize local folder', description: 'Insert folder cleanup planning prompt', actionType: 'prefill', payload: 'Suggest a clean file organization plan for: <folder name>' },
      { command: '/tomtat', title: 'Summarize shift progress & capacity', description: 'Insert shift progress summary prompt', actionType: 'prefill', payload: 'Summarize my current progress and remaining shift hours: <optional note>' },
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
  defaultFollowUps: [
    'Help me add 1 key focus task today',
    'Lock in my Top 3 lightest wins for today',
  ],
  guestLimit: {
    badge: 'Guest Preview · 3/3 free turns used',
    title: 'You have reached the 3 free chat turns limit',
    description:
      'Sign in to continue this conversation — all of your current messages will be preserved and synced automatically to your account.',
    loginCta: 'Sign in to continue',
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
    hint: '↑ ↓ Enter で挿入',
    commands: [
      { command: '/lich', title: '本日のタイムブロック予定を作成', description: '本日のスケジュール作成テンプレートを挿入', actionType: 'prefill', payload: '本日のタスクを優先度順にタイムブロックで整理してください: <詳細>' },
      { command: '/cadem', title: '00:00跨ぎ夜勤スケジュール作成', description: '18:00〜06:00の夜勤予定テンプレートを挿入', actionType: 'prefill', payload: '18:00〜06:00の夜勤予定を作成し、00:00に休憩を入れてください: <シフト詳細>' },
      { command: '/taptrung', title: 'ディープワーク集中を開始', description: '50分集中ブロックの相談テンプレートを挿入', actionType: 'prefill', payload: '50分間のディープワーク集中ブロックを組んでください: <タスク名>' },
      { command: '/quetweb', title: 'Webページの内容を安全に解析・要約', description: '公開URL解析テンプレートを挿入', actionType: 'prefill', payload: 'このWebページを要約・チェックしてください: <URLを入力>' },
      { command: '/donfile', title: 'フォルダ整理プランを作成', description: 'ローカルフォルダの分類・整理案テンプレートを挿入', actionType: 'prefill', payload: 'フォルダ内のファイル整理プランを提案してください: <フォルダ名>' },
      { command: '/tomtat', title: 'シフト進捗と残り時間をまとめる', description: '進捗サマリーテンプレートを挿入', actionType: 'prefill', payload: '現在の進捗とシフト内の残り時間を要約してください: <補足>' },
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
  defaultFollowUps: [
    '今日の重要タスクを1件追加してもらう',
    '今日無理なく達成できるトップ3の目標を確定する',
  ],
  guestLimit: {
    badge: 'ゲスト体験 · 3/3回利用済み',
    title: '無料体験の3回チャット上限に達しました',
    description:
      'ログインして会話を続けましょう。現在の会話履歴はすべて保持され、アカウントに自動同期されます。',
    loginCta: 'ログインして続ける',
  },
};

export function getStudioExtensionCopy(lang: AppLanguage = getActiveLanguage()): ExtensionCopy {
  if (lang === 'en') return EN_EXT;
  if (lang === 'ja') return JA_EXT;
  return VI_EXT;
}
