# Pixel Planner Release Notes

## v1.0.1 — Pinned Chat Composer, Unlimited Tasks & Multi-Platform Auto-Update
- **Ghim cố định thanh nhập Chat & Tự động Focus (`CompanionChatCard` / `ChatWidgets` / `ChatInputForm`):** Loại bỏ wrapper không phải flex gây tràn chiều cao, cấu trúc Flexbox cố định (`100dvh - 108px` Desktop & bounded height trên Mobile `390x844` / `360x800`), cuộn mượt nội bộ vùng tin nhắn và tự động focus lại ô nhập liệu sau khi AI trả lời hoặc bấm `Áp dụng lịch` / `Hoàn tác (Undo)`.
- **Gỡ bỏ giới hạn cứng 4 việc/ngày & Dời giờ trực tiếp (`aiAgentEngine` / `agentTools` / `professionRegistry` / `agentFallback`):** Cho phép thêm việc thứ 5, 6+, né mặc định khung nghỉ trưa `12:00 – 13:30` và hỗ trợ dời lịch trực tiếp theo giờ chỉ định (`Dời <tên việc> sang HH:mm`).
- **Hệ thống Tự động Cập nhật Đa nền tảng (`Auto-Update System`):**
  - Sinh `client/public/version.json` tự động mỗi lần build kèm header `Cache-Control: no-cache, no-store, must-revalidate` trên Firebase Hosting.
  - **Web & PWA:** Kiểm tra phiên bản mỗi 5 phút, khi quay lại tab hoặc qua Service Worker (`autoUpdate` + `UpdateToastBanner.tsx`), tự động làm mới mượt mà khi người dùng rảnh và hiển thị nút `Cập nhật ngay (1 chạm)` khi đang thao tác.
  - **Windows Desktop:** Tích hợp `electron-updater` tải ngầm bản mới từ GitHub Releases (`autoDownload = true`, `autoInstallOnAppQuit = true`).
  - **Mobile Android & iOS:** Hook `useAppVersionCheck.ts` kiểm tra trực tiếp `version.json` và hiển thị thông báo nâng cấp ngay trên màn hình điện thoại.
- **Kiểm thử toàn diện (`PASS`):** Đạt kiểm thử trên Desktop `1440x900`, Android `360x800`, iPhone `390x844` và luồng giả lập nâng cấp `version.json` (`0` lỗi Console, `0px` tràn ngang).

---

## v1.0.0 — Warm Luxury Editorial & Zero-Trust Local-First Release
- Giao diện Warm Luxury Editorial (`#FAF8F5`, `#D96B43`, `Newsreader` + `Plus Jakarta Sans`), Portfolio Showcase + video demo 60fps 4 chương, AI Companion Studio (`An · Claude · Mây`), Trục giờ sinh học, Lịch tuần 7 ngày, Deep Work Focus Session, Mobile Workspace.
- Zero-Knowledge E2EE Cloud Sync (`AES-256-GCM` / `PBKDF2-SHA256`), Offline Egress Firewall, OS Keychain/DPAPI Vault, Hybrid SQLite FTS5 RAG, Anti-Prompt Injection và giới hạn Brute-Force 2FA (`429`).
- Đóng gói hoàn chỉnh Windows Desktop (NSIS Setup + Portable `.exe`), Android APK (`com.pixelplanner.app`) và Xcode iOS (`ios/`).
