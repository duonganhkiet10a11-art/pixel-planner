import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma, getVietnamToday } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';
import { timingSafeStringEqual } from '../lib/security';
import { assertReportExportAllowed, PlanGuardError } from '../middlewares/planGuard';
import { recordSystemError } from '../services/errorLogService';
import {
  claimStudentProOffer,
  sendStudentVerificationOtp,
  StudentOfferError,
} from '../services/studentOfferService';
import {
  confirmCheckoutOrder,
  createCheckoutOrder,
  getBillingSummary,
  listBillingHistory,
  processSepayWebhook,
  resolveBillingUserId,
  type SepayWebhookPayload,
} from '../services/subscriptionService';

export const billingRouter = Router();

function requireBillingAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.verifiedUid || !req.verifiedEmail) {
    res.status(401).json({
      code: 'AUTH_REQUIRED_FOR_BILLING',
      error: 'Vui lòng đăng nhập tài khoản để đảm bảo quyền lợi gói dịch vụ được gắn chính xác vào hồ sơ của bạn.',
    });
    return;
  }
  next();
}

const studentSendOtpSchema = z.object({
  studentEmail: z.string().trim().email('Định dạng email sinh viên không hợp lệ.').max(160),
  language: z.enum(['vi', 'en', 'ja']).optional(),
});

const studentClaimSchema = z.object({
  studentEmail: z.string().trim().email().max(160).optional(),
  otpCode: z.string().trim().max(10).optional(),
  language: z.enum(['vi', 'en', 'ja']).optional(),
});

const checkoutSchema = z.object({
  plan: z.enum(['PRO', 'ULTRA_PRO']),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']),
  paymentMethod: z.enum(['VIETQR', 'DEMO_INSTANT']).default('DEMO_INSTANT'),
});

// GET /api/billing/plans
billingRouter.get('/plans', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Vary', 'Authorization');
    const userId = resolveBillingUserId(req);
    const summary = await getBillingSummary(userId, req.verifiedEmail);
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/checkout — Strict authenticated account required
billingRouter.post('/checkout', requireBillingAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = checkoutSchema.parse(req.body ?? {});
    const userId = req.verifiedUid!;
    const created = await createCheckoutOrder({
      userId,
      email: req.verifiedEmail,
      plan: parsed.plan,
      billingCycle: parsed.billingCycle,
      paymentMethod: parsed.paymentMethod,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/confirm/:orderCode — Strict authenticated account required
billingRouter.post('/confirm/:orderCode', requireBillingAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.verifiedUid!;
    const orderCode = String(req.params.orderCode || '').trim();
    const result = await confirmCheckoutOrder({
      userId,
      orderCode,
      email: req.verifiedEmail,
    });
    if (!result) {
      res.status(404).json({ error: 'Không tìm thấy đơn thanh toán hợp lệ.' });
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/billing/student-send-otp — Send 6-digit OTP to .edu.vn / .edu student email
billingRouter.post('/student-send-otp', requireBillingAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = studentSendOtpSchema.parse(req.body ?? {});
    const out = await sendStudentVerificationOtp({
      userId: req.verifiedUid!,
      studentEmail: parsed.studentEmail,
      language: parsed.language,
    });
    res.json(out);
  } catch (err) {
    if (err instanceof StudentOfferError) {
      if (err.retryAfterSeconds) res.setHeader('Retry-After', String(err.retryAfterSeconds));
      res.status(err.status).json({ code: err.code, error: err.message, retryAfterSeconds: err.retryAfterSeconds });
      return;
    }
    next(err);
  }
});

// POST /api/billing/student-claim — Claim free 6-month Student Pro Pass (instant .edu or verified OTP)
billingRouter.post('/student-claim', requireBillingAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = studentClaimSchema.parse(req.body ?? {});
    const result = await claimStudentProOffer({
      userId: req.verifiedUid!,
      verifiedAccountEmail: req.verifiedEmail!,
      studentEmailInput: parsed.studentEmail,
      otpCode: parsed.otpCode,
      language: parsed.language,
    });
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof StudentOfferError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    next(err);
  }
});

// GET /api/billing/history — Strict authenticated account required
billingRouter.get('/history', requireBillingAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.verifiedUid!;
    const transactions = await listBillingHistory(userId);
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

// GET /api/billing/export-report — Ultra Pro progress report (CSV)
billingRouter.get('/export-report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await assertReportExportAllowed(req);
    const ownerUid = resolveOwnerUid(req);
    const tasks = await prisma.task.findMany({
      where: { ownerUid },
      orderBy: [{ dueDate: 'asc' }, { dueTime: 'asc' }],
    });
    const header = 'Date,Time,Title,Category,Priority,Status';
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = tasks.map((t) =>
      [
        t.dueDate,
        t.dueTime || '--:--',
        escapeCsv(t.title),
        t.category,
        t.priority,
        t.isCompleted ? 'DONE' : 'PENDING',
      ].join(',')
    );
    const csv = `\uFEFF${[header, ...rows].join('\n')}`;
    const today = getVietnamToday();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="pixel-planner-report-${today}.csv"`);
    res.send(csv);
  } catch (err) {
    if (err instanceof PlanGuardError) {
      res.status(err.status).json({ code: err.code, requiredPlan: err.requiredPlan, error: err.message });
      return;
    }
    next(err);
  }
});

// POST /api/billing/sepay-webhook — Production SePay bank transfer webhook with Apikey auth & idempotency
billingRouter.post('/sepay-webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const configuredKey = String(process.env.SEPAY_API_KEY || '').trim();
    if (!configuredKey) {
      res.status(503).json({ error: 'SEPAY_API_KEY_NOT_CONFIGURED' });
      return;
    }

    const authHeader = String(req.headers.authorization || '').trim();
    const match = authHeader.match(/^Apikey\s+(.+)$/i);
    if (!match || !timingSafeStringEqual(match[1].trim(), configuredKey)) {
      void recordSystemError({
        source: 'SECURITY',
        level: 'WARN',
        message: 'SePay webhook rejected due to invalid Apikey',
        route: req.originalUrl,
      }).catch(() => {});
      res.status(401).json({ error: 'INVALID_SEPAY_APIKEY' });
      return;
    }

    const payload = (req.body ?? {}) as SepayWebhookPayload;
    const outcome = await processSepayWebhook(payload);
    if (!outcome.success && outcome.reason === 'ORDER_CODE_NOT_FOUND') {
      void recordSystemError({
        source: 'SERVER',
        level: 'WARN',
        message: `SePay transfer missing orderCode (ref=${payload.referenceCode || payload.id || 'N/A'}, amount=${payload.transferAmount || 0})`,
        route: req.originalUrl,
      }).catch(() => {});
    }
    res.json(outcome);
  } catch (err) {
    next(err);
  }
});
