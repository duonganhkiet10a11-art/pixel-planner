export type LegalDocTab = 'terms' | 'privacy' | 'contact';

export const LEGAL_EFFECTIVE_DATE = '09/12/2026';
export const ZALO_PHONE_RAW = '0354279780';
export const ZALO_PHONE_DISPLAY = '0354 279 780';
export const ZALO_URL = 'https://zalo.me/0354279780';

export const CONTACT_CHANNELS = [
  { id: 'zalo', role: 'Hỗ trợ Kỹ thuật & Cài đặt (Zalo)', value: ZALO_PHONE_RAW, display: '0354 279 780', href: ZALO_URL },
  { id: 'dpo', role: 'Cán bộ Bảo vệ Dữ liệu (DPO · Yêu cầu 11 quyền)', value: 'dpo@pixelplanner.app', display: 'dpo@pixelplanner.app' },
  { id: 'security', role: 'Báo cáo Lỗ hổng Bảo mật (Responsible Disclosure)', value: 'security@pixelplanner.app', display: 'security@pixelplanner.app' },
  { id: 'support', role: 'Hỗ trợ Chung & Bản quyền Doanh nghiệp', value: 'support@pixelplanner.app', display: 'support@pixelplanner.app' },
] as const;

export const DATA_SUBJECT_RIGHTS_11: { code: string; title: string; detail: string }[] = [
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

export const TERMS_SECTIONS: { heading: string; points: string[] }[] = [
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

export function buildLegalPlainText(tab: LegalDocTab): string {
  const header = `PIXEL PLANNER — TÀI LIỆU PHÁP LÝ CHÍNH THỨC\nNgày hiệu lực: ${LEGAL_EFFECTIVE_DATE}\n==================================================\n\n`;
  if (tab === 'terms') {
    const body = TERMS_SECTIONS.map((s) => `${s.heading}\n${s.points.map((p) => `- ${p}`).join('\n')}`).join('\n\n');
    return `${header}ĐIỀU KHOẢN SỬ DỤNG DỊCH VỤ (LUẬT GIAO DỊCH ĐIỆN TỬ, LUẬT SHTT VN & QUỐC TẾ)\n\n${body}\n`;
  }
  if (tab === 'privacy') {
    const rights = DATA_SUBJECT_RIGHTS_11.map((r) => `${r.code}. ${r.title}: ${r.detail}`).join('\n');
    return `${header}CHÍNH SÁCH BẢO MẬT (NGHỊ ĐỊNH 13/2023/NĐ-CP VN, GDPR CHÂU ÂU & CCPA/CPRA)\n\n1. KIẾN TRÚC LOCAL-FIRST & ZERO-KNOWLEDGE E2EE\n- Toàn bộ nội dung nhạy cảm (tiêu đề/mô tả công việc, tin nhắn AI, ghi chú, tên tệp đính kèm) được mã hóa đầu cuối ngay trên thiết bị bằng AES-256-GCM với khóa dẫn xuất PBKDF2-SHA256 (310.000 vòng lặp) trước khi đồng bộ lên Cloud.\n- Khóa bí mật cục bộ trên Desktop được bảo vệ qua Windows DPAPI / macOS Keychain (electron.safeStorage); hỗ trợ bảo mật 2 lớp 2FA TOTP kèm chống dò mã brute-force.\n\n2. CƠ CHẾ OFFLINE EGRESS FIREWALL\n- Khi bật "Offline Lock Active", tường lửa tầng mạng nội bộ chặn 100% lưu lượng outbound ra Internet (0 byte ra ngoài), chỉ cho phép loopback cục bộ (Ollama 127.0.0.1:11434 / LM Studio 127.0.0.1:1234).\n\n3. 11 QUYỀN CỦA CHỦ THỂ DỮ LIỆU\n${rights}\n\n4. CAM KẾT KHÔNG BÁN DỮ LIỆU & THÔNG BÁO SỰ CỐ 72H\n- Pixel Planner tuyệt đối KHÔNG bán, cho thuê hay chia sẻ dữ liệu cá nhân cho nhà quảng cáo hoặc bên môi giới dữ liệu (tuân thủ CCPA/CPRA & Nghị định 13/2023/NĐ-CP).\n- Trường hợp phát sinh sự cố an toàn thông tin ảnh hưởng tới dữ liệu người dùng, đội ngũ sẽ thông báo minh bạch tới cơ quan chức năng và chủ thể dữ liệu trong vòng tối đa 72 giờ theo chuẩn GDPR & Nghị định 13.\n`;
  }
  const channels = CONTACT_CHANNELS.map((c) => `- ${c.role}: ${c.display}`).join('\n');
  return `${header}LIÊN HỆ & CÁN BỘ BẢO VỆ DỮ LIỆU (DPO)\n\n${channels}\n\nThời gian phản hồi yêu cầu quyền dữ liệu cá nhân: Tối đa 72 giờ làm việc.\n`;
}
