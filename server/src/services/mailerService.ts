import nodemailer from 'nodemailer';

export interface SendMailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendMailResult {
  sent: boolean;
  mode: 'smtp' | 'dev-fallback';
  messageId?: string;
}

function getSmtpConfig() {
  const host = String(process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secureRaw = String(process.env.SMTP_SECURE || '').trim().toLowerCase();
  const secure = secureRaw === 'true' || port === 465;
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();
  const from = String(process.env.SMTP_FROM || user || 'Pixel Planner <noreply@pixelplanner.local>').trim();

  if (!host || !user || !pass) return null;
  return { host, port, secure, user, pass, from };
}

/** Send transactional HTML email via SMTP, falling back cleanly in dev/test when SMTP vars are unset. */
export async function sendEmailSafely(payload: SendMailPayload): Promise<SendMailResult> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    console.info(`[mailer-dev-fallback] To=${payload.to} | Subject="${payload.subject}"`);
    return { sent: true, mode: 'dev-fallback' };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

  const info = await transporter.sendMail({
    from: cfg.from,
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
  });

  return {
    sent: true,
    mode: 'smtp',
    messageId: info.messageId,
  };
}
