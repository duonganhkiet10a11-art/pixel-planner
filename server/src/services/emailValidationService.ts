import dns from 'node:dns/promises';

const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  '20minutemail.com',
  'anonbox.net',
  'burnermail.io',
  'dispostable.com',
  'dropmail.me',
  'emailondeck.com',
  'fakeinbox.com',
  'fakemailgenerator.com',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'harakirimail.com',
  'incognitomail.org',
  'inboxbear.com',
  'jetable.org',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailinator.net',
  'mailnesia.com',
  'mintemail.com',
  'mohmal.com',
  'mytemp.email',
  'nowmymail.com',
  'sharklasers.com',
  'spam4.me',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempmail.com',
  'tempmail.dev',
  'tempmail.net',
  'tempmailo.com',
  'tempr.email',
  'throwawaymail.com',
  'tmpmail.net',
  'tmpmail.org',
  'trashmail.com',
  'trashmail.de',
  'trashmail.net',
  'trashmail.ws',
  'wegwerfmail.de',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
]);

export interface EmailDomainValidationResult {
  valid: boolean;
  code?: 'ERR_EMAIL_INVALID' | 'ERR_DISPOSABLE_EMAIL' | 'ERR_INVALID_EMAIL_MX';
  reason?: string;
  mxFallback?: boolean;
}

const MX_TIMEOUT_MS = 2800;

async function resolveMxWithTimeout(domain: string) {
  let timer: NodeJS.Timeout | undefined;
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('MX_TIMEOUT'), { code: 'ETIMEOUT' })), MX_TIMEOUT_MS);
      }),
    ]);
    return records;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Validate email format, reject disposable providers, and check DNS MX records with safe timeout fallback. */
export async function validateDeliverableEmail(rawEmail: string): Promise<EmailDomainValidationResult> {
  const email = rawEmail.trim().toLowerCase();
  const atIdx = email.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === email.length - 1) {
    return { valid: false, code: 'ERR_EMAIL_INVALID', reason: 'Định dạng địa chỉ email không hợp lệ.' };
  }

  const domain = email.slice(atIdx + 1);
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    return { valid: false, code: 'ERR_EMAIL_INVALID', reason: 'Tên miền email không hợp lệ.' };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      valid: false,
      code: 'ERR_DISPOSABLE_EMAIL',
      reason: 'Không chấp nhận địa chỉ email rác dùng một lần (disposable email). Vui lòng dùng email chính thức.',
    };
  }

  try {
    const mxRecords = await resolveMxWithTimeout(domain);
    const hasValidHost = Array.isArray(mxRecords) && mxRecords.some((r) => Boolean(r?.exchange && r.exchange !== '.'));
    if (!hasValidHost) {
      return {
        valid: false,
        code: 'ERR_INVALID_EMAIL_MX',
        reason: 'Tên miền email chưa cấu hình máy chủ nhận thư (MX). Vui lòng kiểm tra lại.',
      };
    }
    return { valid: true };
  } catch (err) {
    const code = String((err as { code?: unknown } | null)?.code || '');
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      return {
        valid: false,
        code: 'ERR_INVALID_EMAIL_MX',
        reason: `Tên miền "${domain}" không tồn tại hoặc không có bản ghi MX nhận thư.`,
      };
    }
    // Graceful fallback on transient network/DNS timeout so server availability is never blocked.
    return { valid: true, mxFallback: true };
  }
}
