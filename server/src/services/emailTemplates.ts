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
  purpose: 'register' | 'reset' | 'student';
  expiresMinutes?: number;
  language?: EmailLanguage;
}

const OTP_COPY: Record<
  EmailLanguage,
  {
    headerSub: string;
    resetHeadline: string;
    regHeadline: string;
    resetLead: string;
    regLead: string;
    prompt: string;
    copyHint: string;
    copyBtn: string;
    openPrefilledBtn: string;
    expiry: (m: number) => string;
    warnLabel: string;
    warnBody: string;
    footerNote: string;
    subjectReset: (code: string) => string;
    subjectReg: (code: string) => string;
  }
> = {
  vi: {
    headerSub: 'Xác minh bảo mật tài khoản',
    resetHeadline: 'Đặt lại mật khẩu tài khoản',
    regHeadline: 'Xác minh đăng ký tài khoản',
    resetLead: 'Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Pixel Planner.',
    regLead: 'Bạn vừa yêu cầu đăng ký và kích hoạt tài khoản trên Pixel Planner.',
    prompt: 'Sử dụng mã xác minh 6 chữ số bên dưới cho địa chỉ email',
    copyHint: 'Bấm nút bên dưới để sao chép nhanh hoặc điền sẵn mã vào trang xác minh.',
    copyBtn: 'Sao chép mã',
    openPrefilledBtn: 'Mở trang xác minh đã điền sẵn mã',
    expiry: (m) => `Mã xác minh này có hiệu lực trong vòng ${m} phút kể từ lúc email được gửi.`,
    warnLabel: 'Lưu ý bảo mật:',
    warnBody: 'Tuyệt đối không chia sẻ mã này cho bất kỳ ai. Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này một cách an toàn.',
    footerNote: 'Email xác minh bảo mật tự động từ Pixel Planner.',
    subjectReset: (c) => `[${c}] Mã đặt lại mật khẩu Pixel Planner`,
    subjectReg: (c) => `[${c}] Mã xác minh đăng ký Pixel Planner`,
  },
  en: {
    headerSub: 'Account Security Verification',
    resetHeadline: 'Reset Your Account Password',
    regHeadline: 'Verify Your Account Email',
    resetLead: 'You recently requested to reset your Pixel Planner account password.',
    regLead: 'You recently requested to sign up and verify your Pixel Planner account.',
    prompt: 'Enter the 6-digit verification code below for',
    copyHint: 'Use the buttons below to copy the code in one tap or open the pre-filled verification page.',
    copyBtn: 'Copy code',
    openPrefilledBtn: 'Open pre-filled verification page',
    expiry: (m) => `This verification code will expire in ${m} minutes.`,
    warnLabel: 'Security notice:',
    warnBody: 'Never share this code with anyone. If you did not request this, you can safely ignore this email.',
    footerNote: 'Automated security verification email from Pixel Planner.',
    subjectReset: (c) => `[${c}] Your Pixel Planner password reset code`,
    subjectReg: (c) => `[${c}] Your Pixel Planner signup verification code`,
  },
  ja: {
    headerSub: 'アカウントセキュリティ認証',
    resetHeadline: 'パスワード再設定の認証',
    regHeadline: 'アカウント登録のメール認証',
    resetLead: 'Pixel Plannerアカウントのパスワード再設定がリクエストされました。',
    regLead: 'Pixel Plannerアカウントの新規登録・認証がリクエストされました。',
    prompt: '以下の6桁の認証コードをアプリにご入力ください（対象メール：',
    copyHint: '下のボタンからワンタップでコピーするか、コード入力済みの認証画面を開けます。',
    copyBtn: 'コードをコピー',
    openPrefilledBtn: 'コード入力済みの認証画面を開く',
    expiry: (m) => `この認証コードの有効期限は ${m} 分間です。`,
    warnLabel: 'セキュリティ警告：',
    warnBody: 'このコードを他人に共有しないでください。お心当たりがない場合は、このメールを無視してください。',
    footerNote: 'Pixel Planner セキュリティ認証メール',
    subjectReset: (c) => `[${c}] Pixel Planner パスワード再設定コード`,
    subjectReg: (c) => `[${c}] Pixel Planner 登録認証コード`,
  },
};

export function getOtpEmailSubject(purpose: 'register' | 'reset' | 'student', otpCode: string, language: EmailLanguage = 'vi'): string {
  const copy = OTP_COPY[language] ?? OTP_COPY.vi;
  const cleanCode = String(otpCode ?? '').replace(/\D/g, '');
  if (purpose === 'student') {
    if (language === 'en') return `[${cleanCode}] Pixel Planner Student Pro verification code`;
    if (language === 'ja') return `[${cleanCode}] Pixel Planner 学生向けProプラン認証コード`;
    return `[${cleanCode}] Mã xác minh gói Pro Sinh viên Pixel Planner`;
  }
  return purpose === 'reset' ? copy.subjectReset(cleanCode) : copy.subjectReg(cleanCode);
}

/** Clean plain-text fallback formatted for iOS/Android/Chrome OTP autofill. */
export function buildOtpEmailText({
  fullName,
  email,
  otpCode,
  purpose,
  expiresMinutes = 10,
  language = 'vi',
}: OtpEmailTemplateParams): string {
  const copy = OTP_COPY[language] ?? OTP_COPY.vi;
  const cleanName = (fullName || email.split('@')[0] || 'there').trim();
  const cleanOtp = otpCode.trim();
  const actionLine =
    purpose === 'reset'
      ? copy.resetLead
      : purpose === 'student'
        ? language === 'en'
          ? 'Verify your academic email to unlock 6 months of Pixel Planner Pro for free.'
          : language === 'ja'
            ? '学生メールアドレスを認証して、Pixel Planner Pro（6ヶ月無料）を有効化してください。'
            : 'Xác minh email sinh viên để kích hoạt miễn phí 6 tháng gói Pixel Planner Pro.'
        : copy.regLead;
  if (language === 'ja') {
    return [
      `Pixel Planner — ${copy.headerSub}`,
      '',
      `${cleanName} 様、`,
      actionLine,
      '',
      `${cleanOtp}`,
      '',
      copy.expiry(expiresMinutes),
      `${copy.warnLabel} ${copy.warnBody}`,
    ].join('\n');
  }
  if (language === 'en') {
    return [
      `Pixel Planner — ${copy.headerSub}`,
      '',
      `Hi ${cleanName},`,
      actionLine,
      '',
      `Your Pixel Planner verification code is: ${cleanOtp}`,
      '',
      copy.expiry(expiresMinutes),
      `${copy.warnLabel} ${copy.warnBody}`,
    ].join('\n');
  }
  return [
    `Pixel Planner — ${copy.headerSub}`,
    '',
    `Xin chào ${cleanName},`,
    actionLine,
    '',
    `Mã xác minh Pixel Planner của bạn là: ${cleanOtp}`,
    '',
    copy.expiry(expiresMinutes),
    `${copy.warnLabel} ${copy.warnBody}`,
  ].join('\n');
}

/** GitHub-inspired minimal luxury HTML email for 6-digit OTP verification & password reset (VI / EN / JA). */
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
  const safeOtp = escapeHtml(String(otpCode ?? '').replace(/\D/g, ''));
  const copyOtpUrl = `https://pixel-planner-153.web.app/?action=copy-otp&code=${safeOtp}`;
  const prefillVerifyUrl = `https://pixel-planner-153.web.app/?action=verify-otp&type=${encodeURIComponent(purpose)}&email=${encodeURIComponent(email.trim().toLowerCase())}&code=${safeOtp}`;
  const isReset = purpose === 'reset';
  const isStudent = purpose === 'student';
  const headline = isReset
    ? copy.resetHeadline
    : isStudent
      ? language === 'en'
        ? 'Student Pro Pass Verification'
        : language === 'ja'
          ? '学生向けProプラン認証'
          : 'Xác minh ưu đãi Pro Sinh viên (6 tháng)'
      : copy.regHeadline;
  const lead = isReset
    ? copy.resetLead
    : isStudent
      ? language === 'en'
        ? 'You requested to verify your academic email for 6 months of Pixel Planner Pro (0đ).'
        : language === 'ja'
          ? '学生メール認証による Pixel Planner Pro 6ヶ月無料特典のリクエストを受け付けました。'
          : 'Bạn vừa yêu cầu xác minh email trường học để nhận 6 tháng miễn phí gói Pixel Planner Pro.'
      : copy.regLead;
  const greeting = language === 'ja' ? `${safeName} 様、` : language === 'en' ? `Hi ${safeName},` : `Xin chào ${safeName},`;
  const targetSuffix = language === 'ja' ? '）：' : ':';

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <title>${headline} · Pixel Planner</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F4F0;color:#1F1B18;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F6F4F0;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background-color:#FFFFFF;border:1px solid #E6DDD0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 20px;border-bottom:1px solid #EFEAE2;background-color:#FFFFFF;">
              <div style="font-size:18px;font-weight:700;letter-spacing:-0.2px;color:#1F1B18;margin:0;">Pixel Planner</div>
              <div style="font-size:12px;font-weight:500;color:#786E65;margin:4px 0 0;">${copy.headerSub}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 24px;">
              <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;font-weight:700;color:#1F1B18;">${headline}</h1>
              <p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#2E2824;"><strong>${greeting}</strong></p>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#473F39;">${lead} ${copy.prompt} <strong style="color:#1F1B18;">${safeEmail}</strong>${targetSuffix}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 12px;">
                <tr>
                  <td align="center" style="padding:22px 16px;background-color:#FAF7F2;border:1px solid #E6DDD0;border-radius:12px;">
                    <span style="display:inline-block;font-family:monospace;font-size:32px;font-weight:700;line-height:1.2;letter-spacing:10px;padding-left:10px;color:#C85A28;user-select:all;-webkit-user-select:all;-moz-user-select:all;">${safeOtp}</span>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 14px;">
                <tr>
                  <td align="center" style="padding-bottom:10px;">
                    <a href="${copyOtpUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#D97736;color:#FFFFFF;font-size:14px;font-weight:700;line-height:1.2;text-decoration:none;padding:12px 24px;border-radius:10px;">${copy.copyBtn} (${safeOtp})</a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <a href="${prefillVerifyUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#FFFFFF;color:#1F1B18;border:1px solid #D9CFC2;font-size:13px;font-weight:600;line-height:1.2;text-decoration:none;padding:10px 20px;border-radius:10px;">${copy.openPrefilledBtn}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 18px;font-size:12px;line-height:1.5;color:#786E65;text-align:center;">${copy.copyHint}</p>
              <p style="margin:0 0 16px;font-size:13px;line-height:1.55;color:#473F39;">${copy.expiry(expiresMinutes)}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding:13px 16px;background-color:#FAF7F2;border:1px solid #E6DDD0;border-radius:10px;font-size:12px;line-height:1.55;color:#574F49;">
                    <strong style="color:#1F1B18;">${copy.warnLabel}</strong> ${copy.warnBody}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 22px;border-top:1px solid #EFEAE2;background-color:#FAF7F2;font-size:11px;line-height:1.5;color:#8A8077;text-align:center;">
              ${copy.footerNote}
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
