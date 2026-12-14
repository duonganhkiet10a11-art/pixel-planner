import type { AppLanguage } from './I18nContext';
import type { BillingCycle, PaymentMethod, PlanGateErrorCode, PlanTier } from '../types/models';

export interface BillingCopy {
  tierNames: Record<PlanTier, string>;
  cycleBadges: Record<BillingCycle, string>;
  methodLabels: Record<PaymentMethod, string>;
  modal: {
    eyebrow: string;
    title: string;
    subtitle: string;
    monthly: string;
    yearly: string;
    saveBadge: string;
    perMonth: string;
    perYear: string;
    perForever: string;
    freePrice: string;
    monthlySubHint: string;
    yearlySubHints: Record<Exclude<PlanTier, 'FREE'>, string>;
    freeSubHint: string;
    statusPrefix: string;
    expiryPrefix: string;
    quotaToday: string;
    unlimited: string;
    popularBadge: string;
    currentBtn: string;
    includedLowerBtn: string;
    renewYearlyBtn: string;
    activeYearlyBtn: string;
    convertPaidBtn: string;
    upgradeProBtn: string;
    upgradeUltraBtn: string;
    historyLink: string;
    studentBannerTitle: string;
    studentBannerDesc: string;
    studentBannerBtn: string;
    studentVerifiedBadge: string;
    deltaHeaders: Record<PlanTier, string>;
    features: Record<PlanTier, string[]>;
  };
  checkout: {
    eyebrow: string;
    title: string;
    backBtn: string;
    summaryTitle: string;
    planLabel: string;
    cycleLabel: string;
    monthlyText: string;
    yearlyText: string;
    renewalLabel: string;
    totalLabel: string;
    instantTab: string;
    vietqrTab: string;
    instantTitle: string;
    instantDesc: string;
    instantBtn: string;
    processing: string;
    qrTitle: string;
    qrBank: string;
    qrAccount: string;
    qrHolder: string;
    qrContent: string;
    copyBtn: string;
    copiedBtn: string;
    qrConfirmBtn: string;
  };
  success: {
    eyebrow: string;
    title: string;
    subtitle: string;
    orderCode: string;
    plan: string;
    validity: string;
    amount: string;
    method: string;
    methodInstant: string;
    methodQr: string;
    unlockedTitle: string;
    startBtn: string;
    historyBtn: string;
  };
  history: {
    title: string;
    empty: string;
    paid: string;
    pending: string;
    cancelled: string;
    viewInvoice: string;
    currentSummaryLabel: string;
    expiresOn: string;
    noExpiry: string;
    close: string;
  };
  touchpoints: {
    upgradeTitle: string;
    upgradeSub: string;
    upgradeCta: string;
    activeStatusSub: string;
    managePlan: string;
    lockPro: string;
    lockUltra: string;
    multiDayBtn: string;
    exportReportBtn: string;
    gateActionBtn: string;
    gateMessages: Record<PlanGateErrorCode, string>;
  };
}

const VI_BILLING: BillingCopy = {
  tierNames: { FREE: 'Free', PRO: 'Pro', ULTRA_PRO: 'Ultra Pro' },
  cycleBadges: { MONTHLY: 'Chu kỳ tháng', YEARLY: 'Chu kỳ năm', STUDENT_6M: 'Sinh viên 6 tháng' },
  methodLabels: {
    VIETQR: 'VietQR',
    SEPAY: 'SePay',
    DEMO_INSTANT: '1-Chạm',
    STUDENT_PASS: 'Student Pass',
    ADMIN_MANUAL: 'Admin đối soát',
  },
  modal: {
    eyebrow: 'Pixel Planner · Gói thành viên',
    title: 'Nâng cấp không gian làm việc của bạn',
    subtitle: 'Mở khóa giới hạn Pixel AI, Quét web, xếp lịch đa ngày và đồng bộ đa thiết bị.',
    monthly: 'Theo tháng',
    yearly: 'Theo năm',
    saveBadge: 'Tiết kiệm 25%',
    perMonth: '/ tháng',
    perYear: '/ năm',
    perForever: '/ mãi mãi',
    freePrice: '0đ',
    monthlySubHint: 'Thanh toán linh hoạt từng tháng, hủy bất cứ lúc nào',
    yearlySubHints: {
      PRO: 'Chỉ ~57.500đ/tháng · Tiết kiệm 258.000đ',
      ULTRA_PRO: 'Chỉ ~124.000đ/tháng · Tiết kiệm 538.000đ',
    },
    freeSubHint: 'Trải nghiệm cốt lõi miễn phí trọn đời',
    statusPrefix: 'Gói hiện tại',
    expiryPrefix: 'HSD',
    quotaToday: 'Hôm nay đã dùng',
    unlimited: 'Không giới hạn',
    popularBadge: 'Phổ biến nhất',
    currentBtn: 'Đang sử dụng',
    includedLowerBtn: 'Đã bao gồm trong gói cao hơn',
    renewYearlyBtn: 'Gia hạn gói năm (Tiết kiệm 25%)',
    activeYearlyBtn: 'Đang dùng chu kỳ Năm',
    convertPaidBtn: 'Gia hạn gói trả phí',
    upgradeProBtn: 'Nâng cấp Pro',
    upgradeUltraBtn: 'Lên Ultra Pro',
    historyLink: 'Lịch sử thanh toán',
    studentBannerTitle: 'Ưu đãi Sinh viên (Miễn phí 6 tháng Pro)',
    studentBannerDesc: 'Bạn là sinh viên? Nhận miễn phí 6 tháng gói Pro để trải nghiệm đầy đủ tính năng và đồng hành góp ý cải thiện Pixel Planner.',
    studentBannerBtn: 'Nhận ưu đãi sinh viên',
    studentVerifiedBadge: 'Đã kích hoạt gói Pro Sinh viên (180 ngày)',
    deltaHeaders: {
      FREE: 'Khởi đầu tối giản:',
      PRO: 'Mọi quyền lợi Free, mở khóa thêm:',
      ULTRA_PRO: 'Mọi quyền lợi Pro, mở khóa thêm:',
    },
    features: {
      FREE: [
        '15 lượt hỏi Pixel AI mỗi ngày (tốc độ tiêu chuẩn)',
        'Tối đa 30 công việc đang hoạt động',
        'Ca Ngày / Ca Đêm cơ bản trên 1 thiết bị',
      ],
      PRO: [
        '150 lượt hỏi Pixel AI / ngày với tốc độ ưu tiên',
        'Không giới hạn công việc & nhắc nhở thông minh',
        'Mở khóa Quét web (/quetweb) & tóm tắt URL',
        'Báo cáo hiệu suất tuần & đồng bộ 3 thiết bị (Web + Windows .exe)',
      ],
      ULTRA_PRO: [
        'Không giới hạn lượt hỏi Pixel AI & suy luận sâu Deep Reasoning',
        'Trợ lý tự động xếp lịch thông minh đa ngày',
        'Xuất báo cáo tiến độ PDF/CSV & phân tích xu hướng tháng',
        'Đa thiết bị không giới hạn + Huy hiệu Ultra Pro',
      ],
    },
  },
  checkout: {
    eyebrow: 'Thanh toán an toàn',
    title: 'Hoàn tất nâng cấp gói',
    backBtn: 'Chọn gói khác',
    summaryTitle: 'Tóm tắt đơn hàng',
    planLabel: 'Gói nâng cấp',
    cycleLabel: 'Chu kỳ',
    monthlyText: 'Hàng tháng (30 ngày)',
    yearlyText: 'Hàng năm (365 ngày)',
    renewalLabel: 'Gia hạn tiếp theo',
    totalLabel: 'Tổng thanh toán',
    instantTab: 'Thanh toán 1-Chạm',
    vietqrTab: 'Chuyển khoản VietQR',
    instantTitle: 'Trải nghiệm kích hoạt tức thì',
    instantDesc: 'Kích hoạt gói ngay lập tức để trải nghiệm toàn bộ tính năng cao cấp trên Web, Electron và Mobile.',
    instantBtn: 'Xác nhận thanh toán & Kích hoạt ngay',
    processing: 'Đang xử lý kích hoạt...',
    qrTitle: 'Quét mã VietQR bằng app ngân hàng',
    qrBank: 'Ngân hàng',
    qrAccount: 'Số tài khoản',
    qrHolder: 'Chủ tài khoản',
    qrContent: 'Nội dung CK',
    copyBtn: 'Sao chép',
    copiedBtn: 'Đã chép',
    qrConfirmBtn: 'Tôi đã chuyển khoản',
  },
  success: {
    eyebrow: 'Giao dịch hoàn tất',
    title: 'Thanh toán thành công',
    subtitle: 'Gói thành viên mới đã được kích hoạt tức thì trên tài khoản của bạn.',
    orderCode: 'Mã giao dịch',
    plan: 'Gói đã kích hoạt',
    validity: 'Hiệu lực đến',
    amount: 'Số tiền đã thanh toán',
    method: 'Phương thức',
    methodInstant: 'Thanh toán nhanh 1-Chạm',
    methodQr: 'Chuyển khoản VietQR',
    unlockedTitle: 'Quyền lợi mới vừa mở khóa',
    startBtn: 'Bắt đầu trải nghiệm ngay',
    historyBtn: 'Xem lịch sử thanh toán',
  },
  history: {
    title: 'Lịch sử thanh toán & Hóa đơn',
    empty: 'Chưa có giao dịch nâng cấp nào.',
    paid: 'Đã thanh toán',
    pending: 'Đang chờ',
    cancelled: 'Đã hủy',
    viewInvoice: 'Xem hóa đơn',
    currentSummaryLabel: 'Gói đang sử dụng',
    expiresOn: 'Hết hạn',
    noExpiry: 'Không thời hạn',
    close: 'Đóng',
  },
  touchpoints: {
    upgradeTitle: 'Nâng cấp Pro',
    upgradeSub: '150 lượt AI/ngày · Quét web',
    upgradeCta: 'Nâng cấp',
    activeStatusSub: 'Đang hoạt động',
    managePlan: 'Quản lý gói',
    lockPro: 'Pro',
    lockUltra: 'Ultra',
    multiDayBtn: 'Xếp lịch đa ngày',
    exportReportBtn: 'Xuất báo cáo',
    gateActionBtn: 'Xem bảng gói nâng cấp',
    gateMessages: {
      PLAN_LIMIT_REACHED: 'Bạn đã dùng hết lượt hỏi Pixel AI hôm nay. Nâng cấp để mở rộng hạn mức.',
      TASK_LIMIT_REACHED: 'Gói Free giới hạn 30 việc đang chờ. Nâng cấp Pro để tạo việc không giới hạn.',
      FEATURE_REQUIRES_PRO: 'Tính năng Quét web (/quetweb) yêu cầu gói Pro trở lên.',
      FEATURE_REQUIRES_ULTRA: 'Xếp lịch đa ngày và xuất báo cáo tiến độ yêu cầu gói Ultra Pro.',
      QUOTA_WINDOW_EXHAUSTED: 'Bạn đã dùng hết hạn mức chu kỳ hiện tại. Vui lòng chờ hồi lại hoặc nâng cấp gói.',
      MODE_LOCKED: 'Chế độ suy nghĩ nâng cao yêu cầu gói Pro hoặc Ultra Pro.',
    },
  },
};

const EN_BILLING: BillingCopy = {
  tierNames: { FREE: 'Free', PRO: 'Pro', ULTRA_PRO: 'Ultra Pro' },
  cycleBadges: { MONTHLY: 'Monthly cycle', YEARLY: 'Yearly cycle', STUDENT_6M: 'Student 6M Pass' },
  methodLabels: {
    VIETQR: 'VietQR',
    SEPAY: 'SePay',
    DEMO_INSTANT: '1-Tap Instant',
    STUDENT_PASS: 'Student Pass',
    ADMIN_MANUAL: 'Admin Manual',
  },
  modal: {
    eyebrow: 'Pixel Planner · Membership',
    title: 'Upgrade your workspace',
    subtitle: 'Unlock higher Pixel AI quotas, Web Scan, multi-day scheduling, and multi-device sync.',
    monthly: 'Monthly',
    yearly: 'Yearly',
    saveBadge: 'Save 25%',
    perMonth: '/ month',
    perYear: '/ year',
    perForever: '/ forever',
    freePrice: '0đ',
    monthlySubHint: 'Flexible monthly billing, cancel anytime',
    yearlySubHints: {
      PRO: 'Just ~57.500đ/mo · Save 258.000đ',
      ULTRA_PRO: 'Just ~124.000đ/mo · Save 538.000đ',
    },
    freeSubHint: 'Core planning free forever',
    statusPrefix: 'Current plan',
    expiryPrefix: 'Exp',
    quotaToday: 'Used today',
    unlimited: 'Unlimited',
    popularBadge: 'Most Popular',
    currentBtn: 'Current Plan',
    includedLowerBtn: 'Included in your plan',
    renewYearlyBtn: 'Switch to Yearly (Save 25%)',
    activeYearlyBtn: 'Active on Yearly plan',
    convertPaidBtn: 'Renew Paid Plan',
    upgradeProBtn: 'Upgrade to Pro',
    upgradeUltraBtn: 'Go Ultra Pro',
    historyLink: 'Billing history',
    studentBannerTitle: 'Student Offer (Free 6 Months Pro)',
    studentBannerDesc: 'Are you a student? Claim 6 months of Pro for free to unlock full capabilities and share feedback to improve Pixel Planner.',
    studentBannerBtn: 'Claim Student Offer',
    studentVerifiedBadge: 'Student Pro Pass Activated (180 days)',
    deltaHeaders: {
      FREE: 'Essential foundation:',
      PRO: 'Everything in Free, plus:',
      ULTRA_PRO: 'Everything in Pro, plus:',
    },
    features: {
      FREE: [
        '15 Pixel AI prompts per day (standard speed)',
        'Up to 30 active tasks',
        'Day / Night shift basics on 1 primary device',
      ],
      PRO: [
        '150 Pixel AI prompts / day with priority speed',
        'Unlimited tasks & smart reminders',
        'Full Web Scan (/quetweb) & URL-to-task extraction',
        'Weekly analytics & sync across 3 devices (Web + Windows .exe)',
      ],
      ULTRA_PRO: [
        'Unlimited Pixel AI prompts & Deep Reasoning mode',
        'Smart multi-day auto-scheduling assistant',
        'PDF/CSV progress report export & monthly trends',
        'Unlimited devices + Ultra Pro badge',
      ],
    },
  },
  checkout: {
    eyebrow: 'Secure Checkout',
    title: 'Complete your upgrade',
    backBtn: 'Choose another plan',
    summaryTitle: 'Order Summary',
    planLabel: 'Plan',
    cycleLabel: 'Billing cycle',
    monthlyText: 'Monthly (30 days)',
    yearlyText: 'Yearly (365 days)',
    renewalLabel: 'Next renewal',
    totalLabel: 'Total due',
    instantTab: 'Instant Demo (1-Tap)',
    vietqrTab: 'VietQR Transfer',
    instantTitle: 'Instant activation experience',
    instantDesc: 'Activate immediately to test all premium capabilities across Web, Electron, and Mobile.',
    instantBtn: 'Confirm Payment & Activate Now',
    processing: 'Activating plan...',
    qrTitle: 'Scan VietQR with your banking app',
    qrBank: 'Bank',
    qrAccount: 'Account No.',
    qrHolder: 'Account Name',
    qrContent: 'Reference',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    qrConfirmBtn: 'I have completed the transfer',
  },
  success: {
    eyebrow: 'Payment Complete',
    title: 'Payment Successful',
    subtitle: 'Your upgraded plan is now active across your workspace.',
    orderCode: 'Order ID',
    plan: 'Activated Plan',
    validity: 'Valid Until',
    amount: 'Amount Paid',
    method: 'Payment Method',
    methodInstant: '1-Tap Instant Activation',
    methodQr: 'VietQR Bank Transfer',
    unlockedTitle: 'Newly Unlocked Benefits',
    startBtn: 'Start Experiencing Now',
    historyBtn: 'View Billing History',
  },
  history: {
    title: 'Billing History & Invoices',
    empty: 'No upgrade transactions yet.',
    paid: 'Paid',
    pending: 'Pending',
    cancelled: 'Cancelled',
    viewInvoice: 'View invoice',
    currentSummaryLabel: 'Active plan',
    expiresOn: 'Expires',
    noExpiry: 'Lifetime',
    close: 'Close',
  },
  touchpoints: {
    upgradeTitle: 'Upgrade to Pro',
    upgradeSub: '150 AI/day · Web Scan',
    upgradeCta: 'Upgrade',
    activeStatusSub: 'Active plan',
    managePlan: 'Manage plan',
    lockPro: 'Pro',
    lockUltra: 'Ultra',
    multiDayBtn: 'Multi-day Auto Schedule',
    exportReportBtn: 'Export Report',
    gateActionBtn: 'View Upgrade Plans',
    gateMessages: {
      PLAN_LIMIT_REACHED: 'Daily Pixel AI quota reached. Upgrade your plan for higher limits.',
      TASK_LIMIT_REACHED: 'Free plan is limited to 30 active tasks. Upgrade to Pro for unlimited tasks.',
      FEATURE_REQUIRES_PRO: 'Web Scan (/quetweb) requires Pro or higher.',
      FEATURE_REQUIRES_ULTRA: 'Multi-day auto-scheduling and report export require Ultra Pro.',
      QUOTA_WINDOW_EXHAUSTED: 'Current usage window reached. Wait for reset or upgrade your plan.',
      MODE_LOCKED: 'This reasoning mode requires Pro or Ultra Pro.',
    },
  },
};

const JA_BILLING: BillingCopy = {
  tierNames: { FREE: 'Free', PRO: 'Pro', ULTRA_PRO: 'Ultra Pro' },
  cycleBadges: { MONTHLY: '月払い', YEARLY: '年払い', STUDENT_6M: '学生6ヶ月特典' },
  methodLabels: {
    VIETQR: 'VietQR',
    SEPAY: 'SePay',
    DEMO_INSTANT: '即時決済',
    STUDENT_PASS: 'Student Pass',
    ADMIN_MANUAL: '管理者承認',
  },
  modal: {
    eyebrow: 'Pixel Planner · プラン',
    title: 'ワークスペースをアップグレード',
    subtitle: 'Pixel AI利用枠、Webスキャン、複数日自動スケジュール、マルチデバイス同期を解放。',
    monthly: '月払い',
    yearly: '年払い',
    saveBadge: '25%お得',
    perMonth: '/ 月',
    perYear: '/ 年',
    perForever: '/ 永久無料',
    freePrice: '0đ',
    monthlySubHint: '柔軟な月額払い・いつでも解約可能',
    yearlySubHints: {
      PRO: '月額換算 約57.500đ · 258.000đお得',
      ULTRA_PRO: '月額換算 約124.000đ · 538.000đお得',
    },
    freeSubHint: '基本プランは永久無料',
    statusPrefix: '現在のプラン',
    expiryPrefix: '期限',
    quotaToday: '本日の利用数',
    unlimited: '無制限',
    popularBadge: '一番人気',
    currentBtn: '利用中',
    includedLowerBtn: '現在のプランに含まれています',
    renewYearlyBtn: '年額プランへ変更 (25%お得)',
    activeYearlyBtn: '年額プラン利用中',
    convertPaidBtn: '有料プランを更新',
    upgradeProBtn: 'Proへアップグレード',
    upgradeUltraBtn: 'Ultra Proへ',
    historyLink: '支払い履歴',
    studentBannerTitle: '学生応援プログラム（Pro 6ヶ月無料）',
    studentBannerDesc: '学生の方へ：6ヶ月間のProプランを無料で解放し、フィードバックでPixel Plannerの進化にご協力ください。',
    studentBannerBtn: '学生特典を受け取る',
    studentVerifiedBadge: '学生Pro特典が有効です（180日間）',
    deltaHeaders: {
      FREE: '基本機能:',
      PRO: 'Freeの全機能に加え:',
      ULTRA_PRO: 'Proの全機能に加え:',
    },
    features: {
      FREE: [
        'Pixel AI 1日15回まで（標準速度）',
        '進行中タスク最大30件',
        '日勤・夜勤の基本機能（1台）',
      ],
      PRO: [
        'Pixel AI 1日150回（優先高速レスポンス）',
        'タスク登録無制限・スマート通知',
        'Webスキャン（/quetweb）・URL要約',
        '週間レポート＆最大3台同期（Web + Windows .exe）',
      ],
      ULTRA_PRO: [
        'Pixel AI 無制限・Deep Reasoning推論',
        '複数日スマート自動スケジュール',
        'PDF/CSV進捗レポート出力・月次分析',
        '端末数無制限 + Ultra Proバッジ',
      ],
    },
  },
  checkout: {
    eyebrow: '安全な決済',
    title: 'アップグレードを完了',
    backBtn: 'プランを選び直す',
    summaryTitle: '注文概要',
    planLabel: '選択プラン',
    cycleLabel: '請求サイクル',
    monthlyText: '月額（30日間）',
    yearlyText: '年額（365日間）',
    renewalLabel: '次回更新日',
    totalLabel: 'お支払い合計',
    instantTab: 'ワンタップ即時決済',
    vietqrTab: 'VietQR振込',
    instantTitle: '即時有効化体験',
    instantDesc: 'Web・Electron・モバイルですぐに上位プランの全機能を体験できます。',
    instantBtn: '支払いを確定して今すぐ有効化',
    processing: '有効化しています...',
    qrTitle: '銀行アプリでVietQRをスキャン',
    qrBank: '銀行',
    qrAccount: '口座番号',
    qrHolder: '口座名義',
    qrContent: '振込内容',
    copyBtn: 'コピー',
    copiedBtn: 'コピー済み',
    qrConfirmBtn: '振込を完了しました',
  },
  success: {
    eyebrow: '決済完了',
    title: 'お支払いが完了しました',
    subtitle: '新しいプランがアカウントに即時適用されました。',
    orderCode: '取引コード',
    plan: '有効化プラン',
    validity: '有効期限',
    amount: 'お支払い金額',
    method: '決済方法',
    methodInstant: 'ワンタップ即時決済',
    methodQr: 'VietQR銀行振込',
    unlockedTitle: '新しく解放された特典',
    startBtn: '今すぐ体験を始める',
    historyBtn: '支払い履歴を見る',
  },
  history: {
    title: 'お支払い履歴・電子領収書',
    empty: '決済履歴はまだありません。',
    paid: '支払済み',
    pending: '保留中',
    cancelled: 'キャンセル',
    viewInvoice: '領収書を見る',
    currentSummaryLabel: '利用中のプラン',
    expiresOn: '有効期限',
    noExpiry: '無期限',
    close: '閉じる',
  },
  touchpoints: {
    upgradeTitle: 'Proへアップグレード',
    upgradeSub: 'AI 150回/日 · Webスキャン',
    upgradeCta: 'アップグレード',
    activeStatusSub: '有効中',
    managePlan: 'プラン管理',
    lockPro: 'Pro',
    lockUltra: 'Ultra',
    multiDayBtn: '複数日自動配置',
    exportReportBtn: 'レポート出力',
    gateActionBtn: 'プラン一覧を見る',
    gateMessages: {
      PLAN_LIMIT_REACHED: '本日のPixel AI利用上限に達しました。アップグレードで上限を拡張できます。',
      TASK_LIMIT_REACHED: 'Freeプランは進行中タスク30件までです。Proで無制限に利用できます。',
      FEATURE_REQUIRES_PRO: 'Webスキャン（/quetweb）はPro以上のプランが必要です。',
      FEATURE_REQUIRES_ULTRA: '複数日自動スケジュールとレポート出力にはUltra Proが必要です。',
      QUOTA_WINDOW_EXHAUSTED: '現在の利用枠の上限に達しました。回復を待つかプランをアップグレードしてください。',
      MODE_LOCKED: 'この思考モードはProまたはUltra Proプランで利用できます。',
    },
  },
};

export function getBillingCopy(lang: AppLanguage): BillingCopy {
  if (lang === 'en') return EN_BILLING;
  if (lang === 'ja') return JA_BILLING;
  return VI_BILLING;
}

export function formatVndPrice(amount: number): string {
  if (amount === 0) return '0đ';
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}
