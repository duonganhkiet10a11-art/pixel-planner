# Pixel Planner — Warm Luxury Time Studio & Zero-Trust Local AI

Ứng dụng quản lý thời gian cá nhân đa nền tảng (**Web PWA · Windows Desktop · Android · iOS**) theo phong cách **Warm Luxury Editorial** (`#FAF8F5` · `#D96B43` · **Newsreader** + **Plus Jakarta Sans**), kết hợp kiến trúc **Zero-Trust / Offline-First**.

---

## Tính năng cốt lõi

- **Portfolio & Workspace Warm Luxury:** Giới thiệu bento 6 thẻ, video demo 60fps 4 chương, AI Companion Studio (**An · Claude · Mây**), Trục giờ sinh học (`06:00 – 22:00`), Lịch tuần 7 ngày toàn màn hình và **Deep Work Focus Session** kèm âm thanh tiếng mưa nhẹ.
- **Zero-Trust & Offline-First Security:**
  - **Zero-Knowledge E2EE Sync:** Mã hóa `AES-256-GCM` (`PBKDF2-SHA256` 310.000 vòng lặp) tại máy khách trước khi đồng bộ Firestore.
  - **Offline Egress Firewall (`Offline Lock Active`):** Chặn 100% kết nối outbound ra Internet tại Node.js và Chromium, chỉ giữ loopback cục bộ (`Ollama :11434` / `LM Studio :1234`).
  - **OS Keychain Vault & 2FA TOTP:** Bảo vệ khóa bằng `electron.safeStorage` (Windows DPAPI / macOS Keychain), giới hạn brute-force 2FA (`429`), và chống Prompt Injection (`<untrusted_user_document>`).
- **PWA Ngoại Tuyến & Đa Nền Tảng:** Service Worker (`sw.js`) cache App Shell & hàng đợi tác vụ ngoại tuyến; đóng gói Windows `.exe` (NSIS + Portable), Android APK (`com.pixelplanner.app`) và Xcode iOS (`ios/`).

---

## Hướng dẫn chạy & đóng gói các nền tảng

### 1. Chạy Web & Development Local

```bash
npm run install:all
cd server && npx prisma db push && cd ..
npm run dev
```

- **Frontend (Vite):** `http://localhost:5173` · **Backend (Express + Socket.io):** `http://localhost:3001`
- **Production Web Build & Deploy Firebase:**
  ```bash
  cross-env VITE_API_URL=https://pixel-planner-m6uw.onrender.com npm --prefix client run build
  firebase deploy --only hosting
  ```

### 2. Đóng gói & Cài đặt Windows Desktop (`.exe`)

```bash
npm run build:windows
```

- File xuất ra tại `release/windows/`:
  - **`Pixel-Planner-Setup-1.0.0.exe`** (Bộ cài NSIS cho Windows 64-bit).
  - **`Pixel-Planner-Portable-1.0.0.exe`** (Bản chạy ngay không cần cài đặt).
- Hỗ trợ **System Tray** (chuột phải khay hệ thống để *Mở Workspace*, *Bắt đầu Deep Work Focus*, *Điểm tin sáng hôm nay*) và phím tắt toàn cục **`Ctrl + Shift + Space`**.

### 3. Build Android APK & Xcode iOS (Capacitor)

```bash
# Sinh bộ icon đa nền tảng (Windows .ico, PWA PNG, Android mipmap, iOS AppIcon)
npm run icons

# Đồng bộ Android & Build APK (yêu cầu JDK 17/21 & Android SDK)
npm run build:android
cd android && ./gradlew assembleDebug
# APK xuất ra: android/app/build/outputs/apk/debug/app-debug.apk

# Đồng bộ iOS & Mở Xcode trên macOS
npm run build:ios
npx cap open ios
```

### 4. Kích hoạt chế độ **Offline Lock** & **E2EE**

1. Mở **Cài đặt** → Tab **Trợ lý AI & Local** → Bật công tắc **`Local-Only Lock (Offline Lock)`**. Huy hiệu **`Offline Lock Active`** sẽ xuất hiện trên Header (bấm vào để xem bộ đếm `0 byte` ra Internet).
2. Vào **Cài đặt** → Tab **Bảo mật & Tài khoản** để đặt **Khóa Mã Hóa Cá Nhân (E2EE PIN)** và bật **Bảo mật 2 lớp (2FA TOTP)**.

---

## Tài liệu liên quan

- [RELEASE_NOTES.md](./RELEASE_NOTES.md) — Ghi chú phát hành chính thức `v1.0.0`
- [SETUP_IPHONE.md](./SETUP_IPHONE.md) — Hướng dẫn cài PWA trên iPhone & nhận Push Notification
