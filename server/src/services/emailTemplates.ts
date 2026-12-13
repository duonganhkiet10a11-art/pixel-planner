export function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface OtpEmailTemplateParams {
  fullName: string;
  email: string;
  otpCode: string;
  purpose: 'register' | 'reset';
  expiresMinutes?: number;
}

/** Responsive Executive Luxury HTML email for 6-digit OTP verification & password reset. */
export function buildOtpEmailHtml({
  fullName,
  email,
  otpCode,
  purpose,
  expiresMinutes = 10,
}: OtpEmailTemplateParams): string {
  const safeName = escapeHtml(fullName || email.split('@')[0] || 'bạn');
  const safeEmail = escapeHtml(email);
  const safeOtp = escapeHtml(otpCode);
  const isReset = purpose === 'reset';
  const headline = isReset ? 'Đặt lại mật khẩu Workspace' : 'Xác thực kích hoạt tài khoản';
  const lead = isReset
    ? 'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Pixel Planner của bạn.'
    : 'Chào mừng bạn đến với Pixel Planner · Trợ lý điều hành nhịp làm việc thông minh.';

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${headline} · Pixel Planner</title>
</head>
<body style="margin:0;padding:0;background-color:#0F1115;color:#F4EEE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0F1115;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#171A21;border:1px solid rgba(217,119,6,0.38);border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.55);">
          <tr>
            <td style="padding:28px 28px 20px;border-bottom:1px solid rgba(255,255,255,0.08);background:radial-gradient(circle at 50% 0%,rgba(217,119,6,0.16),transparent 70%);">
              <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#F59E0B;">PIXEL PLANNER · EXECUTIVE SECURITY</div>
              <h1 style="margin:10px 0 6px;font-size:22px;line-height:1.3;font-weight:700;color:#FAF6F0;">${headline}</h1>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#BFB6AC;">Xin chào <strong style="color:#FAF6F0;">${safeName}</strong>, ${lead}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#D6CEC5;">Sử dụng mã OTP gồm 6 chữ số bên dưới để hoàn tất xác thực cho địa chỉ <span style="color:#F59E0B;">${safeEmail}</span>:</p>
              <div style="margin:18px 0;padding:20px 16px;text-align:center;background-color:#0F1115;border:1px solid rgba(217,119,6,0.55);border-radius:16px;">
                <div style="font-family:'JetBrains Mono',Consolas,Monaco,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#FBBF24;padding-left:8px;">${safeOtp}</div>
              </div>
              <p style="margin:0 0 16px;font-size:12px;color:#A79B90;">⏳ Mã xác thực có hiệu lực trong vòng <strong style="color:#FAF6F0;">${expiresMinutes} phút</strong> kể từ thời điểm gửi email này.</p>
              <div style="padding:14px 16px;border-radius:12px;background-color:rgba(217,119,6,0.08);border:1px solid rgba(217,119,6,0.24);font-size:12px;line-height:1.55;color:#D6CEC5;">
                <strong style="color:#F59E0B;">Cảnh báo bảo mật:</strong> Tuyệt đối không chia sẻ mã OTP này cho bất kỳ ai, kể cả người tự xưng là đội ngũ hỗ trợ. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc đổi mật khẩu ngay.
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;border-top:1px solid rgba(255,255,255,0.06);font-size:11px;color:#7D746B;text-align:center;">
              Pixel Planner v1.0.2 · Local-First AI Workspace &amp; Zero-Knowledge Privacy
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface ReleaseDigestParams {
  version: string;
  recipientName?: string;
  releaseUrl: string;
  highlights: string[];
}

/** Responsive Executive Luxury HTML email for product release announcements. */
export function buildReleaseDigestEmailHtml({
  version,
  recipientName = 'bạn',
  releaseUrl,
  highlights,
}: ReleaseDigestParams): string {
  const safeVersion = escapeHtml(version);
  const safeName = escapeHtml(recipientName);
  const safeUrl = escapeHtml(releaseUrl);
  const itemsHtml = highlights
    .map(
      (item) =>
        `<li style="margin:0 0 10px;padding-left:4px;font-size:13px;line-height:1.6;color:#E5DDD5;">${escapeHtml(item)}</li>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pixel Planner v${safeVersion} đã ra mắt</title>
</head>
<body style="margin:0;padding:0;background-color:#0F1115;color:#F4EEE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0F1115;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#171A21;border:1px solid rgba(217,119,6,0.38);border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.55);">
          <tr>
            <td style="padding:30px 28px 22px;border-bottom:1px solid rgba(255,255,255,0.08);background:radial-gradient(circle at 50% 0%,rgba(217,119,6,0.18),transparent 70%);">
              <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#F59E0B;">RELEASE DIGEST · V${safeVersion}</div>
              <h1 style="margin:10px 0 6px;font-size:24px;line-height:1.3;font-weight:700;color:#FAF6F0;">Pixel Planner v${safeVersion} đã sẵn sàng</h1>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#BFB6AC;">Xin chào <strong style="color:#FAF6F0;">${safeName}</strong>, bản nâng cấp J.A.R.V.I.S. Executive Co-Pilot mới nhất vừa được phát hành đồng bộ trên Web, Windows, iPhone và Android.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <div style="font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#F59E0B;margin-bottom:12px;">Điểm nhấn nâng cấp</div>
              <ul style="margin:0 0 22px;padding-left:18px;">
                ${itemsHtml}
              </ul>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 18px;">
                <tr>
                  <td align="center" style="border-radius:999px;background-color:#D97706;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#0F1115;text-decoration:none;border-radius:999px;">Mở Workspace ngay →</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#9B8F85;">Bạn có thể bật hoặc tắt nhận email thông báo cập nhật bất kỳ lúc nào trong mục <strong>Cài đặt → Bảo mật &amp; Tài khoản</strong>.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;border-top:1px solid rgba(255,255,255,0.06);font-size:11px;color:#7D746B;text-align:center;">
              Pixel Planner v${safeVersion} · © 2026 Pixel Planner
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
