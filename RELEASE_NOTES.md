# Pixel Planner v1.0.0 — Warm Luxury Editorial & Zero-Trust Local-First Release

Phiên bản phát hành chính thức **v1.0.0** của **Pixel Planner** trên 4 nền tảng (**Web PWA · Windows Desktop · Android · iOS**).

## Điểm nổi bật trong v1.0.0

### 1. Giao diện Warm Luxury Editorial
- Hệ thống bảng màu kem ấm (`#FAF8F5`), thẻ nổi trắng sứ (`#FFFFFF`), viền mảnh (`#E8E2D9`) và điểm nhấn cam đất (`#D96B43`) kết hợp bộ đôi font **Newsreader** + **Plus Jakarta Sans**.
- Portfolio Showcase tương tác với lưới Bento 6 thẻ, video demo Full HD 60fps (`pixel-planner-demo.mp4`) kèm 4 nút chuyển chương chính xác.
- Workspace tích hợp **AI Companion Studio** (`An`, `Claude`, `Mây`), **Trục giờ sinh học** (`06:00 – 22:00`, nổi bật Khung giờ vàng & Nghỉ trưa `12:00 – 13:30`), **Lịch tuần 7 ngày toàn màn hình**, **Deep Work Focus Session** và **Mobile Workspace** tối ưu cho iPhone (`390x844`).

### 2. Kiến trúc Zero-Trust & Air-Gapped Local-First AI
- **Zero-Knowledge E2EE Cloud Sync:** Dẫn xuất khóa `PBKDF2-SHA256` (`310.000` vòng lặp) + mã hóa `AES-256-GCM` (`enc:v1:`) ngay trên thiết bị trước khi đồng bộ Firestore.
- **Offline Egress Firewall (`Offline Lock Active`):** Chặn toàn bộ kết nối outbound ra Internet tại tầng Node.js (`fetch`/`http`/`https`) và tầng nhân Chromium (`electron.session.webRequest.onBeforeRequest`), chỉ mở loopback nội bộ (`127.0.0.1` / Ollama `:11434` / LM Studio `:1234`).
- **OS Keychain / DPAPI Vault:** Bảo vệ khóa bí mật qua `electron.safeStorage` (Windows DPAPI / macOS Keychain).
- **Hybrid SQLite FTS5 RAG & Anti-Prompt Injection:** Cách ly dữ liệu tệp `.docx`/`.xlsx`/`.md` bằng `<untrusted_user_document>`, khóa đường dẫn `AllowedWorkspacePath` chống path traversal và giới hạn dò mã 2FA TOTP (`429 Too Many Requests`).

### 3. Đóng gói Đa nền tảng
- **Web & PWA:** Hoạt động ngoại tuyến qua Service Worker (`sw.js`) kèm cache ngoại tuyến App Shell và hàng đợi tạo/sửa công việc khi mất mạng. Live tại `https://pixel-planner-153.web.app`.
- **Windows Desktop (`release/windows/`):**
  - `Pixel-Planner-Setup-1.0.0.exe` (NSIS Installer có chọn thư mục, shortcut Desktop/Start Menu).
  - `Pixel-Planner-Portable-1.0.0.exe` (chạy trực tiếp không cần cài đặt).
  - Tích hợp **System Tray** (`Mở Workspace`, `Bắt đầu Deep Work Focus`, `Điểm tin sáng hôm nay`), phím tắt toàn cục `Ctrl+Shift+Space` và server SQLite cục bộ.
- **Android (`release/android/pixel-planner-v1.0.0.apk`):** Tích hợp Capacitor 8 (`com.pixelplanner.app`), adaptive icon nền `#FAF8F5`, `StatusBar` & `LocalNotifications` cho phiên tập trung.
- **iOS (`ios/`):** Dự án Xcode Capacitor 8 cấu hình Safe Area cho Dynamic Island / tai thỏ và `AppIcon.appiconset` đầy đủ kích thước.
