import type { AppLanguage } from '../../i18n/locales/vi/common';

export type LegalDocTab = 'terms' | 'privacy' | 'contact';

export const LEGAL_EFFECTIVE_DATE = '09/12/2026';
export const ZALO_PHONE_RAW = '0354279780';
export const ZALO_PHONE_DISPLAY = '0354 279 780';
export const ZALO_URL = 'https://zalo.me/0354279780';

export interface ContactChannelItem {
  id: string;
  role: string;
  value: string;
  display: string;
  href?: string;
}

export interface DataSubjectRightItem {
  code: string;
  title: string;
  detail: string;
}

export interface TermsSectionItem {
  heading: string;
  points: string[];
}

export interface LegalLocalizedContent {
  channels: ContactChannelItem[];
  rights11: DataSubjectRightItem[];
  termsSections: TermsSectionItem[];
}

export const CONTACT_CHANNELS = [
  { id: 'zalo', role: 'Hỗ trợ Kỹ thuật & Cài đặt (Zalo)', value: ZALO_PHONE_RAW, display: '0354 279 780', href: ZALO_URL },
  { id: 'dpo', role: 'Cán bộ Bảo vệ Dữ liệu (DPO · Yêu cầu 11 quyền)', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
  { id: 'security', role: 'Báo cáo Lỗ hổng Bảo mật (Responsible Disclosure)', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
  { id: 'support', role: 'Hỗ trợ Chung & Bản quyền Doanh nghiệp', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
] as const;

export const DATA_SUBJECT_RIGHTS_11: DataSubjectRightItem[] = [
  { code: '01', title: 'Quyền được biết', detail: 'Minh bạch mục đích, phạm vi, loại dữ liệu và nơi lưu trữ (Local SQLite / E2EE Cloud).' },
  { code: '02', title: 'Quyền đồng ý', detail: 'Tự do lựa chọn chế độ Offline Lock hoàn toàn hoặc bật đồng bộ đám mây E2EE.' },
  { code: '03', title: 'Quyền truy cập & xem', detail: 'Xem toàn bộ công việc, lịch sử AI, phiên đăng nhập và nhật ký bảo mật bất kỳ lúc nào.' },
  { code: '04', title: 'Quyền rút lại sự đồng ý', detail: 'Bật Offline Lock Active hoặc thu hồi phiên thiết bị chỉ với 1 chạm để ngừng đồng bộ ngay.' },
  { code: '05', title: 'Quyền xóa dữ liệu', detail: 'Đặt lại dữ liệu công việc hoặc Xóa vĩnh viễn tài khoản & dữ liệu đám mây trong 1 chạm.' },
  { code: '06', title: 'Quyền hạn chế xử lý', detail: 'Khóa kết nối AI Cloud / Analytics để chỉ xử lý ngoại tuyến bằng mô hình Local LLM.' },
  { code: '07', title: 'Quyền cung cấp & di chuyển dữ liệu', detail: 'Trích xuất toàn bộ lịch trình, ghi chú và thiết lập sang tệp JSON / ICS / XLSX.' },
  { code: '08', title: 'Quyền phản đối xử lý', detail: 'Từ chối phân tích phụ trợ hoặc chọn ẩn dữ liệu nhạy cảm khỏi gợi ý AI.' },
  { code: '09', title: 'Quyền khiếu nại, tố cáo, khởi kiện', detail: 'Liên hệ DPO hoặc cơ quan có thẩm quyền khi phát hiện vi phạm quyền dữ liệu.' },
  { code: '10', title: 'Quyền yêu cầu bồi thường thiệt hại', detail: 'Được bảo vệ theo quy định pháp luật hiện hành nếu xảy ra vi phạm từ bên cung cấp.' },
  { code: '11', title: 'Quyền tự bảo vệ', detail: 'Tự giữ Khóa Mã Hóa Cá Nhân (E2EE AES-256-GCM) và kích hoạt bảo mật 2FA TOTP.' },
];

export const TERMS_SECTIONS: TermsSectionItem[] = [
  {
    heading: '1. Phạm vi cấp phép sử dụng phần mềm',
    points: [
      'Pixel Planner cấp cho bạn quyền sử dụng không độc quyền, không chuyển nhượng phần mềm trên Web PWA, Windows Desktop (.exe), iOS và Android phục vụ quản lý công việc cá nhân hoặc nội bộ hợp pháp.',
      'Các bản cập nhật tính năng và bản vá bảo mật tự động được cung cấp theo điều khoản hiện hành kể từ ngày hiệu lực 09/12/2026.',
    ],
  },
  {
    heading: '2. Bản quyền mã nguồn & Nhãn hiệu (Luật SHTT VN & Quốc tế)',
    points: [
      'Mã nguồn giao diện, kiến trúc AI Companion Studio, bộ nhận diện thương hiệu và tài sản đồ họa thuộc quyền sở hữu trí tuệ của Pixel Planner Studio theo Luật Sở hữu trí tuệ Việt Nam và điều ước quốc tế.',
      'Nghiêm cấm sao chép trái phép, dịch ngược mã đóng gói vì mục đích thương mại hoặc mạo danh thương hiệu Pixel Planner.',
    ],
  },
  {
    heading: '3. Quyền sở hữu tuyệt đối dữ liệu của người dùng',
    points: [
      'Bạn giữ 100% quyền sở hữu hợp pháp đối với toàn bộ công việc, ghi chú, lịch trình, tệp .docx/.xlsx/.pdf và nội dung hội thoại do bạn tạo hoặc nạp vào ứng dụng.',
      'Pixel Planner không tuyên bố quyền sở hữu hay khai thác nội dung cá nhân của bạn để huấn luyện mô hình công cộng.',
    ],
  },
  {
    heading: '4. Miễn trừ trách nhiệm đối với gợi ý & tự động xếp lịch AI',
    points: [
      'AI chỉ đóng vai trò trợ lý hỗ trợ sắp xếp khung giờ theo nhịp sinh học và tóm tắt tài liệu; quyết định thực thi và kiểm tra cuối cùng thuộc về người dùng.',
      'Bạn luôn có nút "Hoàn tác (Undo)" tức thì khi AI thay đổi lịch trình. Chất lượng mô hình tự host (Ollama / LM Studio) phụ thuộc vào phần cứng và tham số thiết bị của bạn.',
    ],
  },
  {
    heading: '5. Quy tắc sử dụng hợp pháp & Giải quyết tranh chấp (Luật Giao dịch điện tử 2023)',
    points: [
      'Không sử dụng công cụ đọc tệp/web hoặc AI để xâm nhập hệ thống trái phép, phát tán mã độc hay vi phạm quyền riêng tư bên thứ ba.',
      'Mọi tranh chấp phát sinh ưu tiên giải quyết thông qua thương lượng thiện chí với bộ phận Hỗ trợ & DPO trong 30 ngày; trường hợp không đạt thỏa thuận sẽ giải quyết theo pháp luật Việt Nam tại tòa án có thẩm quyền.',
    ],
  },
];

const EN_LEGAL: LegalLocalizedContent = {
  channels: [
    { id: 'zalo', role: 'Technical & Install Support (Zalo)', value: ZALO_PHONE_RAW, display: '0354 279 780', href: ZALO_URL },
    { id: 'dpo', role: 'Data Protection Officer (DPO · 11 Rights)', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
    { id: 'security', role: 'Vulnerability Disclosure (Security)', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
    { id: 'support', role: 'General Support & Enterprise Licensing', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
  ],
  rights11: [
    { code: '01', title: 'Right to be informed', detail: 'Full transparency on purpose, scope, data types, and storage location (Local SQLite / E2EE Cloud).' },
    { code: '02', title: 'Right of consent', detail: 'Choose strictly Offline Lock mode or opt into zero-knowledge E2EE cloud sync.' },
    { code: '03', title: 'Right of access', detail: 'Inspect tasks, AI history, active sessions, and security logs at any time.' },
    { code: '04', title: 'Right to withdraw consent', detail: 'Enable Offline Lock Active or revoke any device session with one tap to stop syncing immediately.' },
    { code: '05', title: 'Right to erasure', detail: 'Reset workspace tasks or permanently delete your account and cloud records in one tap.' },
    { code: '06', title: 'Right to restrict processing', detail: 'Lock cloud AI/analytics egress and process locally with Local LLM models only.' },
    { code: '07', title: 'Right to data portability', detail: 'Export schedules, notes, and settings anytime as JSON, ICS, or XLSX files.' },
    { code: '08', title: 'Right to object', detail: 'Opt out of auxiliary telemetry or hide sensitive tasks from AI suggestions.' },
    { code: '09', title: 'Right to complain & seek remedy', detail: 'Contact the DPO or competent supervisory authorities if data rights are infringed.' },
    { code: '10', title: 'Right to compensation', detail: 'Protected under applicable law in the event of an actionable provider breach.' },
    { code: '11', title: 'Right of self-defense', detail: 'Hold your own Personal Encryption Key (E2EE AES-256-GCM) and enforce 2FA TOTP.' },
  ],
  termsSections: [
    {
      heading: '1. Software License Scope',
      points: [
        'Pixel Planner grants you a non-exclusive, non-transferable license across Web PWA, Windows Desktop (.exe), iOS, and Android for lawful personal or internal work planning.',
        'Automatic feature updates and security patches are provided under these terms effective 09/12/2026.',
      ],
    },
    {
      heading: '2. Intellectual Property & Trademarks',
      points: [
        'UI code, Hermès AI Companion architecture, brand identity, and visual assets belong to Pixel Planner Studio under Vietnamese IP law and international treaties.',
        'Unauthorized redistribution, commercial reverse engineering, or brand impersonation is strictly prohibited.',
      ],
    },
    {
      heading: '3. Complete User Data Ownership',
      points: [
        'You retain 100% legal ownership of all tasks, notes, schedules, documents, and conversations created inside the app.',
        'Pixel Planner never claims ownership over your personal content or trains public models on it.',
      ],
    },
    {
      heading: '4. AI Scheduling & Advice Disclaimer',
      points: [
        'AI serves strictly as a scheduling co-pilot aligned with your Day/Night shift rhythm; final execution decisions remain yours.',
        'Instant Undo is always available whenever AI modifies your timeline. Local LLM accuracy (Ollama / LM Studio) depends on your hardware and model.',
      ],
    },
    {
      heading: '5. Acceptable Use & Dispute Resolution',
      points: [
        'Do not misuse Web Auditor, file readers, or AI tooling for unauthorized probing or third-party privacy violations.',
        'Disputes will first be addressed in good faith with Support & DPO within 30 days under applicable Vietnamese law.',
      ],
    },
  ],
};

const JA_LEGAL: LegalLocalizedContent = {
  channels: [
    { id: 'zalo', role: '技術・導入サポート (Zalo)', value: ZALO_PHONE_RAW, display: '0354 279 780', href: ZALO_URL },
    { id: 'dpo', role: 'データ保護責任者 (DPO・11の権利窓口)', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
    { id: 'security', role: '脆弱性報告窓口 (Security)', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
    { id: 'support', role: '一般サポート・法人ライセンス', value: 'kiet135555@gmail.com', display: 'kiet135555@gmail.com' },
  ],
  rights11: [
    { code: '01', title: '知る権利', detail: '利用目的・範囲・データ種別・保管場所（ローカルSQLite / E2EEクラウド）を明示します。' },
    { code: '02', title: '同意する権利', detail: '完全オフラインロックとE2EEクラウド同期をいつでも自由に選択できます。' },
    { code: '03', title: '閲覧・アクセス権', detail: 'タスク・AI履歴・ログインセッション・セキュリティログを常時確認できます。' },
    { code: '04', title: '同意撤回の権利', detail: 'Offline Lockや端末失効操作によりワンタップで即座に同期を停止できます。' },
    { code: '05', title: '削除権（忘れられる権利）', detail: 'ワークスペース初期化またはアカウント・クラウドデータの完全削除を1タップで実行できます。' },
    { code: '06', title: '処理制限の権利', detail: '外部AI・分析通信を遮断し、ローカルLLMのみで完結処理できます。' },
    { code: '07', title: 'データポータビリティ権', detail: '予定・メモ・設定を JSON / ICS / XLSX 形式でいつでもエクスポート可能です。' },
    { code: '08', title: '異議申立て権', detail: '補助分析の停止や機密タスクのAI参照除外を指定できます。' },
    { code: '09', title: '苦情・救済申立て権', detail: 'データ権利侵害の懸念がある場合はDPOまたは監督機関へ連絡できます。' },
    { code: '10', title: '損害賠償請求権', detail: '提供者側の過失による侵害が生じた場合、適用法令に基づき保護されます。' },
    { code: '11', title: '自己防衛の権利', detail: '個人暗号鍵（E2EE AES-256-GCM）の保持および2FA TOTPを有効化できます。' },
  ],
  termsSections: [
    {
      heading: '1. ソフトウェア利用許諾の範囲',
      points: [
        'Web PWA、Windows (.exe)、iOS、Android における個人または社内業務の正当な予定管理のため、非独占的・譲渡不可の利用権を許諾します。',
        '機能アップデートおよびセキュリティパッチは、2026年12月9日発効の本規約に基づき提供されます。',
      ],
    },
    {
      heading: '2. 知的財産権および商標',
      points: [
        'UIコード、AIコンパニオン基盤、ブランド表示およびグラフィック資産は Pixel Planner Studio に帰属します。',
        '無断転載、商用目的のリバースエンジニアリング、ブランド詐称を禁じます。',
      ],
    },
    {
      heading: '3. ユーザーデータの完全な所有権',
      points: [
        '登録されたタスク、メモ、スケジュール、添付ファイル、会話データの100%の権利はお客様に帰属します。',
        'お客様の個人データを公開AIモデルの学習に利用することはありません。',
      ],
    },
    {
      heading: '4. AI提案・自動スケジュールに関する免責',
      points: [
        'AIは日勤・夜勤リズムに沿った支援アシスタントであり、最終実行判断はお客様ご自身が行うものとします。',
        'AIによる変更はいつでも「元に戻す（Undo）」で即時復元できます。',
      ],
    },
    {
      heading: '5. 適正利用と紛争解決',
      points: [
        'Web Auditorやファイル解析機能を不正調査や第三者の権利侵害に使用してはなりません。',
        '紛争が生じた場合は、まずサポートおよびDPOとの誠実な協議（30日以内）により解決を図るものとします。',
      ],
    },
  ],
};

export function getLegalContent(lang: AppLanguage): LegalLocalizedContent {
  if (lang === 'en') return EN_LEGAL;
  if (lang === 'ja') return JA_LEGAL;
  return {
    channels: [...CONTACT_CHANNELS],
    rights11: DATA_SUBJECT_RIGHTS_11,
    termsSections: TERMS_SECTIONS,
  };
}

export function buildLegalPlainText(tab: LegalDocTab, lang: AppLanguage = 'vi'): string {
  const { channels, rights11, termsSections } = getLegalContent(lang);
  const header =
    lang === 'en'
      ? `PIXEL PLANNER — OFFICIAL LEGAL DOCUMENT\nEffective date: ${LEGAL_EFFECTIVE_DATE}\n==================================================\n\n`
      : lang === 'ja'
        ? `PIXEL PLANNER — 公式法務・プライバシー文書\n発効日: ${LEGAL_EFFECTIVE_DATE}\n==================================================\n\n`
        : `PIXEL PLANNER — TÀI LIỆU PHÁP LÝ CHÍNH THỨC\nNgày hiệu lực: ${LEGAL_EFFECTIVE_DATE}\n==================================================\n\n`;
  if (tab === 'terms') {
    const body = termsSections.map((s) => `${s.heading}\n${s.points.map((p) => `- ${p}`).join('\n')}`).join('\n\n');
    const heading =
      lang === 'en'
        ? 'TERMS OF SERVICE'
        : lang === 'ja'
          ? '利用規約 (TERMS OF SERVICE)'
          : 'ĐIỀU KHOẢN SỬ DỤNG DỊCH VỤ (LUẬT GIAO DỊCH ĐIỆN TỬ, LUẬT SHTT VN & QUỐC TẾ)';
    return `${header}${heading}\n\n${body}\n`;
  }
  if (tab === 'privacy') {
    const rights = rights11.map((r) => `${r.code}. ${r.title}: ${r.detail}`).join('\n');
    const title =
      lang === 'en'
        ? 'PRIVACY POLICY (VIETNAM DECREE 13, EU GDPR & CCPA)'
        : lang === 'ja'
          ? 'プライバシーポリシー（個人情報保護・GDPR・CCPA準拠）'
          : 'CHÍNH SÁCH BẢO MẬT (NGHỊ ĐỊNH 13/2023/NĐ-CP VN, GDPR CHÂU ÂU & CCPA/CPRA)';
    return `${header}${title}\n\n11 RIGHTS / QUYỀN CHỦ THỂ DỮ LIỆU:\n${rights}\n`;
  }
  const chText = channels.map((c) => `- ${c.role}: ${c.display}`).join('\n');
  const title =
    lang === 'en'
      ? 'CONTACT & DATA PROTECTION OFFICER (DPO)'
      : lang === 'ja'
        ? 'お問い合わせ・データ保護責任者 (DPO)'
        : 'LIÊN HỆ & CÁN BỘ BẢO VỆ DỮ LIỆU (DPO)';
  return `${header}${title}\n\n${chText}\n`;
}
