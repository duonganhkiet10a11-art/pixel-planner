# Pixel Planner — Bộ Nội Dung Ra Mắt Sản Phẩm (Launch Marketing Kit)

- **Trang chủ & Demo trực tiếp:** `https://pixel-planner-153.web.app/`
- **Video Demo Full HD (60fps):** `client/public/media/pixel-planner-demo.mp4`
- **Ảnh bìa chia sẻ / OpenGraph:** `client/public/media/pixel-planner-poster.png`
- **Hỗ trợ người dùng Zalo:** `0354 279 780` (`https://zalo.me/0354279780`)

---

## 1. Bài Đăng Facebook / Group Công Nghệ & Năng Suất

**Tiêu đề gợi ý:** Mình vừa ra mắt **Pixel Planner** — trợ lý AI sắp xếp lịch trình theo nhịp sinh học, chạy được cả khi ngắt mạng và bảo mật E2EE đầu cuối ✨

Chào mọi người,

Sau một thời gian hoàn thiện từ trải nghiệm thực tế, mình chính thức mở bản Web/PWA và bộ cài Desktop/Mobile của **Pixel Planner** tại `https://pixel-planner-153.web.app/`.

Điểm khác biệt của Pixel Planner so với to-do app thông thường:
- **AI Companion Studio (An · Claude · Mây):** Không chỉ trả lời text — AI tự phân tích file `.docx` / `.xlsx` bạn thả vào, tự né giờ nghỉ trưa (`12:00–13:30`) và đặt việc nặng vào **Khung giờ vàng sinh học**, kèm nút **Hoàn tác (Undo)** 1 chạm.
- **Zero-Trust & Local-First (`Offline Lock Active`):** Dữ liệu Task/Chat được mã hóa **AES-256-GCM** ngay trên thiết bị trước khi đồng bộ, có tường lửa chặn egress ra ngoài khi bật Offline Lock, kết hợp **SQLite FTS5 RAG** tìm tài liệu nội bộ không cần gửi lên Cloud.
- **Deep Work Focus & Đồng bộ Màu Toàn Cục:** Tích hợp đồng hồ Focus kèm âm thanh tiếng mưa nhẹ và 5 bảng màu Warm Luxury đổi mượt tức thì trên toàn bộ giao diện Desktop, Android và iPhone.

👉 Dùng thử ngay trên trình duyệt (không cần đăng ký trước): https://pixel-planner-153.web.app/  
👉 Hoặc xem trước quy trình thực tế trong Video Demo 4 chương trên trang chủ. Rất mong nhận được góp ý từ anh chị em!

---

## 2. Chuỗi Post Threads / X (Twitter Thread)

**Post 1 (Hook):**
Hầu hết app quản lý công việc bắt bạn tự chia từng ô giờ — còn lúc mệt mỏi nhất thì bạn lại ngại mở lịch.
Mình làm **Pixel Planner** để AI sắp xếp thời gian theo đúng **nhịp sinh học & giờ vàng** của riêng bạn, giữ 100% dữ liệu nằm trên thiết bị. 🧵👇

**Post 2 (AI + File Parser):**
Thả 1 file `.xlsx` hoặc `.docx` kế hoạch tuần vào khung chat **AI Companion Studio** (chọn tính cách An / Claude / Mây):
AI tự lọc việc quan trọng lên Khung giờ vàng `09:00–12:00`, tự né giờ nghỉ trưa `12:00–13:30`, không giới hạn số đầu việc/ngày và luôn có **Action Receipt + Undo**.

**Post 3 (Zero-Trust Privacy):**
Quyền riêng tư không phải tùy chọn:
- Mã hóa đầu cuối **AES-256-GCM (PBKDF2 310.000 vòng)** trước khi sync
- Bật **Offline Lock Active** -> 0 byte ra Internet, chạy thẳng Ollama / LM Studio nội bộ + SQLite FTS5 RAG
- Bảo mật **2FA TOTP** + 8 mã khôi phục + chống dò mã brute-force

**Post 4 (Multi-Platform + CTA):**
Chạy trên Web PWA (iPhone/Android/PC), Windows `.exe`, Android `.apk` và iOS Capacitor — tự động cập nhật phiên bản mới không mất dữ liệu.
Trải nghiệm miễn phí tại: `https://pixel-planner-153.web.app/` ✨

---

## 3. Kịch Bản Video Ngắn 30 Giây (Dùng `pixel-planner-demo.mp4` · TikTok / Reels / Shorts)

| Giây | Hình ảnh (`pixel-planner-demo.mp4`) | Lời thoại / Text Overlay |
|---|---|---|
| **00–05s** | Cảnh `01. Cá nhân hóa` — Chọn An / Claude / Mây & bảng màu | *"Bạn vẫn tự kẻ lịch mỗi sáng? Thử để AI hiểu nhịp sinh học của bạn xem!"* |
| **05–13s** | Cảnh `02. Đọc File & Xếp lịch` — Kéo thả `.xlsx` -> AI né `12:00–13:30`, tô sáng Khung giờ vàng | *"Thả file kế hoạch vào chat -> 3 giây sau tự xếp xong trục giờ vàng, có nút Undo 1 chạm."* |
| **13–22s** | Cảnh `03. Focus & Local AI` — Bật Deep Work `50:00` + Offline Lock `0 byte` | *"Làm việc sâu cùng tiếng mưa nhẹ. Cần bảo mật? Bật Offline Lock, 100% AI chạy trên máy."* |
| **22–30s** | Cảnh `04. Đa thiết bị` — Mở song song PC, Android & iPhone + QR link | *"Có mặt trên Web, Windows, iPhone và Android. Dùng thử ngay tại Pixel Planner!"* |

---

## 4. Bài Ra Mắt Product Hunt / Reddit (`r/productivity`, `r/selfhosted`, `r/localLLaMA`)

**Tagline:** *A warm editorial AI time-blocking planner with Zero-Trust E2EE & Air-Gapped Local RAG.*

**Description:**
Hi makers & self-hosters! We built **Pixel Planner** for people who want intelligent AI scheduling without surrendering their private notes, `.docx/.xlsx` work plans, or daily habits to third-party trackers.

**What makes it different:**
1. **Local-First Air-Gap (`Offline Lock Active`):** Flip one switch to enforce a real outbound egress firewall (`0 bytes outbound` outside loopback Ollama / LM Studio) and query your own **SQLite FTS5 BM25** document index safely with `<untrusted_user_document>` prompt-injection isolation.
2. **Zero-Knowledge E2EE Sync:** Tasks, chat messages, and filenames are encrypted client-side with **AES-256-GCM** (`PBKDF2-SHA256`, 310k iterations) before cloud sync, plus full **2FA TOTP** with brute-force protection.
3. **Calm Editorial UX:** Split-view AI Companion Studio, biological Golden Peak timeline, 7-day weekly planner, Deep Work ambient rain timer, live global CSS theme switching, and automatic PWA/Electron updates across Desktop, Android, and iPhone.

Try it live: `https://pixel-planner-153.web.app/`
