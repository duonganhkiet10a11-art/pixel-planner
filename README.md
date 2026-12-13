# Pixel Planner `v1.0.2` — J.A.R.V.I.S. Executive Co-Pilot

> **Trợ lý AI điều hành thời gian theo nhịp sinh học (Ca Ngày & Ca Đêm), Local-First, Bảo mật 3 lớp & Đồng bộ đa nền tảng.**

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-1.0.2-d96b43.svg)](RELEASE_NOTES.md)

- **Web App / Workspace trực tiếp:** [https://pixel-planner-153.web.app/?view=workspace](https://pixel-planner-153.web.app/?view=workspace)
- **Windows Installer (`v1.0.2`):** [`Pixel-Planner-Setup-1.0.2.exe`](https://github.com/duonganhkiet10a11-art/pixel-planner-releases/releases/download/v1.0.2/Pixel-Planner-Setup-1.0.2.exe)
- **Android APK (`v1.0.2`):** [`Pixel-Planner-1.0.2.apk`](https://github.com/duonganhkiet10a11-art/pixel-planner-releases/releases/download/v1.0.2/Pixel-Planner-1.0.2.apk)
- **Hướng dẫn iPhone (iOS Web Clip):** Xem [SETUP_IPHONE.md](SETUP_IPHONE.md)

---

## Điểm nhấn Kiến trúc `v1.0.2`

1. **Hermès Agent Workspace (1-Mục-1-Trang):**
   - Giao diện **Kem Ấm (Light)** & **Obsidian Dark** tinh gọn chuẩn Executive Polish, tách biệt rõ từng không gian: `Trợ lý AI`, `Lịch trình` (`Danh sách` · `Trục giờ` · `Lịch tuần`), `Deep Work`, `Dọn ổ đĩa` và `Web Auditor`.
   - Cột điều hướng `56px`, cột lịch sử phiên có thể thu gọn (`Ctrl+N` phiên mới, `Ctrl+K` bảng lệnh nhanh), và giao diện di động chuẩn `100dvh` khóa bàn phím iOS Safari.
2. **Trục Thời Gian Ca Đêm Vắt Qua Nửa Đêm (`Cross-Midnight Timeline`):**
   - Hỗ trợ đầy đủ **Ca Ngày (`06:00–23:00`)**, **Ca Đêm (`18:00–06:00`)** và ca tùy chỉnh (`startHour > endHour`).
   - Trục giờ & Lịch tuần nối liền qua mốc **`00:00 · Ngày kế tiếp`**, tích hợp cảnh báo trùng giờ, **Shift Briefing** đầu ca và **Shutdown Ritual** cuối ca.
3. **J.A.R.V.I.S. Live HUD & Chu trình Năng suất:**
   - **J.A.R.V.I.S. Live Voice HUD:** Lõi 3 vòng quỹ đạo Arc Reactor phản hồi biên độ âm thanh thực (`Web Audio API`), tự ngắt câu sau `1.3s` im lặng, hỗ trợ ngắt lời **Barge-In** tức thì.
   - **Brain Dump Inbox & Deep Work Protocol:** Đổ ghi chú tự do để AI tách thành thẻ việc xếp đúng khung trống của ca làm việc; chế độ tập trung 1 mục tiêu duy nhất.
   - **Smart Offline Engine (`localFallbackAi`):** Hoạt động 100% khi bật **Local Lock** hoặc mất mạng (hỗ trợ đa ngôn ngữ/ngành nghề, giải mã thuật ngữ theo ngữ cảnh không thiên kiến).
4. **Bộ Công Cụ Mở Rộng An Toàn:**
   - **Disk Organizer (`Dry-Run & Undo`):** Phân loại thư mục cá nhân (`Downloads`, `Documents`, `Desktop`) với `approvedFolders` + `realpathSync` chặn thoát thư mục hệ thống.
   - **AI Web Auditor:** Quét SEO/Metadata, lỗi ngầm API (`4xx`/`5xx`/CORS), Security Headers (`CSP`, `HSTS`) và Mobile UX với lá chắn chống SSRF toàn diện.
5. **Bảo Mật 3 Lớp & Thông Báo Cập Nhật:**
   - Kiểm tra **DNS MX** + chặn **Disposable Email** -> Mã kích hoạt **OTP 6 số** (hết hạn 10 phút, HTML Email Luxury) -> Khiên chống bot **Cloudflare Turnstile** & Rate Limiting (`5 lượt / 15 phút / IP`).
   - Cô lập dữ liệu theo `ownerUid`, Zero-Knowledge E2EE (`AES-256-GCM`), **2FA TOTP**, và hệ thống **What's New / Release Digest Email**.

---

## Cấu trúc Thư mục Dự án

```text
management_task_alldays/
├── client/                  # React 19 + TypeScript + Vite + Tailwind CSS + PWA Service Worker
│   ├── public/              # Icons, manifest.json, media demo v1.0.2, iOS .mobileconfig
│   ├── src/
│   │   ├── components/      # Auth (Turnstile + 6-digit OTP), Dashboard, Companion HUD, Settings, Landing
│   │   ├── contexts/        # AuthContext (Firebase + Backend OTP precheck)
│   │   ├── hooks/           # Agent execution, Firestore sync, version watcher, voice, nudges
│   │   ├── utils/           # Local Fallback AI, Brain Dump parser, Shift Briefing, Disk Organizer
│   │   └── sw.ts            # Service Worker offline shell & Web Push handler
│   └── .env.example
├── server/                  # Node.js + Express + Prisma (SQLite) + Socket.io
│   ├── prisma/schema.prisma # Task, ChatSession, EmailAuthAccount, EmailOtpCode, AccountSecurity, Push
│   ├── src/
│   │   ├── lib/             # Auth guard, Turnstile verify, rate limiter, Socket.io, Zod VN
│   │   ├── routes/          # Tasks, AI, Auth OTP, Admin Broadcast, Account 2FA, Feedback, Backup
│   │   └── services/        # AI Engine, Prompt Guard, MX Check, Mailer, Luxury Email Templates, Auditor
│   └── .env.example
├── electron/                # Windows Desktop App shell & native Disk IPC
├── android/ & ios/          # Capacitor native mobile wrappers
├── README.md
├── RELEASE_NOTES.md
├── SETUP_IPHONE.md
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE                  # MIT License
```

---

## Cài đặt & Chạy Cục bộ

```bash
# 1. Cài đặt toàn bộ dependencies
npm install
npm --prefix server install
npm --prefix client install

# 2. Tạo cấu hình môi trường từ file mẫu
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Khởi tạo SQLite Database
cd server && npx prisma db push && cd ..

# 4. Chạy dev fullstack (Server + Client)
npm run dev
```

### Build Production & Electron Desktop

```bash
npm --prefix server run build
npm --prefix client run build
npm run build:electron
npm run electron:dist:win
```
