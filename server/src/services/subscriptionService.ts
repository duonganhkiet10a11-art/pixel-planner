import crypto from 'node:crypto';
import type { Request } from 'express';
import { getVietnamToday, prisma } from '../lib/prisma';
import { LOCAL_GUEST_UID } from '../lib/requestAuth';
import { buildPlanUpgradeEmailHtml, buildPlanUpgradeEmailText } from './billingEmailTemplate';
import { sendEmailSafely } from './mailerService';

export type PlanTier = 'FREE' | 'PRO' | 'ULTRA_PRO';
export type BillingCycle = 'MONTHLY' | 'YEARLY' | 'STUDENT_6M';
export type PaymentMethod = 'VIETQR' | 'DEMO_INSTANT' | 'STUDENT_PASS' | 'SEPAY' | 'ADMIN_MANUAL';

export interface PlanEntitlements {
  dailyAiLimit: number | null;
  aiModelTier: 'standard' | 'pro' | 'ultra_deep';
  maxActiveTasks: number | null;
  canWebScan: boolean;
  canMultiDayAutoSchedule: boolean;
  canAdvancedAnalytics: boolean;
  canExportReport: boolean;
  maxDevices: number | null;
}

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  badge: string | null;
  monthlyVnd: number;
  yearlyVnd: number;
  entitlements: PlanEntitlements;
  unlockedLabelsVi: string[];
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  FREE: {
    id: 'FREE',
    name: 'Free',
    badge: null,
    monthlyVnd: 0,
    yearlyVnd: 0,
    entitlements: {
      dailyAiLimit: 15,
      aiModelTier: 'standard',
      maxActiveTasks: 30,
      canWebScan: false,
      canMultiDayAutoSchedule: false,
      canAdvancedAnalytics: false,
      canExportReport: false,
      maxDevices: 1,
    },
    unlockedLabelsVi: [
      '15 lượt hỏi Pixel AI / ngày (tốc độ tiêu chuẩn)',
      'Tối đa 30 công việc đang hoạt động',
      'Hỗ trợ Ca Ngày / Ca Đêm cơ bản trên 1 thiết bị',
    ],
  },
  PRO: {
    id: 'PRO',
    name: 'Pro',
    badge: 'Phổ biến nhất',
    monthlyVnd: 79000,
    yearlyVnd: 690000,
    entitlements: {
      dailyAiLimit: 150,
      aiModelTier: 'pro',
      maxActiveTasks: null,
      canWebScan: true,
      canMultiDayAutoSchedule: false,
      canAdvancedAnalytics: true,
      canExportReport: false,
      maxDevices: 3,
    },
    unlockedLabelsVi: [
      '150 lượt hỏi Pixel AI / ngày với tốc độ ưu tiên',
      'Không giới hạn công việc & nhắc nhở thông minh',
      'Mở khóa Quét web (/quetweb) & tóm tắt URL thành việc',
      'Báo cáo hiệu suất tuần & đồng bộ tối đa 3 thiết bị (Web + Windows .exe)',
    ],
  },
  ULTRA_PRO: {
    id: 'ULTRA_PRO',
    name: 'Ultra Pro',
    badge: 'Toàn năng',
    monthlyVnd: 169000,
    yearlyVnd: 1490000,
    entitlements: {
      dailyAiLimit: null,
      aiModelTier: 'ultra_deep',
      maxActiveTasks: null,
      canWebScan: true,
      canMultiDayAutoSchedule: true,
      canAdvancedAnalytics: true,
      canExportReport: true,
      maxDevices: null,
    },
    unlockedLabelsVi: [
      'Không giới hạn lượt hỏi Pixel AI & chế độ suy luận sâu Deep Reasoning',
      'Trợ lý tự động xếp lịch thông minh đa ngày theo quỹ giờ trống',
      'Xuất báo cáo tiến độ PDF/CSV & phân tích xu hướng tháng',
      'Đồng bộ đa thiết bị không giới hạn + Huy hiệu Ultra Pro',
    ],
  },
};

export function normalizePlanTier(raw?: string | null): PlanTier {
  if (raw === 'PRO' || raw === 'ULTRA_PRO') return raw;
  return 'FREE';
}

export function resolveBillingUserId(req: Request): string {
  if (req.verifiedUid) return req.verifiedUid;
  const rawSid = req.headers['x-device-session-id'];
  const sid = typeof rawSid === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(rawSid) ? rawSid : null;
  return sid ? `guest:${sid}` : LOCAL_GUEST_UID;
}

export async function getOrCreateBillingUser(userId: string, email?: string | null) {
  const today = getVietnamToday();
  const normalizedEmail = email ? email.trim().toLowerCase() : null;
  let user = await prisma.user.upsert({
    where: { id: userId },
    update: normalizedEmail ? { email: normalizedEmail } : {},
    create: {
      id: userId,
      email: normalizedEmail,
      plan: 'FREE',
      aiUsageDate: today,
      aiUsageCount: 0,
    },
  });

  const now = new Date();
  const isExpired =
    user.plan !== 'FREE' &&
    user.planExpiresAt !== null &&
    user.planExpiresAt.getTime() < now.getTime();
  const needsUsageReset = user.aiUsageDate !== today;

  // Self-heal plan if user has a valid active PAID transaction that hasn't expired
  let recoveredPlanData: { plan: PlanTier; planCycle: string; planExpiresAt: Date | null } | null = null;
  if ((user.plan === 'FREE' || isExpired) && userId !== LOCAL_GUEST_UID && !userId.startsWith('guest:')) {
    const activePaidTx = await prisma.billingTransaction.findFirst({
      where: {
        status: 'PAID',
        OR: [{ userId }, ...(normalizedEmail ? [{ userEmailSnapshot: normalizedEmail }] : [])],
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
      },
      orderBy: { paidAt: 'desc' },
    });
    if (activePaidTx) {
      const txPlan = normalizePlanTier(activePaidTx.plan);
      if (txPlan !== 'FREE') {
        recoveredPlanData = {
          plan: txPlan,
          planCycle: activePaidTx.billingCycle,
          planExpiresAt: activePaidTx.expiresAt,
        };
      }
    }
  }

  if (recoveredPlanData || isExpired || needsUsageReset) {
    user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(recoveredPlanData
          ? {
              plan: recoveredPlanData.plan,
              planCycle: recoveredPlanData.planCycle,
              planExpiresAt: recoveredPlanData.planExpiresAt,
            }
          : isExpired
            ? { plan: 'FREE', planCycle: null, planExpiresAt: null }
            : {}),
        ...(needsUsageReset ? { aiUsageDate: today, aiUsageCount: 0 } : {}),
      },
    });
  }

  return user;
}

export function getEffectiveEntitlements(plan: PlanTier): PlanEntitlements {
  return PLAN_CATALOG[plan].entitlements;
}

export async function getBillingSummary(userId: string, email?: string | null) {
  const user = await getOrCreateBillingUser(userId, email);
  const currentPlan = normalizePlanTier(user.plan);
  const entitlements = getEffectiveEntitlements(currentPlan);

  return {
    currentPlan,
    planCycle: user.planCycle as BillingCycle | null,
    planExpiresAt: user.planExpiresAt ? user.planExpiresAt.toISOString() : null,
    isStudentVerified: Boolean(user.isStudentVerified),
    studentEmail: user.studentEmail ?? null,
    studentFreeClaimedAt: user.studentFreeClaimedAt ? user.studentFreeClaimedAt.toISOString() : null,
    usedToday: user.aiUsageCount,
    dailyAiLimit: entitlements.dailyAiLimit,
    entitlements,
    plans: [PLAN_CATALOG.FREE, PLAN_CATALOG.PRO, PLAN_CATALOG.ULTRA_PRO],
  };
}

export async function incrementDailyAiUsage(userId: string, email?: string | null): Promise<number> {
  const today = getVietnamToday();
  const user = await getOrCreateBillingUser(userId, email);
  const nextCount = user.aiUsageDate === today ? user.aiUsageCount + 1 : 1;
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { aiUsageDate: today, aiUsageCount: nextCount },
  });
  return updated.aiUsageCount;
}

function buildOrderCode(plan: PlanTier): string {
  const prefix = plan === 'ULTRA_PRO' ? 'PPULTRA' : 'PPPRO';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

export interface OrderTimelineEvent {
  step: string;
  at: string;
  detail: string;
}

export function parseTimelineEvents(raw: unknown): OrderTimelineEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is OrderTimelineEvent =>
      Boolean(item && typeof item === 'object' && 'step' in item && 'at' in item && 'detail' in item)
  );
}

export function appendTimelineEvents(existing: unknown, additions: OrderTimelineEvent[]): OrderTimelineEvent[] {
  return [...parseTimelineEvents(existing), ...additions];
}

export function buildVietQrPayload(orderCode: string, amountVnd: number) {
  const bankId = (process.env.VIETQR_BANK_ID || 'MB').trim();
  const accountNo = (process.env.VIETQR_ACCOUNT_NO || '0386853469').trim();
  const accountName = (process.env.VIETQR_ACCOUNT_NAME || 'DUONG ANH KIET').trim();
  const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-compact2.png?amount=${amountVnd}&addInfo=${encodeURIComponent(orderCode)}&accountName=${encodeURIComponent(accountName)}`;
  return { bankId, accountNo, accountName, qrUrl, transferContent: orderCode };
}

export async function createCheckoutOrder(params: {
  userId: string;
  email?: string | null;
  plan: Exclude<PlanTier, 'FREE'>;
  billingCycle: BillingCycle;
  paymentMethod: PaymentMethod;
}) {
  const userRow = await getOrCreateBillingUser(params.userId, params.email);
  const def = PLAN_CATALOG[params.plan];
  const amountVnd =
    params.billingCycle === 'STUDENT_6M'
      ? 0
      : params.billingCycle === 'YEARLY'
        ? def.yearlyVnd
        : def.monthlyVnd;
  const planDurationDays =
    params.billingCycle === 'STUDENT_6M' ? 180 : params.billingCycle === 'YEARLY' ? 365 : 30;
  const orderCode = buildOrderCode(params.plan);
  const nowIso = new Date().toISOString();
  const cycleLabel =
    params.billingCycle === 'STUDENT_6M'
      ? 'Sinh viên 6 tháng'
      : params.billingCycle === 'YEARLY'
        ? 'Theo năm'
        : 'Theo tháng';

  const tx = await prisma.billingTransaction.create({
    data: {
      orderCode,
      userId: params.userId,
      userEmailSnapshot: params.email ?? userRow.email ?? null,
      plan: params.plan,
      billingCycle: params.billingCycle,
      planDurationDays,
      amountVnd,
      paymentMethod: params.paymentMethod,
      status: 'PENDING',
      timelineEvents: [
        {
          step: 'ORDER_CREATED',
          at: nowIso,
          detail: `Khởi tạo đơn ${orderCode} (${def.name} · ${cycleLabel} · ${params.paymentMethod})`,
        },
      ],
    },
  });

  return {
    transaction: tx,
    planDefinition: def,
    vietqr: buildVietQrPayload(orderCode, amountVnd),
  };
}

export async function activateOrderTransaction(params: {
  orderCode: string;
  activatedBy: string;
  eventStep: string;
  eventDetail: string;
  emailOverride?: string | null;
  gatewayReference?: string | null;
  rawWebhookPayload?: Record<string, unknown> | null;
  adminNote?: string | null;
}) {
  const tx = await prisma.billingTransaction.findUnique({
    where: { orderCode: params.orderCode.trim() },
  });
  if (!tx) return null;

  const plan = normalizePlanTier(tx.plan);
  if (plan === 'FREE') return null;

  const now = new Date();
  const nowIso = now.toISOString();
  const durationDays =
    tx.planDurationDays > 0
      ? tx.planDurationDays
      : tx.billingCycle === 'STUDENT_6M'
        ? 180
        : tx.billingCycle === 'YEARLY'
          ? 365
          : 30;
  const expiresAt = tx.expiresAt ?? new Date(now.getTime() + durationDays * 24 * 60 * 60_000);
  const paidAt = tx.paidAt ?? now;
  const def = PLAN_CATALOG[plan];

  const userRow = await prisma.user.upsert({
    where: { id: tx.userId },
    update: {
      plan,
      planCycle: tx.billingCycle,
      planExpiresAt: expiresAt,
      ...(params.emailOverride ? { email: params.emailOverride } : {}),
    },
    create: {
      id: tx.userId,
      email: params.emailOverride ?? null,
      plan,
      planCycle: tx.billingCycle,
      planExpiresAt: expiresAt,
      aiUsageDate: getVietnamToday(),
      aiUsageCount: 0,
    },
  });

  const targetEmail = params.emailOverride || tx.userEmailSnapshot || userRow.email;
  let emailSent = false;
  if (targetEmail) {
    const cycleLabel =
      tx.billingCycle === 'STUDENT_6M'
        ? 'Sinh viên 6 tháng (180 ngày)'
        : tx.billingCycle === 'YEARLY'
          ? 'Theo năm'
          : 'Theo tháng';
    const mailRes = await sendEmailSafely({
      to: targetEmail,
      subject: `[Pixel Planner] Xác nhận nâng cấp gói ${def.name} (${tx.orderCode})`,
      html: buildPlanUpgradeEmailHtml({
        email: targetEmail,
        orderCode: tx.orderCode,
        planLabel: def.name,
        cycleLabel,
        amountVnd: tx.amountVnd,
        expiresAtIso: expiresAt.toISOString(),
        unlockedFeatures: def.unlockedLabelsVi,
      }),
      text: buildPlanUpgradeEmailText({
        email: targetEmail,
        orderCode: tx.orderCode,
        planLabel: def.name,
        cycleLabel,
        amountVnd: tx.amountVnd,
        expiresAtIso: expiresAt.toISOString(),
        unlockedFeatures: def.unlockedLabelsVi,
      }),
    }).catch(() => ({ sent: false }));
    emailSent = mailRes.sent;
  }

  const timelineEvents =
    tx.status === 'PAID'
      ? parseTimelineEvents(tx.timelineEvents)
      : appendTimelineEvents(tx.timelineEvents, [
          { step: params.eventStep, at: nowIso, detail: params.eventDetail },
          { step: 'PLAN_ACTIVATED', at: nowIso, detail: `Kích hoạt ${def.name} đến ${expiresAt.toISOString().slice(0, 10)}` },
          {
            step: emailSent ? 'EMAIL_SENT' : 'EMAIL_SKIPPED',
            at: new Date().toISOString(),
            detail: emailSent && targetEmail ? `Đã gửi hóa đơn tới ${targetEmail}` : 'Không có email nhận hóa đơn hoặc SMTP tạm gián đoạn',
          },
        ]);

  const updatedTx =
    tx.status === 'PAID'
      ? tx
      : await prisma.billingTransaction.update({
          where: { id: tx.id },
          data: {
            status: 'PAID',
            paidAt,
            expiresAt,
            activatedBy: params.activatedBy,
            userEmailSnapshot: tx.userEmailSnapshot || targetEmail || null,
            ...(params.gatewayReference ? { gatewayReference: params.gatewayReference } : {}),
            ...(params.rawWebhookPayload ? { rawWebhookPayload: params.rawWebhookPayload as object } : {}),
            ...(params.adminNote ? { adminNote: params.adminNote } : {}),
            timelineEvents: timelineEvents as unknown as object[],
          },
        });

  return {
    transaction: updatedTx,
    receipt: {
      orderCode: updatedTx.orderCode,
      plan,
      planName: def.name,
      billingCycle: updatedTx.billingCycle as BillingCycle,
      amountVnd: updatedTx.amountVnd,
      paymentMethod: updatedTx.paymentMethod as PaymentMethod,
      status: updatedTx.status,
      paidAt: paidAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      unlockedFeatures: def.unlockedLabelsVi,
      emailSent,
    },
    summary: await getBillingSummary(tx.userId, targetEmail),
  };
}

export async function confirmCheckoutOrder(params: {
  userId: string;
  orderCode: string;
  email?: string | null;
}) {
  const tx = await prisma.billingTransaction.findUnique({
    where: { orderCode: params.orderCode.trim() },
  });
  if (!tx || tx.userId !== params.userId) {
    return null;
  }

  const activated = await activateOrderTransaction({
    orderCode: tx.orderCode,
    activatedBy: tx.paymentMethod === 'DEMO_INSTANT' ? 'DEMO_INSTANT' : 'USER_CONFIRMED',
    eventStep: 'PAYMENT_CONFIRMED',
    eventDetail: `Xác nhận thanh toán qua ${tx.paymentMethod}`,
    emailOverride: params.email,
  });
  return activated ? { receipt: activated.receipt, summary: activated.summary } : null;
}

export interface SepayWebhookPayload {
  id?: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  code?: string | null;
  content?: string;
  transferType?: string;
  transferAmount?: number;
  accumulated?: number;
  subAccount?: string | null;
  referenceCode?: string;
  description?: string;
}

export function extractOrderCodeFromSepayText(text: string): string | null {
  const exact = text.match(/PP(PRO|ULTRA)[A-Z0-9]{4,10}/i);
  if (exact) return exact[0].toUpperCase();
  const hyphenated = text.match(/PP-(PRO|ULTRA)-[A-Z0-9]{4,10}/i);
  if (hyphenated) return hyphenated[0].toUpperCase();
  return null;
}

export async function processSepayWebhook(payload: SepayWebhookPayload) {
  if (payload.transferType && payload.transferType.toLowerCase() !== 'in') {
    return { success: true, ignored: true, reason: 'NOT_INBOUND' };
  }

  const gatewayReference =
    String(payload.referenceCode || '').trim() ||
    (payload.id != null ? `SEPAY-${String(payload.id).trim()}` : '');

  if (gatewayReference) {
    const existingByRef = await prisma.billingTransaction.findUnique({
      where: { gatewayReference },
    });
    if (existingByRef) {
      return { success: true, duplicate: true, orderCode: existingByRef.orderCode };
    }
  }

  const combinedText = `${payload.code || ''} ${payload.content || ''} ${payload.description || ''}`;
  const candidate = extractOrderCodeFromSepayText(combinedText);
  if (!candidate) {
    return { success: false, reason: 'ORDER_CODE_NOT_FOUND' };
  }

  const compactCandidate = candidate.replace(/-/g, '');
  const hyphenCandidate = compactCandidate.replace(/^PP(PRO|ULTRA)/, 'PP-$1-');
  const tx = await prisma.billingTransaction.findFirst({
    where: {
      OR: [{ orderCode: compactCandidate }, { orderCode: hyphenCandidate }],
    },
  });

  if (!tx) {
    return { success: false, reason: 'TRANSACTION_NOT_FOUND', candidate };
  }

  if (tx.status === 'PAID') {
    return { success: true, duplicate: true, orderCode: tx.orderCode };
  }

  const receivedAmount = Number(payload.transferAmount || 0);
  if (receivedAmount < tx.amountVnd) {
    await prisma.billingTransaction.update({
      where: { id: tx.id },
      data: {
        rawWebhookPayload: payload as object,
        timelineEvents: appendTimelineEvents(tx.timelineEvents, [
          {
            step: 'SEPAY_UNDERPAID',
            at: new Date().toISOString(),
            detail: `Nhận ${receivedAmount}đ (yêu cầu ${tx.amountVnd}đ) — chờ đối soát`,
          },
        ]) as unknown as object[],
      },
    });
    return { success: false, reason: 'UNDERPAID', orderCode: tx.orderCode, expected: tx.amountVnd, received: receivedAmount };
  }

  const result = await activateOrderTransaction({
    orderCode: tx.orderCode,
    activatedBy: 'WEBHOOK_AUTO',
    eventStep: 'SEPAY_WEBHOOK_RECEIVED',
    eventDetail: `SePay đối soát thành công (${payload.gateway || 'Bank'} · ${receivedAmount}đ)`,
    gatewayReference: gatewayReference || null,
    rawWebhookPayload: payload as unknown as Record<string, unknown>,
  });

  return { success: Boolean(result), duplicate: false, orderCode: tx.orderCode };
}

export async function listBillingHistory(userId: string) {
  const rows = await prisma.billingTransaction.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return rows.map((tx) => ({
    id: tx.id,
    orderCode: tx.orderCode,
    plan: normalizePlanTier(tx.plan),
    billingCycle: tx.billingCycle as BillingCycle,
    planDurationDays: tx.planDurationDays,
    amountVnd: tx.amountVnd,
    paymentMethod:
      tx.activatedBy === 'WEBHOOK_AUTO'
        ? 'SEPAY'
        : tx.activatedBy?.startsWith('ADMIN_MANUAL:')
          ? 'ADMIN_MANUAL'
          : (tx.paymentMethod as PaymentMethod),
    activatedBy: tx.activatedBy,
    status: tx.status,
    userEmailSnapshot: tx.userEmailSnapshot,
    paidAt: tx.paidAt ? tx.paidAt.toISOString() : null,
    expiresAt: tx.expiresAt ? tx.expiresAt.toISOString() : null,
    createdAt: tx.createdAt.toISOString(),
  }));
}
