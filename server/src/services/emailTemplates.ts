export type EmailLanguage = 'vi' | 'en' | 'ja';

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
  language?: EmailLanguage;
}

const OTP_COPY: Record<
  EmailLanguage,
  {
    resetHeadline: string;
    regHeadline: string;
    resetLead: string;
    regLead: string;
    prompt: string;
    expiry: (m: number) => string;
    warnLabel: string;
    warnBody: string;
    subjectReset: (code: string) => string;
    subjectReg: (code: string) => string;
  }
> = {
  vi: {
    resetHeadline: 'Đặt lại mật khẩu Workspace',
    regHeadline: 'Xác thực kích hoạt tài khoản',
    resetLead: 'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Pixel Planner của bạn.',
    regLead: 'Chào mừng bạn đến với Pixel Planner · Trợ lý điều hành nhịp làm việc thông minh.',
    prompt: 'Sử dụng mã OTP gồm 6 chữ số bên dưới để hoàn tất xác thực cho địa chỉ',
    expiry: (m) => `Mã xác thực có hiệu lực trong vòng ${m} phút kể từ thời điểm gửi email này.`,
    warnLabel: 'Cảnh báo bảo mật:',
    warnBody: 'Tuyệt đối không chia sẻ mã OTP này cho bất kỳ ai. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc đổi mật khẩu ngay.',
    subjectReset: (c) => `[Pixel Planner] Mã OTP đặt lại mật khẩu: ${c}`,
    subjectReg: (c) => `[Pixel Planner] Mã OTP kích hoạt tài khoản: ${c}`,
  },
  en: {
    resetHeadline: 'Reset Your Workspace Password',
    regHeadline: 'Verify Your Account Email',
    resetLead: 'We received a request to reset the password for your Pixel Planner account.',
    regLead: 'Welcome to Pixel Planner, your AI scheduling assistant for Day and Night shifts.',
    prompt: 'Enter the 6-digit OTP code below to verify your email address',
    expiry: (m) => `This verification code expires in ${m} minutes from when this email was sent.`,
    warnLabel: 'Security notice:',
    warnBody: 'Never share this OTP code with anyone. If you did not request this, you can safely ignore this email or update your password.',
    subjectReset: (c) => `[Pixel Planner] Password reset OTP: ${c}`,
    subjectReg: (c) => `[Pixel Planner] Account verification OTP: ${c}`,
  },
  ja: {
    resetHeadline: 'ワークスペースのパスワード再設定',
    regHeadline: 'アカウントのメール認証',
    resetLead: 'Pixel Plannerアカウントのパスワード再設定リクエストを受け付けました。',
    regLead: '日勤・夜勤対応AIスケジュール管理「Pixel Planner」へようこそ。',
    prompt: '認証を完了するため、以下の6桁のワンタイムコード（OTP）をご入力ください：',
    expiry: (m) => `この認証コードの有効期限は送信から ${m} 分間です。`,
    warnLabel: 'セキュリティ警告：',
    warnBody: 'この認証コードは他人に絶対に共有しないでください。お心当たりがない場合は、このメールを破棄してください。',
    subjectReset: (c) => `[Pixel Planner] パスワード再設定OTP: ${c}`,
    subjectReg: (c) => `[Pixel Planner] アカウント有効化OTP: ${c}`,
  },
};

export function getOtpEmailSubject(purpose: 'register' | 'reset', otpCode: string, language: EmailLanguage = 'vi'): string {
  const copy = OTP_COPY[language] ?? OTP_COPY.vi;
  return purpose === 'reset' ? copy.subjectReset(otpCode) : copy.subjectReg(otpCode);
}

/** Responsive Executive Luxury HTML email for 6-digit OTP verification & password reset (VI / EN / JA). */
export function buildOtpEmailHtml({
  fullName,
  email,
  otpCode,
  purpose,
  expiresMinutes = 10,
  language = 'vi',
}: OtpEmailTemplateParams): string {
  const copy = OTP_COPY[language] ?? OTP_COPY.vi;
  const safeName = escapeHtml(fullName || email.split('@')[0] || 'there');
  const safeEmail = escapeHtml(email);
  const safeOtp = escapeHtml(otpCode);
  const isReset = purpose === 'reset';
  const headline = isReset ? copy.resetHeadline : copy.regHeadline;
  const lead = isReset ? copy.resetLead : copy.regLead;
  const greeting = language === 'ja' ? `${safeName} 様、` : language === 'en' ? `Hi ${safeName},` : `Xin chào ${safeName},`;

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${headline} · Pixel Planner</title>
</head>
<body style="margin:0;padding:0;background-color:#14110F;color:#F4EEE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#14110F;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#1D1916;border:1px solid rgba(217,107,56,0.42);border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.55);">
          <tr>
            <td style="padding:28px 28px 20px;border-bottom:1px solid rgba(255,255,255,0.08);background:radial-gradient(circle at 50% 0%,rgba(217,107,56,0.18),transparent 70%);">
              <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#F08A5D;">PIXEL PLANNER · EXECUTIVE SECURITY</div>
              <h1 style="margin:10px 0 6px;font-size:22px;line-height:1.3;font-weight:700;color:#FAF8F5;">${headline}</h1>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#CDC2B8;"><strong style="color:#FAF8F5;">${greeting}</strong> ${lead}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#D6CEC5;">${copy.prompt} <span style="color:#F08A5D;">${safeEmail}</span>:</p>
              <div style="margin:18px 0;padding:20px 16px;text-align:center;background-color:#14110F;border:1px solid rgba(217,107,56,0.55);border-radius:16px;">
                <div style="font-family:'JetBrains Mono',Consolas,Monaco,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#F08A5D;padding-left:8px;">${safeOtp}</div>
              </div>
              <p style="margin:0 0 16px;font-size:12px;color:#A79B90;">${copy.expiry(expiresMinutes)}</p>
              <div style="padding:14px 16px;border-radius:12px;background-color:rgba(217,107,56,0.1);border:1px solid rgba(217,107,56,0.28);font-size:12px;line-height:1.55;color:#D6CEC5;">
                <strong style="color:#F08A5D;">${copy.warnLabel}</strong> ${copy.warnBody}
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
  language?: EmailLanguage;
}

/** Responsive Executive Luxury HTML email for product release announcements (VI / EN / JA). */
export function buildReleaseDigestEmailHtml({
  version,
  recipientName = 'there',
  releaseUrl,
  highlights,
  language = 'vi',
}: ReleaseDigestParams): string {
  const safeVersion = escapeHtml(version);
  const safeName = escapeHtml(recipientName);
  const safeUrl = escapeHtml(releaseUrl);
  const itemsHtml = highlights
    .map((item) => `<li style="margin:0 0 10px;padding-left:4px;font-size:13px;line-height:1.6;color:#E5DDD5;">${escapeHtml(item)}</li>`)
    .join('');

  const heading =
    language === 'ja'
      ? `Pixel Planner v${safeVersion} が公開されました`
      : language === 'en'
        ? `Pixel Planner v${safeVersion} is now ready`
        : `Pixel Planner v${safeVersion} đã sẵn sàng`;
  const lead =
    language === 'ja'
      ? `${safeName} 様、最新の多言語対応アップデートがWeb・Windows・iPhone・Androidに配信されました。`
      : language === 'en'
        ? `Hi ${safeName}, our latest J.A.R.V.I.S. Co-Pilot update is live across Web, Windows, iPhone, and Android.`
        : `Xin chào ${safeName}, bản nâng cấp J.A.R.V.I.S. Co-Pilot mới nhất vừa được phát hành đồng bộ trên Web, Windows, iPhone và Android.`;
  const cta = language === 'ja' ? 'ワークスペースを開く →' : language === 'en' ? 'Open Workspace →' : 'Mở Workspace ngay →';
  const highlightsTitle = language === 'ja' ? '主なアップデート内容' : language === 'en' ? "What's new" : 'Điểm nhấn nâng cấp';

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${heading}</title>
</head>
<body style="margin:0;padding:0;background-color:#14110F;color:#F4EEE8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#14110F;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#1D1916;border:1px solid rgba(217,107,56,0.4);border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:30px 28px 22px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#F08A5D;">RELEASE DIGEST · V${safeVersion}</div>
              <h1 style="margin:10px 0 6px;font-size:24px;line-height:1.3;font-weight:700;color:#FAF8F5;">${heading}</h1>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#CDC2B8;">${lead}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <div style="font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#F08A5D;margin-bottom:12px;">${highlightsTitle}</div>
              <ul style="margin:0 0 22px;padding-left:18px;">${itemsHtml}</ul>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 18px;">
                <tr>
                  <td align="center" style="border-radius:999px;background-color:#D96B38;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">${cta}</a>
                  </td>
                </tr>
              </table>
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

export interface SupportTicketEmailParams {
  ticketId: string;
  category: string;
  senderEmail?: string;
  message: string;
  pageContext: string;
  deviceInfo: string;
  language: EmailLanguage;
  attachmentCount: number;
}

export function buildSupportTicketEmailHtml(p: SupportTicketEmailParams): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#FAF8F5;color:#1C1917;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E6DFD5;border-radius:18px;overflow:hidden;">
    <div style="padding:20px 24px;background:#171412;color:#FAF8F5;border-bottom:3px solid #D96B38;">
      <div style="font-size:11px;font-weight:700;letter-spacing:1.8px;color:#D96B38;">PIXEL PLANNER · SUPPORT &amp; DPO TICKET</div>
      <h2 style="margin:8px 0 0;font-size:18px;">#${escapeHtml(p.ticketId.slice(0, 8))} · ${escapeHtml(p.category.toUpperCase())}</h2>
    </div>
    <div style="padding:20px 24px;font-size:13px;line-height:1.6;">
      <p><strong>Người gửi / Sender:</strong> ${escapeHtml(p.senderEmail || 'Không cung cấp')}</p>
      <p><strong>Ngữ cảnh trang / Page Context:</strong> ${escapeHtml(p.pageContext)}</p>
      <p><strong>Thiết bị / Device:</strong> ${escapeHtml(p.deviceInfo)} · <strong>Lang:</strong> ${escapeHtml(p.language.toUpperCase())}</p>
      <p><strong>Ảnh đính kèm / Attachments:</strong> ${p.attachmentCount}</p>
      <div style="margin-top:16px;padding:14px;background:#F3EFEA;border:1px solid #E6DFD5;border-radius:12px;white-space:pre-wrap;">${escapeHtml(p.message)}</div>
    </div>
  </div>
</body>
</html>`;
}
