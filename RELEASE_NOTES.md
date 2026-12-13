# Release Notes — Pixel Planner `v1.0.2`

**Ngày phát hành:** 13/12/2026  
**Nền tảng hỗ trợ:** Web PWA · Windows Desktop (`Pixel-Planner-Setup-1.0.2.exe`) · iPhone iOS Web Clip · Android APK/PWA

---

## Có gì mới trong `v1.0.2`

### 1. Hermès Agent Workspace & Executive Polish
- Tái cấu trúc điều hướng **1-Mục-1-Trang** (`Trợ lý AI`, `Lịch trình`, `Deep Work`, `Dọn ổ đĩa`, `Web Auditor`, `Cài đặt`) loại bỏ hoàn toàn trùng lặp Header & Sidebar.
- Thiết kế **Sân khấu Chat trung tâm** trên Desktop với vầng hào quang hổ phách, 1 nút pill chọn Model gọn (`FreeLLMAPI` · `Gemini` · `Ollama Local`) và hệ thống chuyển cảnh GPU 60fps trên cả **Kem Ấm** & **Obsidian Dark**.
- Tinh gọn giao diện Mobile (`360x800`, `390x844`): Header kính mờ 1 tầng, Bottom Sheet qua Portal (`z-[999]`), khóa bàn phím `100dvh` (`interactive-widget=resizes-content`), thanh chuyển 3 chế độ `Danh sách | Trục giờ | Lịch tuần` vừa khít 1 hàng ngang.

### 2. Nhịp Ca Ngày / Ca Đêm & J.A.R.V.I.S. Co-Pilot
- **Cross-Midnight Timeline:** Hỗ trợ Ca Ngày (`06:00–23:00`), Ca Đêm (`18:00–06:00`) và giờ tùy chỉnh vắt qua mốc `00:00 · Ngày kế tiếp`.
- **J.A.R.V.I.S. Live HUD (`VoiceLiveOverlay`):** 3 vòng quỹ đạo Arc Reactor, `Web Audio API` Visualizer thực tế, tự ngắt `1.3s` và **Barge-In** ngắt lời tức thì.
- **Brain Dump Inbox, Shift Briefing & Deep Work:** Tự tách ghi chú lộn xộn thành đầu việc, xếp lịch tránh trùng giờ và hỗ trợ chế độ tập trung 1 mục tiêu.
- **Smart Offline Engine (`localFallbackAi`):** Chạy 100% cục bộ khi bật Local Lock với tách nhiều mốc giờ trong 1 câu, hiểu lệnh dời lịch và giải mã thuật ngữ theo vai trò không thiên kiến.
- **Disk Organizer & AI Web Auditor:** Phân loại thư mục an toàn (`Dry-Run` + `Undo`) và quét SEO / CORS / Security Headers trên URL công khai.

### 3. Bảo mật 3 Lớp & Thông báo Cập nhật
- **Xác thực Email thật:** Kiểm tra bản ghi DNS MX, chặn danh sách domain email rác (disposable email), kích hoạt tài khoản qua **OTP 6 số Luxury** (hết hạn 10 phút) và **Quên mật khẩu qua OTP Email**.
- **Cloudflare Turnstile & Rate Limiting:** Khiên chống bot bảo vệ Đăng ký, Đăng nhập, Quên mật khẩu và Liên hệ (giới hạn `5 lượt / 15 phút / IP`).
- **Siết chặt đa tầng P0/P1:** Cô lập SQLite theo `ownerUid`, chặn SSRF/rò rỉ API key qua `localAiUrl` và `Web Auditor`, chặn Path Traversal / Symlink ở Electron Disk Organizer, bảo vệ dữ liệu tuyệt đối khi bật `Local Lock`.
- **What's New & Release Digest Email:** Bảng tổng hợp tính năng mới ngay trong ứng dụng kèm endpoint `POST /api/admin/broadcast-update` và tùy chọn bật/tắt nhận email cập nhật trong Cài đặt.
