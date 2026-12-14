import crypto from 'node:crypto';
import { prisma, getVietnamToday } from '../lib/prisma';
import { buildPlanUpgradeEmailHtml, buildPlanUpgradeEmailText } from './billingEmailTemplate';
import { buildOtpEmailHtml, buildOtpEmailText, getOtpEmailSubject, type EmailLanguage } from './emailTemplates';
import { validateDeliverableEmail } from './emailValidationService';
import { sendEmailSafely } from './mailerService';
import { getBillingSummary, PLAN_CATALOG } from './subscriptionService';

const OTP_TTL_MS = 10 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_OTP_ATTEMPTS = 5;
const STUDENT_DURATION_DAYS = 180;

const EXPLICIT_ACADEMIC_DOMAINS = new Set([
  'fpt.edu.vn',
  'gm.uit.edu.vn',
  'hcmut.edu.vn',
  'student.hcmus.edu.vn',
  'ueh.edu.vn',
  'tdtu.edu.vn',
  'vlu.edu.vn',
  'ftu.edu.vn',
  'neu.edu.vn',
  'hust.edu.vn',
  'vnu.edu.vn',
]);

export class StudentOfferError extends Error {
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

export function isAcademicStudentEmail(rawEmail?: string | null): boolean {
  if (!rawEmail) return false;
  const normalized = rawEmail.trim().toLowerCase();
  const atIdx = normalized.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === normalized.length - 1) return false;
  const domain = normalized.slice(atIdx + 1);
  if (EXPLICIT_ACADEMIC_DOMAINS.has(domain)) return true;
  return /(\.edu\.vn|\.edu|\.ac\.[a-z]{2})$/i.test(domain);
}

function hashStudentOtp(email: string, code: string): string {
  return crypto.createHash('sha256').update(`${email.toLowerCase()}:student:${code.trim()}`).digest('hex');
}

async function assertStudentNotClaimed(userId: string, candidateStudentEmail?: string | null) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user?.studentFreeClaimedAt || user?.isStudentVerified) {
    throw new StudentOfferError(
      409,
      'STUDENT_OFFER_ALREADY_CLAIMED',
      'Tài khoản của bạn đã nhận ưu đãi Sinh viên 6 tháng trước đó.'
    );
  }
  if (candidateStudentEmail) {
    const clean = candidateStudentEmail.trim().toLowerCase();
    const existingClaim = await prisma.user.findFirst({
      where: { studentEmail: clean, isStudentVerified: true },
      select: { id: true },
    });
    if (existingClaim) {
      throw new StudentOfferError(
        409,
        'STUDENT_EMAIL_ALREADY_USED',
        'Email sinh viên này đã được sử dụng để kích hoạt gói Pro 6 tháng cho tài khoản khác.'
      );
    }
  }
}

export async function sendStudentVerificationOtp(params: {
  userId: string;
  studentEmail: string;
  language?: EmailLanguage;
}) {
  const studentEmail = params.studentEmail.trim().toLowerCase();
  if (!isAcademicStudentEmail(studentEmail)) {
    throw new StudentOfferError(
      400,
      'INVALID_STUDENT_EMAIL',
      'Vui lòng nhập email trường học hợp lệ (.edu.vn, .edu hoặc .ac.*).'
    );
  }

  const domainCheck = await validateDeliverableEmail(studentEmail);
  if (!domainCheck.valid) {
    throw new StudentOfferError(400, domainCheck.code || 'ERR_INVALID_EMAIL_MX', domainCheck.reason || 'Email sinh viên không hợp lệ.');
  }

  await assertStudentNotClaimed(params.userId, studentEmail);

  const latest = await prisma.emailOtpCode.findFirst({
    where: { email: studentEmail, purpose: 'student' },
    orderBy: { createdAt: 'desc' },
  });
  if (latest) {
    const elapsedMs = Date.now() - latest.createdAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new StudentOfferError(429, 'ERR_OTP_COOLDOWN', `Vui lòng đợi ${waitSec} giây trước khi gửi lại mã OTP.`, waitSec);
    }
  }

  await prisma.emailOtpCode.updateMany({
    where: { email: studentEmail, purpose: 'student', usedAt: null },
    data: { usedAt: new Date() },
  });

  const otpCode = String(crypto.randomInt(100000, 1_000_000));
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);
  const createdOtp = await prisma.emailOtpCode.create({
    data: {
      email: studentEmail,
      purpose: 'student',
      codeHash: hashStudentOtp(studentEmail, otpCode),
      expiresAt,
    },
  });

  const lang = params.language ?? 'vi';
  const mailResult = await sendEmailSafely({
    to: studentEmail,
    subject: getOtpEmailSubject('student', otpCode, lang),
    html: buildOtpEmailHtml({
      fullName: studentEmail.split('@')[0] || 'Bạn',
      email: studentEmail,
      otpCode,
      purpose: 'student',
      expiresMinutes: 10,
      language: lang,
    }),
    text: buildOtpEmailText({
      fullName: studentEmail.split('@')[0] || 'Bạn',
      email: studentEmail,
      otpCode,
      purpose: 'student',
      expiresMinutes: 10,
      language: lang,
    }),
  });

  if (!mailResult.sent) {
    await prisma.emailOtpCode.delete({ where: { id: createdOtp.id } }).catch(() => {});
    throw new StudentOfferError(
      500,
      mailResult.code || 'EMAIL_DELIVERY_FAILED',
      mailResult.error || 'Không thể gửi mã OTP tới email trường học. Vui lòng thử lại.'
    );
  }

  return { sent: true, studentEmail, expiresInSeconds: 600, cooldownSeconds: 60 };
}

export async function claimStudentProOffer(params: {
  userId: string;
  verifiedAccountEmail: string;
  studentEmailInput?: string;
  otpCode?: string;
  language?: EmailLanguage;
}) {
  const accountEmail = params.verifiedAccountEmail.trim().toLowerCase();
  const isInstantAccountEdu = isAcademicStudentEmail(accountEmail);
  let targetStudentEmail = accountEmail;
  let verificationMethod = 'Instant Edu Domain';

  if (!isInstantAccountEdu) {
    const cleanStudentEmail = (params.studentEmailInput || '').trim().toLowerCase();
    const cleanOtp = (params.otpCode || '').trim();
    if (!isAcademicStudentEmail(cleanStudentEmail)) {
      throw new StudentOfferError(
        400,
        'INVALID_STUDENT_EMAIL',
        'Tài khoản hiện tại không phải email trường học. Vui lòng nhập email .edu.vn để xác minh OTP.'
      );
    }
    if (!/^\d{6}$/.test(cleanOtp)) {
      throw new StudentOfferError(400, 'OTP_REQUIRED', 'Vui lòng nhập đủ 6 chữ số mã xác minh từ email trường học.');
    }

    await assertStudentNotClaimed(params.userId, cleanStudentEmail);

    const record = await prisma.emailOtpCode.findFirst({
      where: { email: cleanStudentEmail, purpose: 'student', usedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) {
      throw new StudentOfferError(400, 'OTP_NOT_FOUND', 'Chưa có mã OTP hợp lệ cho email này. Vui lòng bấm gửi mã.');
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw new StudentOfferError(400, 'OTP_EXPIRED', 'Mã OTP đã hết hạn. Vui lòng gửi lại mã mới.');
    }
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      throw new StudentOfferError(429, 'OTP_MAX_ATTEMPTS', 'Bạn đã nhập sai quá nhiều lần. Vui lòng gửi mã OTP mới.');
    }

    const expected = Buffer.from(record.codeHash, 'hex');
    const actual = Buffer.from(hashStudentOtp(cleanStudentEmail, cleanOtp), 'hex');
    const matched = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    if (!matched) {
      await prisma.emailOtpCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
      throw new StudentOfferError(400, 'OTP_MISMATCH', 'Mã OTP chưa chính xác. Vui lòng kiểm tra lại hộp thư trường học.');
    }

    await prisma.emailOtpCode.update({ where: { id: record.id }, data: { usedAt: new Date() } });
    targetStudentEmail = cleanStudentEmail;
    verificationMethod = 'Edu OTP Verified';
  } else {
    await assertStudentNotClaimed(params.userId, targetStudentEmail);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + STUDENT_DURATION_DAYS * 24 * 60 * 60_000);
  const orderCode = `PPSTU${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const proDef = PLAN_CATALOG.PRO;

  await prisma.user.upsert({
    where: { id: params.userId },
    update: {
      email: accountEmail,
      plan: 'PRO',
      planCycle: 'STUDENT_6M',
      planExpiresAt: expiresAt,
      isStudentVerified: true,
      studentEmail: targetStudentEmail,
      studentFreeClaimedAt: now,
    },
    create: {
      id: params.userId,
      email: accountEmail,
      plan: 'PRO',
      planCycle: 'STUDENT_6M',
      planExpiresAt: expiresAt,
      isStudentVerified: true,
      studentEmail: targetStudentEmail,
      studentFreeClaimedAt: now,
      aiUsageDate: getVietnamToday(),
      aiUsageCount: 0,
    },
  });

  const timelineEvents = [
    { step: 'STUDENT_VERIFIED', at: nowIso, detail: `Xác thực sinh viên ${targetStudentEmail} (${verificationMethod})` },
    { step: 'PLAN_ACTIVATED', at: nowIso, detail: `Kích hoạt gói Pro Sinh viên 180 ngày đến ${expiresAt.toISOString().slice(0, 10)}` },
  ];

  await prisma.billingTransaction.create({
    data: {
      orderCode,
      userId: params.userId,
      userEmailSnapshot: accountEmail,
      plan: 'PRO',
      billingCycle: 'STUDENT_6M',
      planDurationDays: STUDENT_DURATION_DAYS,
      amountVnd: 0,
      paymentMethod: 'STUDENT_PASS',
      status: 'PAID',
      activatedBy: 'STUDENT_PASS',
      paidAt: now,
      expiresAt,
      timelineEvents: timelineEvents as unknown as object[],
    },
  });

  const lang = params.language ?? 'vi';
  const mailRes = await sendEmailSafely({
    to: accountEmail,
    subject: `[Pixel Planner] Chúc mừng kích hoạt gói Pro Sinh viên 6 tháng (${orderCode})`,
    html: buildPlanUpgradeEmailHtml({
      email: accountEmail,
      orderCode,
      planLabel: 'Pro Sinh viên (6 tháng)',
      cycleLabel: 'Student Pass · 180 ngày',
      amountVnd: 0,
      expiresAtIso: expiresAt.toISOString(),
      unlockedFeatures: proDef.unlockedLabelsVi,
      language: lang,
    }),
    text: buildPlanUpgradeEmailText({
      email: accountEmail,
      orderCode,
      planLabel: 'Pro Sinh viên (6 tháng)',
      cycleLabel: 'Student Pass · 180 ngày',
      amountVnd: 0,
      expiresAtIso: expiresAt.toISOString(),
      unlockedFeatures: proDef.unlockedLabelsVi,
      language: lang,
    }),
  }).catch(() => ({ sent: false }));

  return {
    receipt: {
      orderCode,
      plan: 'PRO' as const,
      planName: 'Pro (Sinh viên 6 tháng)',
      billingCycle: 'STUDENT_6M' as const,
      planDurationDays: STUDENT_DURATION_DAYS,
      amountVnd: 0,
      paymentMethod: 'STUDENT_PASS' as const,
      status: 'PAID',
      paidAt: nowIso,
      expiresAt: expiresAt.toISOString(),
      unlockedFeatures: proDef.unlockedLabelsVi,
      emailSent: mailRes.sent,
    },
    summary: await getBillingSummary(params.userId, accountEmail),
  };
}
