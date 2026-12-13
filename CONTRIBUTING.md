# Đóng góp cho Pixel Planner (Contributing Guide)

Cảm ơn bạn đã quan tâm đóng góp cho **Pixel Planner**!

## Quy trình phát triển cục bộ

1. Fork repository và tạo nhánh mới từ `main`:
   ```bash
   git checkout -b feat/ten-tinh-nang
   ```
2. Sao chép các tệp cấu hình mẫu và tuyệt đối **không** commit `.env`:
   - `server/.env.example` -> `server/.env`
   - `client/.env.example` -> `client/.env`
3. Cài đặt dependencies & đồng bộ SQLite:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   cd server && npx prisma db push
   ```
4. Chạy dev fullstack:
   ```bash
   npm run dev
   ```
5. Kiểm tra chất lượng trước khi mở Pull Request:
   - `npm --prefix server run build` (`tsc`)
   - `npm --prefix client run build` (`tsc -b && vite build`)
   - `npm run build:electron`

## Quy chuẩn mã nguồn

- Giữ tách biệt rõ `Engine` (logic thuần), `Handler/Routes` (API/Socket) và `UI Components`.
- Không hardcode API keys, token, mật khẩu SMTP hay thông tin nhạy cảm vào mã nguồn hoặc test.
- Mọi thay đổi UI cần đảm bảo hiển thị chuẩn trên cả **Kem Ấm (Light)** & **Obsidian (Dark)** từ `360px` đến `1440px`.
