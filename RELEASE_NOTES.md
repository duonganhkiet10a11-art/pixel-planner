# Pixel Planner Release Notes

## v1.0.2 — VN/International Legal Compliance Modals, Multi-Platform Packaging & Full-Stack Deploy
- **Modal Pháp lý Chuẩn Việt Nam & Quốc Tế (`LegalInfoModal` / `legalDocuments.ts` / `LandingDownloadFooter` / `AppFooter` / `SettingsShell`):**
  - Chuyển đổi 3 liên kết chân trang (**`Điều khoản`**, **`Chính sách bảo mật`**, **`Liên hệ`**) trên Portfolio (`/?showcase=1`), AppFooter và Settings thành modal tương tác Warm Luxury Editorial có ngày hiệu lực **`09/12/2026`**, nút **Sao chép** và **Tải `.txt`** toàn văn.
  - **Điều khoản Sử dụng:** Phạm vi cấp phép, bản quyền mã nguồn/nhãn hiệu (Luật Giao dịch điện tử 2023 & Luật SHTT VN/Quốc tế), quyền sở hữu dữ liệu tuyệt đối của người dùng, miễn trừ gợi ý AI (Undo tức thì) và giải quyết tranh chấp.
  - **Chính sách Bảo mật:** Tuân thủ **Nghị định 13/2023/NĐ-CP VN, GDPR & CCPA/CPRA**, minh bạch **Local-First E2EE (`AES-256-GCM` + `PBKDF2-SHA256 310.000 vòng`)**, cơ chế **Offline Egress Firewall (`0 byte`)**, đầy đủ **11 quyền của chủ thể dữ liệu**, cam kết không bán dữ liệu và thông báo sự cố trong 72h.
  - **Liên hệ & DPO:** Zalo hỗ trợ kỹ thuật (`0354 279 780`), email DPO (`dpo@pixelplanner.app`), Security (`security@pixelplanner.app`), Support (`support@pixelplanner.app`) kèm nút chép nhanh và biểu mẫu gửi yêu cầu.
- **Đóng gói Đa nền tảng (`v1.0.2`):** Sinh đồng bộ `icon.ico`, `tray-icon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, Capacitor Android/iOS icons; đóng gói Windows NSIS Setup + Portable `.exe` (`release/windows/`); đồng bộ Capacitor Android & iOS và xuất Android APK `release/android/pixel-planner-v1.0.2.apk`.
- **Full-Stack Deploy & Health Check:** Bổ sung `/health` + `/api/health` trên Express backend kèm kiểm soát CORS cho `https://pixel-planner-153.web.app`.

---

## v1.0.1 — Unified Dynamic Theme Sync, Pinned Chat, Unlimited Tasks, Auto-Update & SEO Launch Kit
- **Đồng bộ Màu Sắc Toàn Cục Tức Thì (`themes.ts` / `useThemeSync.ts` / `index.css`):** Chuẩn hóa 100% biến màu CSS (`--accent-primary`, `--accent-hover`, `--accent-soft`, `--accent-border`, `--bg-canvas`, `--bg-surface`, `--text-primary`), loại bỏ mã màu cứng trên Header, AI Companion Studio, bong bóng chat, thẻ Action Receipt/Praise, Trục giờ, Lịch tuần, Deep Work Focus vòng đếm ngược, Cài đặt 2FA, UpdateToastBanner và Mobile UI — đổi bảng màu qua `localStorage` (`pp_theme_v1`) + sự kiện `pp:theme-change` / `storage` tức thì không cần tải lại trang.
- **Ghim cố định thanh nhập Chat & Tự động Focus (`CompanionChatCard` / `ChatWidgets` / `ChatInputForm`):** Cấu trúc Flexbox cố định (`100dvh - 108px` Desktop & bounded height trên Mobile `390x844` / `360x800`), cuộn mượt nội bộ vùng tin nhắn và tự động focus lại ô nhập liệu sau khi AI trả lời hoặc bấm `Áp dụng lịch` / `Hoàn tác (Undo)`.
- **Gỡ bỏ giới hạn cứng 4 việc/ngày & Dời giờ trực tiếp (`aiAgentEngine` / `agentTools` / `professionRegistry` / `agentFallback`):** Cho phép thêm việc thứ 5, 6+, né mặc định khung nghỉ trưa `12:00 – 13:30` và hỗ trợ dời lịch trực tiếp theo giờ chỉ định (`Dời <tên việc> sang HH:mm`).
- **Hệ thống Tự động Cập nhật Đa nền tảng (`Auto-Update System`):**
  - Sinh `client/public/version.json` tự động mỗi lần build kèm header `Cache-Control: no-cache, no-store, must-revalidate` trên Firebase Hosting.
  - **Web & PWA:** Kiểm tra phiên bản mỗi 5 phút, khi quay lại tab hoặc qua Service Worker (`autoUpdate` + `UpdateToastBanner.tsx`), tự động làm mới mượt mà khi người dùng rảnh và hiển thị nút `Cập nhật ngay (1 chạm)` khi đang thao tác.
  - **Windows Desktop:** Tích hợp `electron-updater` tải ngầm bản mới từ GitHub Releases (`autoDownload = true`, `autoInstallOnAppQuit = true`).
  - **Mobile Android & iOS:** Hook `useAppVersionCheck.ts` kiểm tra trực tiếp `version.json` và hiển thị thông báo nâng cấp ngay trên màn hình điện thoại.
- **Hạ tầng SEO, OpenGraph & Launch Marketing Kit:** Bổ sung `<meta name="description">`, OpenGraph (`og:image` `pixel-planner-poster.png`), Twitter Card, JSON-LD `SoftwareApplication` trong `client/index.html`, kèm `robots.txt`, `sitemap.xml` và bộ nội dung ra mắt `LAUNCH_MARKETING_KIT.md`.
- **Kiểm thử toàn diện (`PASS`):** Xác thực trên Firebase Hosting (`https://pixel-planner-153.web.app`) qua Desktop `1440x900`, Android `360x800`, iPhone `390x844`: đồng bộ tức thì `PASTEL_MATCHA`/`PASTEL_SAKURA`/`PASTEL_CREAM`, chat 5+ tin liên tiếp ô nhập vẫn ghim đáy thẻ, video demo 4 chương, `robots.txt`/`sitemap.xml`/`version.json` HTTP `200`, `0` lỗi Console sau reload `1.0.1` và `0px` tràn ngang.

---

## v1.0.0 — Warm Luxury Editorial & Zero-Trust Local-First Release
- Giao diện Warm Luxury Editorial (`#FAF8F5`, `#D96B43`, `Newsreader` + `Plus Jakarta Sans`), Portfolio Showcase + video demo 60fps 4 chương, AI Companion Studio (`An · Claude · Mây`), Trục giờ sinh học, Lịch tuần 7 ngày, Deep Work Focus Session, Mobile Workspace.
- Zero-Knowledge E2EE Cloud Sync (`AES-256-GCM` / `PBKDF2-SHA256`), Offline Egress Firewall, OS Keychain/DPAPI Vault, Hybrid SQLite FTS5 RAG, Anti-Prompt Injection và giới hạn Brute-Force 2FA (`429`).
- Đóng gói hoàn chỉnh Windows Desktop (NSIS Setup + Portable `.exe`), Android APK (`com.pixelplanner.app`) và Xcode iOS (`ios/`).
