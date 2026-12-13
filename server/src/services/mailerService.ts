import nodemailer from 'nodemailer';

export interface MailAttachmentPayload {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface SendMailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: MailAttachmentPayload[];
}

export interface SendMailResult {
  sent: boolean;
  mode: 'smtp' | 'dev-fallback';
  messageId?: string;
  error?: string;
}

export function resolveSupportInbox(): string {
  return (
    String(process.env.DPO_EMAIL || '').trim() ||
    String(process.env.SMTP_USER || '').trim() ||
    'kiet135555@gmail.com'
  );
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

/** Send transactional HTML email via SMTP, falling back cleanly when SMTP vars are unset or transient errors occur. */
export async function sendEmailSafely(payload: SendMailPayload): Promise<SendMailResult> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    console.info(`[mailer-dev-fallback] To=${payload.to} | Subject="${payload.subject}" | Attachments=${payload.attachments?.length ?? 0}`);
    return { sent: true, mode: 'dev-fallback' };
  }

  try {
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
      replyTo: payload.replyTo,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
      attachments: payload.attachments,
    });

    return {
      sent: true,
      mode: 'smtp',
      messageId: info.messageId,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP error';
    console.warn(`[mailer-safe-fallback] Failed to send SMTP email to ${payload.to}: ${msg}`);
    return { sent: false, mode: 'dev-fallback', error: msg };
  }
}
