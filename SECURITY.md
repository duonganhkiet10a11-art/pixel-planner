# Chính sách Bảo mật (Security Policy)

## Phiên bản được hỗ trợ

| Phiên bản | Trạng thái hỗ trợ |
| :--- | :--- |
| `1.0.2` (hiện tại) | Được hỗ trợ vá lỗi bảo mật |
| `< 1.0.2` | Khuyến nghị nâng cấp lên `v1.0.2` |

## Kiến trúc Bảo mật của Pixel Planner

- **Bảo mật 3 lớp xác thực:** Kiểm tra bản ghi DNS MX + chặn email rác dùng một lần -> Mã kích hoạt OTP 6 chữ số có hạn 10 phút -> Khiên chống bot **Cloudflare Turnstile** & Rate Limit (`5 lượt / 15 phút / IP`).
- **Local-First & Zero-Knowledge E2EE:** Khóa cá nhân mã hóa dữ liệu trước khi đồng bộ cloud bằng AES-256-GCM (PBKDF2-SHA256).
- **Chống SSRF & Path Traversal:** Web Auditor chặn dải IP nội bộ/loopback (`localhost`, `127.0.0.1`, `169.254.169.254`, IPv6 `::1`/`fe80::/10`, DNS rebinding) và giới hạn đọc tối đa 512KB; Electron Disk Organizer xác thực `approvedFolders` và `realpathSync` chặn thoát thư mục hệ thống.
- **2FA TOTP & Cô lập dữ liệu:** Backend kiểm tra token Firebase, `ownerUid`, `sessionVersion` và trạng thái 2FA cho từng yêu cầu API nhạy cảm.

## Báo cáo lỗ hổng bảo mật

Vui lòng **không** mở Public GitHub Issue cho các lỗ hổng bảo mật nghiêm trọng. Hãy liên hệ trực tiếp DPO / Kỹ thuật qua:
- Mục **Liên hệ & DPO** ngay trong ứng dụng (có xác thực bảo mật Turnstile)
- Zalo Kỹ thuật: **0354 279 780**

Chúng tôi cam kết phản hồi xác nhận trong vòng **24–72 giờ**.
