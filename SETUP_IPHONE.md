# Hướng dẫn cài đặt Pixel Planner trên iPhone qua Tailscale HTTPS (24/7)

Để **Web Push Notification** hoạt động trên iPhone (iOS 16.4+ PWA) và đồng bộ thời gian thực mọi lúc mọi nơi với PC mà không cần mở port modem phức tạp, hãy làm theo 4 bước sau:

---

## Bước 1: Khởi chạy ứng dụng ở chế độ Production trên PC

Đảm bảo file `server/.env` đã tồn tại (nếu chưa có, copy từ `server/.env.example`). Sau đó chạy bằng Docker Compose:

```bash
docker compose up -d --build
```

Hoặc chạy trực tiếp bằng Node.js trên PC:

```bash
npm run build
cd server
NODE_ENV=production node dist/index.js
```

Kiểm tra nhanh trên trình duyệt PC tại `http://localhost:3001` — cả giao diện và API đều chạy chung trên cổng `3001`.

---

## Bước 2: Cài đặt Tailscale trên PC và iPhone

1. **Trên PC (Windows / macOS / Linux)**:
   - Tải và cài đặt Tailscale tại: <https://tailscale.com/download>
   - Đăng nhập bằng tài khoản Google / Apple / GitHub của bạn.
2. **Trên iPhone**:
   - Mở App Store, tải ứng dụng **Tailscale**.
   - Đăng nhập **cùng một tài khoản** Tailscale với PC và bật công tắc **VPN Connected**.

---

## Bước 3: Cấp chứng chỉ HTTPS tự động bằng `tailscale serve`

Trên PC, mở Terminal / PowerShell và chạy đúng lệnh sau:

```bash
tailscale serve --bg 3001
```

Tailscale sẽ tự động cấp chứng chỉ SSL/HTTPS hợp lệ cho tên miền nội bộ của bạn, ví dụ:

```text
https://your-pc-name.tailxxxx.ts.net
```

Kiểm tra lại trạng thái bất kỳ lúc nào bằng:

```bash
tailscale serve status
```

> **Lưu ý:** iOS Safari bắt buộc trang web phải chạy qua **HTTPS** mới cho phép đăng ký Service Worker & gửi thông báo đẩy (Web Push).

---

## Bước 4: Cài App vào Màn hình chính iPhone & Bật Thông báo

1. Mở **Safari** trên iPhone (không dùng Chrome/Zalo vì iOS yêu cầu Safari để cài PWA), truy cập địa chỉ HTTPS ở Bước 3 (hoặc quét mã QR trong mục **Cài đặt** của app sau khi đổi URL QR sang link `https://...ts.net`).
2. Bấm nút **Chia sẻ (Share)** ở thanh công cụ dưới cùng Safari.
3. Chọn **Thêm vào MH chính (Add to Home Screen)** -> đặt tên **Planner** -> bấm **Thêm**.
4. Mở app **Planner** từ biểu tượng ngoài Màn hình chính iPhone.
5. Bấm vào nút **🔔 Bật Thông Báo & Lời Nhắc trên iPhone** trên banner (hoặc vào tab **Cài đặt -> Gửi thử thông báo khích lệ ngay**) để xác nhận quyền thông báo.

---

## Bảo vệ dữ liệu & Tự động khởi động lại

- **Database SQLite**, **thư mục backup tự động lúc 00:00** (`server/backups/`), và **khóa VAPID + `GEMINI_API_KEY`** (`server/.env`) đều được mount bền vững qua `docker-compose.yml` với `restart: always`.
- Nếu cần tắt `tailscale serve`: `tailscale serve --https=443 off`.
