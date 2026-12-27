import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getVietnamToday, prisma } from '../lib/prisma';
import { createRateLimiter } from '../lib/rateLimit';
import { requireTurnstile } from '../lib/verifyTurnstile';
import { isEmailInAdminAllowlist } from '../middlewares/adminGuard';
import { getOrCreateBillingUser, normalizePlanTier } from '../services/subscriptionService';
import {
  AuthOtpError,
  precheckEmailLogin,
  registerEmailAccount,
  requestPasswordResetOtp,
  resendEmailOtp,
  resetPasswordWithOtp,
  verifyAccountOtp,
  verifyPasswordHash,
} from '../services/authOtpService';

export const authOtpRouter = Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 5,
  message: 'Bạn đã gửi quá 5 lượt xác thực trong 15 phút. Vui lòng đợi ít phút trước khi thử lại.',
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự.').max(80),
  email: z.string().trim().email('Định dạng email không hợp lệ.').max(160),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự.').max(128),
  language: z.enum(['vi', 'en', 'ja']).optional(),
  turnstileToken: z.string().trim().optional(),
  turnstileBypassReason: z.enum(['network_unreachable']).optional(),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ.').max(160),
  code: z.preprocess(
    (v) => String(v ?? '').replace(/\D/g, ''),
    z.string().regex(/^\d{6}$/, 'Mã OTP phải gồm đúng 6 chữ số.')
  ),
});

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ.').max(160),
  purpose: z.enum(['register', 'reset']).default('register'),
  language: z.enum(['vi', 'en', 'ja']).optional(),
});

const loginPrecheckSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ.').max(160),
  password: z.string().min(1).max(128).optional(),
  turnstileToken: z.string().trim().optional(),
  turnstileBypassReason: z.enum(['network_unreachable']).optional(),
});

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ.').max(160),
  language: z.enum(['vi', 'en', 'ja']).optional(),
  turnstileToken: z.string().trim().optional(),
  turnstileBypassReason: z.enum(['network_unreachable']).optional(),
});

const resetSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ.').max(160),
  code: z.preprocess(
    (v) => String(v ?? '').replace(/\D/g, ''),
    z.string().regex(/^\d{6}$/, 'Mã OTP phải gồm đúng 6 chữ số.')
  ),
  newPassword: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự.').max(128),
});

const emailPrefSchema = z.object({
  releaseEmailsOptIn: z.boolean(),
});

function handleOtpError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof AuthOtpError) {
    if (err.retryAfterSeconds) res.setHeader('Retry-After', String(err.retryAfterSeconds));
    res.status(err.status).json({
      error: err.message,
      code: err.code,
      requiresOtp: err.code === 'EMAIL_NOT_VERIFIED',
      retryAfterSeconds: err.retryAfterSeconds,
    });
    return;
  }
  next(err);
}

// GET /api/auth/me — Returns verified session identity & server-checked Zero-Trust isAdmin flag (no-store)
authOtpRouter.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Vary', 'Authorization');

    if (!req.verifiedUid) {
      res.json({
        authenticated: false,
        uid: null,
        email: null,
        isAdmin: false,
        plan: 'FREE',
        planCycle: null,
        planExpiresAt: null,
        isStudentVerified: false,
        focusStreak: 0,
        lastCheckinDate: null,
        dailyEnergyLevel: null,
      });
      return;
    }

    const email = req.verifiedEmail ? req.verifiedEmail.trim().toLowerCase() : null;
    const dbUser = await getOrCreateBillingUser(req.verifiedUid, email);

    const canonicalEmail = dbUser.email ? dbUser.email.trim().toLowerCase() : null;
    const isAdmin = Boolean(canonicalEmail && email && canonicalEmail === email && isEmailInAdminAllowlist(canonicalEmail));
    const effectivePlan = normalizePlanTier(dbUser.plan);

    res.json({
      authenticated: true,
      uid: dbUser.id,
      email: canonicalEmail,
      isAdmin,
      plan: effectivePlan,
      planCycle: dbUser.planCycle,
      planExpiresAt: dbUser.planExpiresAt ? dbUser.planExpiresAt.toISOString() : null,
      isStudentVerified: Boolean(dbUser.isStudentVerified),
      focusStreak: dbUser.focusStreak ?? 0,
      lastCheckinDate: dbUser.lastCheckinDate ?? null,
      dailyEnergyLevel: dbUser.dailyEnergyLevel ?? null,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/register — Turnstile + Rate Limit 5/15m + MX/Disposable check + OTP Email
authOtpRouter.post('/register', authLimiter, requireTurnstile, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = registerSchema.parse(req.body ?? {});
    const out = await registerEmailAccount(parsed);
    res.status(201).json(out);
  } catch (err) {
    handleOtpError(err, res, next);
  }
});

// POST /api/auth/verify-otp
authOtpRouter.post('/verify-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = verifyOtpSchema.parse(req.body ?? {});
    const out = await verifyAccountOtp(parsed);
    res.json(out);
  } catch (err) {
    handleOtpError(err, res, next);
  }
});

// POST /api/auth/resend-otp
authOtpRouter.post('/resend-otp', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = resendSchema.parse(req.body ?? {});
    const out = await resendEmailOtp(parsed);
    res.json(out);
  } catch (err) {
    handleOtpError(err, res, next);
  }
});

// POST /api/auth/login-precheck — Turnstile + Unverified OTP gate
authOtpRouter.post('/login-precheck', requireTurnstile, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = loginPrecheckSchema.parse(req.body ?? {});
    await precheckEmailLogin({ email: parsed.email });
    let passwordMatchesLocalReset: boolean | undefined;
    if (parsed.password) {
      const account = await prisma.emailAuthAccount.findUnique({ where: { email: parsed.email.toLowerCase() } });
      if (account?.passwordHash) {
        passwordMatchesLocalReset = verifyPasswordHash(parsed.password, account.passwordHash);
      }
    }
    res.json({ eligible: true, passwordMatchesLocalReset });
  } catch (err) {
    handleOtpError(err, res, next);
  }
});

// POST /api/auth/forgot-password — Turnstile + Rate Limit 5/15m + 6-digit OTP Email
authOtpRouter.post('/forgot-password', authLimiter, requireTurnstile, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = forgotSchema.parse(req.body ?? {});
    const out = await requestPasswordResetOtp(parsed);
    res.json(out);
  } catch (err) {
    handleOtpError(err, res, next);
  }
});

// POST /api/auth/reset-password — Verify 6-digit OTP & set new password hash
authOtpRouter.post('/reset-password', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = resetSchema.parse(req.body ?? {});
    const out = await resetPasswordWithOtp(parsed);
    res.json(out);
  } catch (err) {
    handleOtpError(err, res, next);
  }
});

// GET & PATCH /api/auth/email-preferences — User opt-in/out for release digest emails
authOtpRouter.get('/email-preferences', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = (req.verifiedEmail || '').trim().toLowerCase();
    if (!email) {
      res.json({ releaseEmailsOptIn: true, email: null });
      return;
    }
    const row = await prisma.emailAuthAccount.findUnique({
      where: { email },
      select: { releaseEmailsOptIn: true, email: true },
    });
    res.json({ releaseEmailsOptIn: row?.releaseEmailsOptIn ?? true, email });
  } catch (err) {
    next(err);
  }
});

authOtpRouter.patch('/email-preferences', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.verifiedUid || !req.verifiedEmail) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để cập nhật tùy chọn nhận email.' });
      return;
    }
    const email = req.verifiedEmail.trim().toLowerCase();
    const { releaseEmailsOptIn } = emailPrefSchema.parse(req.body ?? {});
    await prisma.emailAuthAccount.upsert({
      where: { email },
      update: { releaseEmailsOptIn, firebaseUid: req.verifiedUid },
      create: {
        email,
        fullName: email.split('@')[0] || 'Bạn',
        passwordHash: '',
        firebaseUid: req.verifiedUid,
        isVerified: true,
        releaseEmailsOptIn,
      },
    });
    res.json({ ok: true, releaseEmailsOptIn });
  } catch (err) {
    next(err);
  }
});
