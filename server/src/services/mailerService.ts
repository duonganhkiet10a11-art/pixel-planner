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
  mode: 'resend' | 'brevo' | 'smtp' | 'dev-fallback' | 'unconfigured' | 'failed';
  messageId?: string;
  code?: 'EMAIL_SERVICE_UNCONFIGURED' | 'EMAIL_DELIVERY_FAILED';
  error?: string;
}

export function resolveSupportInbox(): string {
  return (
    String(process.env.DPO_EMAIL || '').trim() ||
    String(process.env.SMTP_USER || '').trim() ||
    'kiet135555@gmail.com'
  );
}

function parseFromHeader(rawFrom: string): { name: string; email: string } {
  const m = rawFrom.match(/^([^<]+)<([^>]+)>$/);
  if (m) return { name: m[1].trim().replace(/^["']|["']$/g, ''), email: m[2].trim() };
  return { name: 'Pixel Planner', email: rawFrom.trim() };
}

function getSmtpConfig() {
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();
  const explicitHost = String(process.env.SMTP_HOST || '').trim();
  const host = explicitHost || (user.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  const port = Number(process.env.SMTP_PORT || (host === 'smtp.gmail.com' ? 465 : 587));
  const secureRaw = String(process.env.SMTP_SECURE || '').trim().toLowerCase();
  const secure = secureRaw ? secureRaw === 'true' : port === 465;
  const from = String(process.env.SMTP_FROM || user || 'Pixel Planner <noreply@pixelplanner.app>').trim();
  if (!host || !user || !pass) return null;
  return { host, port, secure, user, pass, from };
}

async function sendViaResend(apiKey: string, payload: SendMailPayload): Promise<SendMailResult> {
  const from = String(process.env.RESEND_FROM || process.env.SMTP_FROM || 'Pixel Planner <onboarding@resend.dev>').trim();
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        ...(payload.text ? { text: payload.text } : {}),
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
        ...(payload.attachments?.length
          ? {
              attachments: payload.attachments.map((a) => ({
                filename: a.filename,
                content: a.content.toString('base64'),
              })),
            }
          : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; error?: { message?: string } };
    if (!res.ok) {
      return { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: body.message || body.error?.message || `Resend HTTP ${res.status}` };
    }
    return { sent: true, mode: 'resend', messageId: body.id };
  } catch (err) {
    return { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: err instanceof Error ? err.message : 'Resend network error' };
  }
}

async function sendViaBrevo(apiKey: string, payload: SendMailPayload): Promise<SendMailResult> {
  const rawFrom = String(process.env.BREVO_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || '').trim();
  if (!rawFrom) {
    return { sent: false, mode: 'unconfigured', code: 'EMAIL_SERVICE_UNCONFIGURED', error: 'Missing BREVO_FROM or SMTP_FROM sender email.' };
  }
  const sender = parseFromHeader(rawFrom);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        sender,
        to: [{ email: payload.to }],
        subject: payload.subject,
        htmlContent: payload.html,
        ...(payload.text ? { textContent: payload.text } : {}),
        ...(payload.replyTo ? { replyTo: { email: payload.replyTo } } : {}),
        ...(payload.attachments?.length
          ? { attachment: payload.attachments.map((a) => ({ name: a.filename, content: a.content.toString('base64') })) }
          : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
    if (!res.ok) {
      return { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: body.message || `Brevo HTTP ${res.status}` };
    }
    return { sent: true, mode: 'brevo', messageId: body.messageId };
  } catch (err) {
    return { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: err instanceof Error ? err.message : 'Brevo network error' };
  }
}

/** Sends email via Resend/Brevo HTTP API (port 443) or IPv4 SMTP, never faking success when unconfigured/failing. */
export async function sendEmailSafely(payload: SendMailPayload): Promise<SendMailResult> {
  const errors: string[] = [];
  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const res = await sendViaResend(resendKey, payload);
    if (res.sent) return res;
    if (res.error) errors.push(`Resend: ${res.error}`);
  }

  const brevoKey = String(process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const res = await sendViaBrevo(brevoKey, payload);
    if (res.sent) return res;
    if (res.error) errors.push(`Brevo: ${res.error}`);
  }

  const smtpCfg = getSmtpConfig();
  if (smtpCfg) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpCfg.host,
        port: smtpCfg.port,
        secure: smtpCfg.secure,
        requireTLS: !smtpCfg.secure,
        family: 4,
        auth: { user: smtpCfg.user, pass: smtpCfg.pass },
        connectionTimeout: 9000,
        greetingTimeout: 9000,
        socketTimeout: 12000,
      } as Parameters<typeof nodemailer.createTransport>[0]);

      const info = await transporter.sendMail({
        from: smtpCfg.from,
        to: payload.to,
        replyTo: payload.replyTo,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        attachments: payload.attachments,
      });

      return { sent: true, mode: 'smtp', messageId: info.messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP error';
      errors.push(`SMTP: ${msg}`);
      console.warn(`[mailer] SMTP delivery failed to ${payload.to}: ${msg}`);
    }
  }

  if (errors.length > 0) {
    return { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: errors.join(' | ') };
  }
  if (process.env.ALLOW_DEV_MAIL_FALLBACK === 'true') {
    console.info(`[mailer-dev-fallback] To=${payload.to} | Subject="${payload.subject}"`);
    return { sent: true, mode: 'dev-fallback' };
  }
  console.warn(`[mailer] No mail transport configured (RESEND_API_KEY / BREVO_API_KEY / SMTP_USER+SMTP_PASS) for To=${payload.to}`);
  return {
    sent: false,
    mode: 'unconfigured',
    code: 'EMAIL_SERVICE_UNCONFIGURED',
    error: 'Máy chủ chưa cấu hình RESEND_API_KEY, BREVO_API_KEY hoặc SMTP_USER/SMTP_PASS trên Render.',
  };
}
