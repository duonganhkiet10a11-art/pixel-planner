import nodemailer from 'nodemailer';
import { recordSystemError } from './errorLogService';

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

export interface MailErrorDiagnostic {
  provider: 'resend' | 'brevo' | 'apps_script' | 'smtp';
  code?: string;
  responseCode?: number;
  command?: string;
  status?: number;
  message: string;
}

export interface SendMailResult {
  sent: boolean;
  mode: 'resend' | 'brevo' | 'apps_script' | 'smtp' | 'dev-fallback' | 'unconfigured' | 'failed';
  messageId?: string;
  code?: 'EMAIL_SERVICE_UNCONFIGURED' | 'EMAIL_DELIVERY_FAILED';
  error?: string;
  diagnostics?: MailErrorDiagnostic[];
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

function sanitizeDiagnosticText(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/re_[A-Za-z0-9_-]+/g, '[REDACTED]')
    .replace(/xkeysib-[A-Za-z0-9_-]+/gi, '[REDACTED]')
    .replace(/https:\/\/script\.google\.com\/macros\/s\/[^\s"']+/gi, 'https://script.google.com/macros/s/[REDACTED]')
    .slice(0, 300);
}

function getSmtpConfig(overridePort?: number) {
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();
  const host = String(process.env.SMTP_HOST || '').trim() || 'smtp.gmail.com';
  const port = overridePort ?? Number(process.env.SMTP_PORT || 465);
  const secure = port === 465;
  const from = String(process.env.SMTP_FROM || process.env.MAIL_FROM || user).trim();
  if (!user || !pass) return null;
  return { host, port, secure, user, pass, from };
}

export function createSmtpTransporter(smtpCfg: NonNullable<ReturnType<typeof getSmtpConfig>>) {
  return nodemailer.createTransport({
    host: smtpCfg.host,
    port: smtpCfg.port,
    secure: smtpCfg.secure,
    requireTLS: !smtpCfg.secure,
    family: 4,
    auth: { user: smtpCfg.user, pass: smtpCfg.pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 12000,
  } as Parameters<typeof nodemailer.createTransport>[0]);
}

function extractSmtpErrorDiagnostic(err: unknown, port: number): MailErrorDiagnostic {
  const obj = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    responseCode?: unknown;
    command?: unknown;
    errno?: unknown;
    syscall?: unknown;
    message?: unknown;
  };
  const code = typeof obj.code === 'string' ? obj.code : typeof obj.errno === 'string' ? obj.errno : undefined;
  const responseCode = typeof obj.responseCode === 'number' ? obj.responseCode : undefined;
  const command = typeof obj.command === 'string' ? obj.command : undefined;
  const message = sanitizeDiagnosticText(
    `SMTP:${port} ${err instanceof Error ? err.message : String(obj.message || 'SMTP delivery error')}`
  );
  return { provider: 'smtp', code, responseCode, command, message };
}

async function sendViaResend(apiKey: string, payload: SendMailPayload): Promise<{ result: SendMailResult; diag?: MailErrorDiagnostic }> {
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
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string; error?: { message?: string } };
    if (!res.ok) {
      const msg = sanitizeDiagnosticText(body.message || body.error?.message || `Resend HTTP ${res.status}`);
      return {
        result: { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: msg },
        diag: { provider: 'resend', status: res.status, code: body.name || `HTTP_${res.status}`, responseCode: res.status, message: msg },
      };
    }
    return { result: { sent: true, mode: 'resend', messageId: body.id } };
  } catch (err) {
    const msg = sanitizeDiagnosticText(err instanceof Error ? err.message : 'Resend network error');
    const code = (err as { code?: string; name?: string } | null)?.code || (err as { name?: string } | null)?.name;
    return {
      result: { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: msg },
      diag: { provider: 'resend', code, message: msg },
    };
  }
}

async function sendViaBrevo(apiKey: string, payload: SendMailPayload): Promise<{ result: SendMailResult; diag?: MailErrorDiagnostic }> {
  const rawFrom = String(process.env.BREVO_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || '').trim();
  if (!rawFrom) {
    const msg = 'Missing BREVO_FROM or SMTP_FROM sender email.';
    return {
      result: { sent: false, mode: 'unconfigured', code: 'EMAIL_SERVICE_UNCONFIGURED', error: msg },
      diag: { provider: 'brevo', code: 'MISSING_SENDER', message: msg },
    };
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
    const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string; code?: string };
    if (!res.ok) {
      const msg = sanitizeDiagnosticText(body.message || `Brevo HTTP ${res.status}`);
      return {
        result: { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: msg },
        diag: { provider: 'brevo', status: res.status, code: body.code || `HTTP_${res.status}`, responseCode: res.status, message: msg },
      };
    }
    return { result: { sent: true, mode: 'brevo', messageId: body.messageId } };
  } catch (err) {
    const msg = sanitizeDiagnosticText(err instanceof Error ? err.message : 'Brevo network error');
    const code = (err as { code?: string; name?: string } | null)?.code || (err as { name?: string } | null)?.name;
    return {
      result: { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: msg },
      diag: { provider: 'brevo', code, message: msg },
    };
  }
}

async function sendViaAppsScript(endpointUrl: string, payload: SendMailPayload): Promise<{ result: SendMailResult; diag?: MailErrorDiagnostic }> {
  const secret = String(process.env.APPS_SCRIPT_MAIL_SECRET || '').trim();
  try {
    const res = await fetch(endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        ...(secret ? { secret } : {}),
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text || '',
        replyTo: payload.replyTo || '',
        fromName: 'Pixel Planner',
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; messageId?: string };
    if (!res.ok || body.ok === false) {
      const msg = sanitizeDiagnosticText(body.error || `Apps Script HTTP ${res.status}`);
      return {
        result: { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: msg },
        diag: { provider: 'apps_script', status: res.status, responseCode: res.status, code: `HTTP_${res.status}`, message: msg },
      };
    }
    return { result: { sent: true, mode: 'apps_script', messageId: body.messageId || `gas-${Date.now()}` } };
  } catch (err) {
    const msg = sanitizeDiagnosticText(err instanceof Error ? err.message : 'Apps Script network error');
    const code = (err as { code?: string; name?: string } | null)?.code || (err as { name?: string } | null)?.name;
    return {
      result: { sent: false, mode: 'failed', code: 'EMAIL_DELIVERY_FAILED', error: msg },
      diag: { provider: 'apps_script', code, message: msg },
    };
  }
}

/** Sends email via HTTPS APIs (port 443: Resend -> Brevo -> Apps Script) then SMTP (465/587), logging diagnostics safely. */
export async function sendEmailSafely(payload: SendMailPayload): Promise<SendMailResult> {
  const diagnostics: MailErrorDiagnostic[] = [];

  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const { result, diag } = await sendViaResend(resendKey, payload);
    if (result.sent) return result;
    if (diag) diagnostics.push(diag);
  }

  const brevoKey = String(process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const { result, diag } = await sendViaBrevo(brevoKey, payload);
    if (result.sent) return result;
    if (diag) diagnostics.push(diag);
  }

  const appsScriptUrl = String(process.env.APPS_SCRIPT_MAIL_URL || '').trim();
  if (appsScriptUrl && /^https:\/\//i.test(appsScriptUrl)) {
    const { result, diag } = await sendViaAppsScript(appsScriptUrl, payload);
    if (result.sent) return result;
    if (diag) diagnostics.push(diag);
  }

  const baseSmtp = getSmtpConfig();
  if (baseSmtp) {
    const ports = baseSmtp.port === 587 ? [587, 465] : [baseSmtp.port, 587];
    for (const port of ports) {
      const smtpCfg = getSmtpConfig(port);
      if (!smtpCfg) continue;
      try {
        const transporter = createSmtpTransporter(smtpCfg);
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
        const diag = extractSmtpErrorDiagnostic(err, port);
        diagnostics.push(diag);
        console.warn(`[mailer] SMTP:${port} failed (${diag.code || 'UNKNOWN'} / ${diag.responseCode || '-'} / ${diag.command || '-'}): ${diag.message}`);
        const retryable = ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ENETUNREACH'].includes(String(diag.code || ''));
        if (!retryable) break;
      }
    }
  }

  if (diagnostics.length > 0) {
    const summary = diagnostics
      .map((d) => `${d.provider}[code=${d.code || 'N/A'},resp=${d.responseCode ?? 'N/A'},cmd=${d.command || 'N/A'}]`)
      .join(' | ');
    void recordSystemError({
      source: 'SERVER',
      level: 'ERROR',
      message: `Mail delivery failed: ${summary}`,
      stackTrace: JSON.stringify(diagnostics, null, 2),
      route: '/internal/mailer',
    }).catch(() => {});

    return {
      sent: false,
      mode: 'failed',
      code: 'EMAIL_DELIVERY_FAILED',
      error: summary,
      diagnostics,
    };
  }

  console.warn('[mailer] No mail transport configured on server');
  void recordSystemError({
    source: 'SERVER',
    level: 'WARN',
    message: 'Mail delivery unconfigured: missing RESEND_API_KEY, BREVO_API_KEY, APPS_SCRIPT_MAIL_URL, and SMTP credentials.',
    route: '/internal/mailer',
  }).catch(() => {});

  return {
    sent: false,
    mode: 'unconfigured',
    code: 'EMAIL_SERVICE_UNCONFIGURED',
    error: 'Máy chủ chưa cấu hình dịch vụ gửi email (HTTPS API hoặc SMTP).',
  };
}
