import crypto from 'node:crypto';
import { prisma } from '../lib/prisma';
import { validateDeliverableEmail } from './emailValidationService';
import { buildOtpEmailHtml, getOtpEmailSubject, type EmailLanguage } from './emailTemplates';
import { sendEmailSafely } from './mailerService';

export type OtpPurpose = 'register' | 'reset';

export class AuthOtpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;
  constructor(status: number, code: string, message: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const OTP_TTL_MS = 10 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_OTP_ATTEMPTS = 5;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const [salt, expected] = storedHash.split(':');
  if (!salt || !expected) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hashOtpCode(email: string, purpose: OtpPurpose, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`${email.toLowerCase()}:${purpose}:${code.trim()}`)
    .digest('hex');
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1_000_000));
}

async function issueAndSendOtp(email: string, fullName: string, purpose: OtpPurpose, language: EmailLanguage = 'vi') {
  const latest = await prisma.emailOtpCode.findFirst({
    where: { email, purpose },
    orderBy: { createdAt: 'desc' },
  });
  if (latest) {
    const elapsedMs = Date.now() - latest.createdAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new AuthOtpError(429, 'ERR_OTP_COOLDOWN', `Vui lòng đợi ${waitSec} giây trước khi gửi lại mã OTP.`, waitSec);
    }
  }

  await prisma.emailOtpCode.updateMany({
    where: { email, purpose, usedAt: null },
    data: { usedAt: new Date() },
  });

  const otpCode = generateSixDigitOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const createdOtp = await prisma.emailOtpCode.create({
    data: {
      email,
      purpose,
      codeHash: hashOtpCode(email, purpose, otpCode),
      expiresAt,
    },
  });

  const html = buildOtpEmailHtml({ fullName, email, otpCode, purpose, expiresMinutes: 10, language });
  const subject = getOtpEmailSubject(purpose, otpCode, language);

  const mailResult = await sendEmailSafely({
    to: email,
    subject,
    html,
    text: `OTP: ${otpCode} (10m).`,
  });

  if (!mailResult.sent) {
    await prisma.emailOtpCode.delete({ where: { id: createdOtp.id } }).catch(() => {});
    if (mailResult.code === 'EMAIL_SERVICE_UNCONFIGURED') {
      throw new AuthOtpError(
        503,
        'EMAIL_SERVICE_UNCONFIGURED',
        'Máy chủ chưa cấu hình dịch vụ gửi Email OTP (RESEND_API_KEY / BREVO_API_KEY / SMTP_USER + SMTP_PASS trên Render). Bạn có thể đăng nhập nhanh bằng Google ở nút phía trên.'
      );
    }
    throw new AuthOtpError(
      502,
      'EMAIL_DELIVERY_FAILED',
      `Không thể gửi mã OTP tới email lúc này (${mailResult.error || 'Lỗi kết nối máy chủ thư'}). Vui lòng kiểm tra biến môi trường trên Render hoặc dùng nút Đăng nhập với Google.`
    );
  }

  return { expiresInSeconds: 600, cooldownSeconds: 60, mailMode: mailResult.mode };
}

export async function registerEmailAccount(params: { fullName: string; email: string; password: string; language?: EmailLanguage }) {
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();
  const language: EmailLanguage = params.language ?? 'vi';

  const domainCheck = await validateDeliverableEmail(email);
  if (!domainCheck.valid) {
    throw new AuthOtpError(400, domainCheck.code || 'ERR_INVALID_EMAIL_MX', domainCheck.reason || 'Email không hợp lệ hoặc không có bản ghi MX.');
  }

  const existing = await prisma.emailAuthAccount.findUnique({ where: { email } });
  if (existing && existing.isVerified) {
    throw new AuthOtpError(409, 'ERR_EMAIL_EXISTS', 'Email này đã được đăng ký và kích hoạt trước đó.');
  }

  const passwordHash = hashPassword(params.password);
  await prisma.emailAuthAccount.upsert({
    where: { email },
    update: { fullName, passwordHash, isVerified: false },
    create: { email, fullName, passwordHash, isVerified: false },
  });

  const sent = await issueAndSendOtp(email, fullName, 'register', language);
  return { requiresOtp: true, email, fullName, ...sent };
}

export async function verifyAccountOtp(params: { email: string; code: string }) {
  const email = params.email.trim().toLowerCase();
  const cleanCode = params.code.trim();

  const otpRow = await prisma.emailOtpCode.findFirst({
    where: { email, purpose: 'register', usedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!otpRow) {
    throw new AuthOtpError(400, 'OTP_NOT_FOUND', 'Không tìm thấy mã OTP đang hiệu lực. Vui lòng yêu cầu gửi lại mã.');
  }
  if (otpRow.expiresAt.getTime() < Date.now()) {
    throw new AuthOtpError(400, 'OTP_EXPIRED', 'Mã OTP đã hết hạn sau 10 phút. Vui lòng bấm gửi lại mã.');
  }
  if (otpRow.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AuthOtpError(429, 'OTP_LOCKED', 'Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã OTP mới.');
  }

  const matched = otpRow.codeHash === hashOtpCode(email, 'register', cleanCode);
  if (!matched) {
    await prisma.emailOtpCode.update({ where: { id: otpRow.id }, data: { attempts: { increment: 1 } } });
    throw new AuthOtpError(400, 'OTP_INVALID', 'Mã OTP 6 chữ số không chính xác. Vui lòng kiểm tra lại.');
  }

  await prisma.emailOtpCode.update({ where: { id: otpRow.id }, data: { usedAt: new Date() } });
  const account = await prisma.emailAuthAccount.update({
    where: { email },
    data: { isVerified: true },
  });

  return { verified: true, email: account.email, fullName: account.fullName };
}

export async function resendEmailOtp(params: { email: string; purpose: OtpPurpose; language?: EmailLanguage }) {
  const email = params.email.trim().toLowerCase();
  const domainCheck = await validateDeliverableEmail(email);
  if (!domainCheck.valid) {
    throw new AuthOtpError(400, domainCheck.code || 'ERR_INVALID_EMAIL_MX', domainCheck.reason || 'Tên miền email không hợp lệ.');
  }

  const account = await prisma.emailAuthAccount.findUnique({ where: { email } });
  if (!account) {
    throw new AuthOtpError(404, 'ACCOUNT_NOT_FOUND', 'Không tìm thấy tài khoản với email này.');
  }
  const sent = await issueAndSendOtp(email, account.fullName, params.purpose, params.language ?? 'vi');
  return { sent: true, email, ...sent };
}

export async function precheckEmailLogin(params: { email: string }) {
  const email = params.email.trim().toLowerCase();
  const account = await prisma.emailAuthAccount.findUnique({ where: { email } });
  if (account && !account.isVerified) {
    throw new AuthOtpError(403, 'EMAIL_NOT_VERIFIED', 'Tài khoản chưa kích hoạt mã OTP qua Email. Vui lòng nhập mã OTP 6 số.');
  }
  return { eligible: true };
}

export async function requestPasswordResetOtp(params: { email: string; language?: EmailLanguage }) {
  const email = params.email.trim().toLowerCase();
  const domainCheck = await validateDeliverableEmail(email);
  if (!domainCheck.valid) {
    throw new AuthOtpError(400, domainCheck.code || 'ERR_INVALID_EMAIL_MX', domainCheck.reason || 'Email không hợp lệ.');
  }

  const account = await prisma.emailAuthAccount.findUnique({ where: { email } });
  if (!account) {
    await prisma.emailAuthAccount.create({
      data: {
        email,
        fullName: email.split('@')[0] || 'Bạn',
        passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
        isVerified: true,
      },
    });
  }
  const displayName = account?.fullName || email.split('@')[0] || 'Bạn';
  const sent = await issueAndSendOtp(email, displayName, 'reset', params.language ?? 'vi');
  return { sent: true, email, ...sent };
}

export async function resetPasswordWithOtp(params: { email: string; code: string; newPassword: string }) {
  const email = params.email.trim().toLowerCase();
  const cleanCode = params.code.trim();

  const otpRow = await prisma.emailOtpCode.findFirst({
    where: { email, purpose: 'reset', usedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!otpRow) {
    throw new AuthOtpError(400, 'OTP_NOT_FOUND', 'Không tìm thấy mã OTP đặt lại mật khẩu.');
  }
  if (otpRow.expiresAt.getTime() < Date.now()) {
    throw new AuthOtpError(400, 'OTP_EXPIRED', 'Mã OTP đã hết hạn. Vui lòng gửi lại mã.');
  }
  if (otpRow.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AuthOtpError(429, 'OTP_LOCKED', 'Đã nhập sai quá 5 lần. Vui lòng yêu cầu mã OTP mới.');
  }

  const matched = otpRow.codeHash === hashOtpCode(email, 'reset', cleanCode);
  if (!matched) {
    await prisma.emailOtpCode.update({ where: { id: otpRow.id }, data: { attempts: { increment: 1 } } });
    throw new AuthOtpError(400, 'OTP_INVALID', 'Mã OTP 6 chữ số không chính xác.');
  }

  await prisma.emailOtpCode.update({ where: { id: otpRow.id }, data: { usedAt: new Date() } });
  await prisma.emailAuthAccount.update({
    where: { email },
    data: { passwordHash: hashPassword(params.newPassword), isVerified: true },
  });

  return { reset: true, email };
}
