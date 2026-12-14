import crypto from 'node:crypto';
import type { Request } from 'express';
import { getVietnamToday, prisma } from '../lib/prisma';
import { LOCAL_GUEST_UID } from '../lib/requestAuth';
import { buildPlanUpgradeEmailHtml, buildPlanUpgradeEmailText } from './billingEmailTemplate';
import { sendEmailSafely } from './mailerService';

export type PlanTier = 'FREE' | 'PRO' | 'ULTRA_PRO';
export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type PaymentMethod = 'VIETQR' | 'DEMO_INSTANT';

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
  let user = await prisma.user.upsert({
    where: { id: userId },
    update: email ? { email } : {},
    create: {
      id: userId,
      email: email ?? null,
      plan: 'FREE',
      aiUsageDate: today,
      aiUsageCount: 0,
    },
  });

  const isExpired =
    user.plan !== 'FREE' &&
    user.planExpiresAt !== null &&
    user.planExpiresAt.getTime() < Date.now();
  const needsUsageReset = user.aiUsageDate !== today;

  if (isExpired || needsUsageReset) {
    user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(isExpired ? { plan: 'FREE', planCycle: null, planExpiresAt: null } : {}),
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
  const prefix = plan === 'ULTRA_PRO' ? 'PP-ULTRA' : 'PP-PRO';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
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
  await getOrCreateBillingUser(params.userId, params.email);
  const def = PLAN_CATALOG[params.plan];
  const amountVnd = params.billingCycle === 'YEARLY' ? def.yearlyVnd : def.monthlyVnd;
  const orderCode = buildOrderCode(params.plan);

  const tx = await prisma.billingTransaction.create({
    data: {
      orderCode,
      userId: params.userId,
      plan: params.plan,
      billingCycle: params.billingCycle,
      amountVnd,
      paymentMethod: params.paymentMethod,
      status: 'PENDING',
    },
  });

  return {
    transaction: tx,
    planDefinition: def,
    vietqr: buildVietQrPayload(orderCode, amountVnd),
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

  const plan = normalizePlanTier(tx.plan);
  if (plan === 'FREE') return null;

  const now = new Date();
  const durationDays = tx.billingCycle === 'YEARLY' ? 365 : 30;
  const expiresAt = tx.expiresAt ?? new Date(now.getTime() + durationDays * 24 * 60 * 60_000);
  const paidAt = tx.paidAt ?? now;

  const updatedTx =
    tx.status === 'PAID'
      ? tx
      : await prisma.billingTransaction.update({
          where: { id: tx.id },
          data: { status: 'PAID', paidAt, expiresAt },
        });

  await prisma.user.upsert({
    where: { id: params.userId },
    update: {
      plan,
      planCycle: tx.billingCycle,
      planExpiresAt: expiresAt,
      ...(params.email ? { email: params.email } : {}),
    },
    create: {
      id: params.userId,
      email: params.email ?? null,
      plan,
      planCycle: tx.billingCycle,
      planExpiresAt: expiresAt,
      aiUsageDate: getVietnamToday(),
      aiUsageCount: 0,
    },
  });

  const def = PLAN_CATALOG[plan];
  const targetEmail = params.email || (await prisma.user.findUnique({ where: { id: params.userId }, select: { email: true } }))?.email;
  let emailSent = false;
  if (targetEmail) {
    const cycleLabel = tx.billingCycle === 'YEARLY' ? 'Theo năm' : 'Theo tháng';
    const mailRes = await sendEmailSafely({
      to: targetEmail,
      subject: `[Pixel Planner] Xác nhận nâng cấp gói ${def.name} (${updatedTx.orderCode})`,
      html: buildPlanUpgradeEmailHtml({
        email: targetEmail,
        orderCode: updatedTx.orderCode,
        planLabel: def.name,
        cycleLabel,
        amountVnd: updatedTx.amountVnd,
        expiresAtIso: expiresAt.toISOString(),
        unlockedFeatures: def.unlockedLabelsVi,
      }),
      text: buildPlanUpgradeEmailText({
        email: targetEmail,
        orderCode: updatedTx.orderCode,
        planLabel: def.name,
        cycleLabel,
        amountVnd: updatedTx.amountVnd,
        expiresAtIso: expiresAt.toISOString(),
        unlockedFeatures: def.unlockedLabelsVi,
      }),
    }).catch(() => ({ sent: false }));
    emailSent = mailRes.sent;
  }

  return {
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
    summary: await getBillingSummary(params.userId, targetEmail),
  };
}

export async function listBillingHistory(userId: string) {
  return prisma.billingTransaction.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
}
