# Pixel Planner — Luxury Personal Time Studio

Ứng dụng Fullstack quản lý thời gian cá nhân thiết kế theo phong cách **Modern Luxury Minimalist / Bento Grid** (hỗ trợ hoàn hảo cả Desktop lẫn iPhone PWA), đồng bộ thời gian thực qua Socket.io và tích hợp bạn đồng hành AI đa phong cách (`gemini-2.5-flash` + fallback offline).

---

## Tính năng nổi bật

- **Bento Grid Sang Trọng & 5 Bảng Màu Pastel**: `Kem Sứ`, `Matcha`, `Hoa Anh Đào`, `Xanh Trời`, `Oải Hương` (kèm hiệu ứng kính mờ, Lenis smooth scroll, GSAP animations, tự động đổi `meta[name="theme-color"]` trên iPhone).
- **Bạn Đồng Hành AI 2.5D Vector (`IT_CODER` & `GYMER_BRO`)**:
  - 4 trạng thái GSAP Timeline (`IDLE`, `USER_TYPING`, `AI_THINKING`, `CELEBRATING`).
  - Tự động khen ngợi cá nhân hóa khi hoàn thành task, gợi ý ưu tiên theo danh sách việc hôm nay, fallback tự động sang bảng `MotivationQuote` khi ngoại tuyến.
- **Quản Lý Công Việc & Lịch Tháng**:
  - Thêm nhanh mở rộng, kéo thả sắp xếp (`@dnd-kit`), lặp lại `DAILY`/`WEEKLY`/`MONTHLY`, lọc trạng thái mượt mà.
  - Màn hình Lịch tháng 7 cột (`T2 -> CN`), nổi bật Ngày quan trọng (`isImportantDay`) kèm bộ đếm ngược sự kiện.
- **Đồng Bộ Realtime & Âm Thanh Tối Giản**:
  - Socket.io đồng bộ tức thì Tasks, Settings, AI Messages và số thiết bị online (tự resync khi mở sáng màn hình iPhone qua `visibilitychange`).
  - Chỉ dùng SFX nhẹ (`/sounds/key-tap.mp3`, `task-done.mp3`, `all-clear.mp3`, `gym-flex.mp3`), không nhạc nền, tối ưu AudioContext cho iOS Safari.
- **Thông Báo Đẩy Thông Minh (iOS PWA & PC) & Tự Động Backup**:
  - Tự động sinh cặp khóa VAPID vào `server/.env`.
  - 3 luồng `node-cron` chạy theo múi giờ **`Asia/Ho_Chi_Minh`**: nhắc đúng giờ mỗi 30 giây, chào buổi sáng (`morningBriefTime`), tổng kết buổi tối (`eveningReviewTime`).
  - Tự động sao lưu `server/prisma/dev.db` lúc `00:00` mỗi ngày sang `server/backups/backup-YYYY-MM-DD.db` (giữ lại 14 bản gần nhất) + xuất/nhập `.json` thủ công.

---

## Cấu trúc Monorepo

```text
pixel-planner/
├── client/                  # React 19 + Vite + TypeScript + Tailwind CSS v4 + PWA
│   ├── public/icons/        # Icon PNG pastel nền đặc cho iPhone & PWA
│   ├── public/sounds/       # 4 hiệu ứng âm thanh SFX tối giản
│   └── src/
│       ├── components/      # UI kit (21st.dev / React Bits), Companion 2.5D, Settings cards
│       ├── hooks/           # useRealtimeSync (Socket.io + visibilitychange)
│       ├── pages/           # Dashboard.tsx, CalendarView.tsx, Settings.tsx
│       └── sw.ts            # Custom Service Worker (Web Push + notificationclick)
├── server/                  # Node.js + Express + TypeScript + Prisma (SQLite) + Socket.io
│   ├── prisma/              # schema.prisma, migrations, seed.ts
│   ├── scripts/             # e2e-flow.ts (kiểm thử luồng end-to-end)
│   └── src/
│       ├── cron/            # reminderCron.ts (3 luồng), backupCron.ts (00:00)
│       ├── lib/             # prisma.ts, socket.ts, vapid.ts, envFile.ts
│       ├── routes/          # taskRoutes, aiRoutes, settingRoutes, pushRoutes, backupRoutes
│       └── services/        # aiCompanionService.ts (Gemini 2.5 Flash + DB fallback)
├── Dockerfile               # Multi-stage build (client -> server -> node:20-alpine + openssl)
├── docker-compose.yml       # Chạy ngầm 24/7 với restart: always & volume bền vững
└── SETUP_IPHONE.md          # Hướng dẫn kết nối Tailscale HTTPS & cài PWA trên iPhone
```

---

## Hướng dẫn vận hành

### 1. Chạy phát triển (Local Development)

```bash
npm run install:all
cd server
npx prisma migrate dev --name init
cd ..
npm run dev
```

- Frontend (Vite): `http://localhost:5173` (proxy `/api` và `/socket.io` sang cổng `3001`).
- Backend (Express + Socket.io): `http://localhost:3001`.

### 2. Triển khai Production 24/7

**Cách A — Docker Compose (Khuyến nghị):**

```bash
# Đảm bảo server/.env đã được tạo (copy từ server/.env.example nếu chưa có)
docker compose up -d --build
```

Dữ liệu được mount bền vững qua volume:
- `./server/prisma/dev.db:/app/server/prisma/dev.db`
- `./server/backups:/app/server/backups`
- `./server/.env:/app/server/.env`

**Cách B — Chạy trực tiếp bằng Node.js:**

```bash
npm run build
cd server
NODE_ENV=production node dist/index.js
```

Toàn bộ giao diện tĩnh `client/dist` và Backend API chạy chung trên duy nhất cổng `3001`.

### 3. Kết nối iPhone & Bật Thông báo Đẩy (HTTPS)

Xem hướng dẫn chi tiết từng bước cài Tailscale và chạy `tailscale serve --bg 3001` trong [SETUP_IPHONE.md](./SETUP_IPHONE.md).

### 4. Kiểm thử End-to-End

Chạy script kiểm thử toàn bộ luồng (tạo task -> đổi màu Pastel -> chuyển vibe AI -> tick hoàn thành nhận lời khen -> chat AI -> bắn thử push notification):

```bash
npm run test:e2e
```
