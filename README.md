# Pixel Planner `v1.0.2` — J.A.R.V.I.S. Executive Co-Pilot

> **Multilingual (`Tiếng Việt` · `English` · `日本語`) Local-First AI Executive Scheduler for Day & Cross-Midnight Night Shifts, featuring J.A.R.V.I.S. Live Voice HUD, 3-Layer Security, and Zero-Reinstall Windows Desktop OTA.**

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-1.0.2-d96b43.svg)](RELEASE_NOTES.md)
[![Languages](https://img.shields.io/badge/i18n-VI%20%7C%20EN%20%7C%20JA-1f1b18.svg)](client/src/i18n/I18nContext.tsx)
[![Keep-Alive](https://img.shields.io/badge/Render-Keep%20Alive%2024%2F7-10b981.svg)](.github/workflows/keep-alive.yml)

- **Live Web App (Firebase Hosting PWA):** [https://pixel-planner-153.web.app/?view=workspace](https://pixel-planner-153.web.app/?view=workspace)
- **Technical Architecture & Deployment Guide (`.docx`):** [Pixel-Planner-v1.0.2-Architecture-And-Guide.docx](docs/Pixel-Planner-v1.0.2-Architecture-And-Guide.docx)
- **Windows Desktop Installer (`v1.0.2` Custom Titlebar + OTA):** [`Pixel-Planner-Setup-1.0.2.exe`](https://github.com/duonganhkiet10a11-art/pixel-planner-releases/releases/download/v1.0.2/Pixel-Planner-Setup-1.0.2.exe)
- **Android APK (`v1.0.2`):** [`Pixel-Planner-1.0.2.apk`](https://github.com/duonganhkiet10a11-art/pixel-planner-releases/releases/download/v1.0.2/Pixel-Planner-1.0.2.apk)
- **iPhone Installation (Safari Web Clip & PWA):** [SETUP_IPHONE.md](SETUP_IPHONE.md)

---

## Motion Demo Showcase (`v1.0.2`)

https://github.com/duonganhkiet10a11-art/pixel-planner/raw/main/docs/media/demo-v1.0.2.mp4

---

## Interface Gallery (`v1.0.2`)

| Portfolio & Interactive Motion Stage | Night Shift (`00:00 · Next Day`) Obsidian Dark |
| :---: | :---: |
| ![Hero Portfolio](docs/media/hero-portfolio.png) | ![Night Shift Obsidian Dark](docs/media/workspace-night-shift.png) |
| **J.A.R.V.I.S. Live Voice HUD (`1.25x`)** | **iPhone `390×844` Schedule & Swipe Actions** |
| ![Jarvis Voice HUD](docs/media/jarvis-voice-hud.png) | ![Mobile iPhone View](docs/media/mobile-iphone-view.png) |

---

## System Architecture (`Mermaid Diagrams`)

### 1. End-to-End Platform & OTA Architecture

```mermaid
graph TD
  Client["Client SPA (React 19 + Vite + Tailwind + Framer Motion)"] --> I18n["Strict Typed i18n (VI / EN / JA)"]
  Client --> Voice["Web Audio + SpeechSynthesis 1.25x (vi-VN / en-US / ja-JP)"]
  Client --> Optimistic["0ms Optimistic Mutations + Error Telemetry"]
  Desktop["Windows Electron (.exe) Frameless Titlebar + OTA"] --> VersionCheck["/version.json & Restart to Update"]
  Desktop --> Client

  Client -->|HTTPS + Bearer Firebase JWT| API["Render Node/Express API + Socket.io"]
  API --> DB["Prisma SQLite (Multi-Tenant ownerUid Isolation)"]
  API --> Mail["DPO / Bug Tickets + Multilingual HTML OTP -> kiet135555@gmail.com"]
  API --> AI["Hermès AI Co-Pilot + localFallbackAi Offline Engine"]
  GHA["GitHub Actions Keep-Alive (14m Cron)"] -->|GET /api/health| API
```

### 2. Three-Layer Auth & Google OAuth OTP Exemption

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Auth Modal (VI/EN/JA)
  participant FB as Firebase Auth
  participant API as Security API

  alt Google OAuth Sign-In (google.com)
    U->>FE: Click Continue with Google
    FE->>FB: signInWithPopup(GoogleAuthProvider)
    FB-->>FE: Verified Google ID Token
    FE->>API: Enter Workspace Immediately (isVerified = true, 0 OTP Prompts)
  else Email & Password Registration
    U->>FE: Submit Email + Password + Turnstile
    FE->>API: POST /api/auth/otp/request
    API->>API: Cloudflare Turnstile + DNS MX + Disposable Domain Guard
    API-->>U: Send 6-Digit Luxury HTML OTP Email (VI / EN / JA)
    U->>FE: Enter 6-Digit OTP
    FE->>API: POST /api/auth/otp/verify
    API-->>FE: Account Verified -> Access Workspace
  end
```

### 3. Cross-Midnight Night Shift Scheduling (`18:00 -> 00:00 -> 06:00`)

```mermaid
flowchart LR
  Input["Shift Config (workStartHour > workEndHour)"] --> Detect["Detect Cross-Midnight Night Shift"]
  Detect --> Normalize["Normalize Time: minutes < workEndHour ? +1440m : minutes"]
  Normalize --> Sort["Chronological Sort + Inject 00:00 · Next Day Divider"]
  Sort --> Brief["Shift Briefing: Top Priority + Largest Free Gap"]
  Brief --> Sync["PC Timeline / Week & Mobile 60fps Swipe Cards"]
```

---

## Core Capabilities (`v1.0.2`)

1. **Full Type-Safe Multilingual System (`vi` · `en` · `ja`):**
   - Root schema `client/src/i18n/locales/vi.ts` mirrored with strict TypeScript checking to `en.ts` and `ja.ts`.
   - Synchronized `LanguageSwitcher` (`🇻🇳 VI` | `🇺🇸 EN` | `🇯🇵 JA`) in the Landing navbar, Auth modal, Workspace header (PC/Mobile), and Settings.
   - Standardized backend error `code` mapping (`ERR_SSRF_BLOCKED`, `ERR_INVALID_EMAIL_MX`, `ERR_TURNSTILE_FAILED`, `ERR_OTP_INVALID`, `ERR_DISK_ABORTED`, etc.) plus native AI prompts & HTML emails.
2. **Reliable Mobile Connectivity & J.A.R.V.I.S. 1.25x Voice:**
   - 3-state connection pill (`Local Lock` / `Connecting` with 25s Render cold-start retry / `Offline`) plus 1-tap **Reconnect now**.
   - Synchronous iOS Safari & Chrome `AudioContext` + `speechSynthesis` unlock on first tap, `rate = 1.25` default (`1.1x | 1.25x | 1.4x`), concise `voiceMode` replies, Markdown speech sanitization, and Replay button.
3. **Focus Workflow, 60fps Mobile Swipe & Cross-Midnight Timeline:**
   - Standalone Focus nav button removed so Focus sessions launch directly from task context; right-swipe opens Focus and left-swipe deletes on Mobile without bottom chat overlap.
   - Normalized `00:00` Night Shift ordering puts `00:00 Mid-Shift Rest` right under `00:00 · Next Day` and before `01:30` tasks.
4. **Unified Brand Palette Modals & 1-Tap DPO Support:**
   - Warm Cream (`#FAF8F5`) / Obsidian Dark (`#171412`) + Terracotta (`#D96B38`) applied uniformly across Legal/DPO & What's New dialogs.
   - Bug/DPO ticket form attaches automatic page context badge, device info, and up to 3 compressed PNG/WebP screenshots -> `POST /api/support/ticket` -> `kiet135555@gmail.com` + 1-tap `mailto:` shortcut.
5. **Windows Desktop `.exe` Custom Titlebar & Restart to Update OTA:**
   - Frameless Windows 11 titlebar (`titleBarStyle: 'hidden'` + theme-synced `titleBarOverlay`, zero `File | Edit | View` bar).
   - `↻ Restart to Update` badge clears stale Service Worker/Electron caches in-place and auto-opens the multilingual `What's New` changelog.

---

## Local Development & Verification

```bash
# 1. Install workspace dependencies
npm install
npm --prefix server install
npm --prefix client install

# 2. Configure environment files
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Initialize SQLite schema
npx --prefix server prisma generate
npx --prefix server prisma db push

# 4. Run dev servers or execute build + E2E verification
npm --prefix server run test:e2e
npm --prefix client run build
npm --prefix server run build
```

For full architecture specifications, security checklists, and platform installation walkthroughs, open [docs/Pixel-Planner-v1.0.2-Architecture-And-Guide.docx](docs/Pixel-Planner-v1.0.2-Architecture-And-Guide.docx).
