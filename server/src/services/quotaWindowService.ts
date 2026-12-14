import type { User } from '@prisma/client';
import { getVietnamToday, prisma } from '../lib/prisma';
import { getOrCreateBillingUser, normalizePlanTier, type PlanTier } from './subscriptionService';

export type ReasoningModeId = 'LOW' | 'MEDIUM' | 'HIGH' | 'DEEP';

export interface ReasoningModeSpec {
  id: ReasoningModeId;
  name: string;
  shortName: string;
  levelLabel: 'Low' | 'Medium' | 'High' | 'Deep';
  descriptionVi: string;
  pointCost: number;
  requiredPlan: PlanTier;
  aiModelTier: 'standard' | 'pro' | 'ultra_deep';
  isNew?: boolean;
}

export const REASONING_MODES: ReasoningModeSpec[] = [
  {
    id: 'LOW',
    name: 'Pixel Flash',
    shortName: 'Flash',
    levelLabel: 'Low',
    descriptionVi: 'Phản hồi nhanh gọn cho hỏi đáp và ghi chú tức thì',
    pointCost: 1,
    requiredPlan: 'FREE',
    aiModelTier: 'standard',
  },
  {
    id: 'MEDIUM',
    name: 'Pixel Standard',
    shortName: 'Standard',
    levelLabel: 'Medium',
    descriptionVi: 'Cân bằng tốc độ và sắp xếp lịch trình trong ngày',
    pointCost: 2,
    requiredPlan: 'FREE',
    aiModelTier: 'standard',
  },
  {
    id: 'HIGH',
    name: 'Pixel Pro',
    shortName: 'Pro',
    levelLabel: 'High',
    descriptionVi: 'Suy luận lập kế hoạch chuyên sâu & bóc tách lịch trình',
    pointCost: 3,
    requiredPlan: 'PRO',
    aiModelTier: 'pro',
    isNew: true,
  },
  {
    id: 'DEEP',
    name: 'Pixel Ultra Orchestrator',
    shortName: 'Ultra',
    levelLabel: 'Deep',
    descriptionVi: 'Suy luận đa bước cho lập trình, tài chính & xếp lịch đa ngày',
    pointCost: 5,
    requiredPlan: 'ULTRA_PRO',
    aiModelTier: 'ultra_deep',
    isNew: true,
  },
];

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const PLAN_RANK: Record<PlanTier, number> = {
  FREE: 0,
  PRO: 1,
  ULTRA_PRO: 2,
};

export function getTierQuotaLimits(plan: PlanTier): { fiveHourLimit: number; weeklyLimit: number | null } {
  if (plan === 'ULTRA_PRO') return { fiveHourLimit: 500, weeklyLimit: null };
  if (plan === 'PRO') return { fiveHourLimit: 120, weeklyLimit: 600 };
  return { fiveHourLimit: 15, weeklyLimit: 60 };
}

export function normalizeReasoningMode(raw?: string | null): ReasoningModeId {
  if (raw === 'LOW' || raw === 'MEDIUM' || raw === 'HIGH' || raw === 'DEEP') return raw;
  return 'LOW';
}

export function getReasoningModeSpec(mode: ReasoningModeId): ReasoningModeSpec {
  return REASONING_MODES.find((m) => m.id === mode) ?? REASONING_MODES[0];
}

export function formatResetCountdown(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.ceil(safeMs / 60_000);
  if (totalMinutes <= 0) return '0m';
  const days = Math.floor(totalMinutes / (24 * 60));
  const remHours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const remMins = totalMinutes % 60;
  if (days > 0) return `${days}d ${remHours}h`;
  if (remHours > 0) return `${remHours}h ${remMins}m`;
  return `${remMins}m`;
}

export class QuotaWindowError extends Error {
  readonly status: number;
  readonly code: 'QUOTA_WINDOW_EXHAUSTED' | 'MODE_LOCKED';
  readonly limitType: '5H' | 'WEEKLY' | 'MODE';
  readonly resetsInText: string;
  readonly resetsInMs: number;
  readonly requiredPlan: PlanTier;
  readonly canFallbackLow: boolean;

  constructor(params: {
    status: number;
    code: 'QUOTA_WINDOW_EXHAUSTED' | 'MODE_LOCKED';
    limitType: '5H' | 'WEEKLY' | 'MODE';
    resetsInText: string;
    resetsInMs: number;
    requiredPlan: PlanTier;
    canFallbackLow: boolean;
    message: string;
  }) {
    super(params.message);
    this.status = params.status;
    this.code = params.code;
    this.limitType = params.limitType;
    this.resetsInText = params.resetsInText;
    this.resetsInMs = params.resetsInMs;
    this.requiredPlan = params.requiredPlan;
    this.canFallbackLow = params.canFallbackLow;
  }
}

export async function syncUserQuotaWindows(userId: string, email?: string | null): Promise<User> {
  const user = await getOrCreateBillingUser(userId, email);
  const now = Date.now();
  const reset5h = Boolean(user.window5hStartAt && now - user.window5hStartAt.getTime() >= FIVE_HOURS_MS);
  const resetWeekly = Boolean(user.weeklyStartAt && now - user.weeklyStartAt.getTime() >= SEVEN_DAYS_MS);

  if (!reset5h && !resetWeekly) return user;

  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(reset5h ? { window5hUsed: 0, window5hStartAt: null } : {}),
      ...(resetWeekly ? { weeklyUsed: 0, weeklyStartAt: null } : {}),
    },
  });
}

export function buildUsageSnapshotFromUser(user: User) {
  const plan = normalizePlanTier(user.plan);
  const { fiveHourLimit, weeklyLimit } = getTierQuotaLimits(plan);
  const now = Date.now();

  const fiveUsed = Math.max(0, user.window5hUsed ?? 0);
  const fiveRemaining = Math.max(0, fiveHourLimit - fiveUsed);
  const fiveRemainingPct = Math.max(0, Math.min(100, Math.round((fiveRemaining / fiveHourLimit) * 100)));
  const fiveResetsInMs = user.window5hStartAt
    ? Math.max(0, user.window5hStartAt.getTime() + FIVE_HOURS_MS - now)
    : FIVE_HOURS_MS;

  const isUnlimited = weeklyLimit === null;
  const weekUsed = Math.max(0, user.weeklyUsed ?? 0);
  const weekRemaining = isUnlimited ? null : Math.max(0, weeklyLimit - weekUsed);
  const weekRemainingPct = isUnlimited
    ? 100
    : Math.max(0, Math.min(100, Math.round(((weekRemaining ?? 0) / weeklyLimit) * 100)));
  const weekResetsInMs = user.weeklyStartAt
    ? Math.max(0, user.weeklyStartAt.getTime() + SEVEN_DAYS_MS - now)
    : SEVEN_DAYS_MS;

  return {
    plan,
    fiveHour: {
      remainingPercent: fiveRemainingPct,
      used: fiveUsed,
      limit: fiveHourLimit,
      remaining: fiveRemaining,
      resetsInMs: fiveResetsInMs,
      resetsInText: formatResetCountdown(fiveResetsInMs),
    },
    weekly: {
      remainingPercent: weekRemainingPct,
      used: weekUsed,
      limit: weeklyLimit,
      remaining: weekRemaining,
      resetsInMs: weekResetsInMs,
      resetsInText: isUnlimited ? 'Không giới hạn' : formatResetCountdown(weekResetsInMs),
      isUnlimited,
    },
    modes: REASONING_MODES.map((m) => ({
      ...m,
      unlocked: PLAN_RANK[plan] >= PLAN_RANK[m.requiredPlan],
    })),
  };
}

export async function getAiUsageSnapshot(userId: string, email?: string | null) {
  const user = await syncUserQuotaWindows(userId, email);
  return buildUsageSnapshotFromUser(user);
}

export function assertModeAndQuotaAvailable(user: User, requestedMode?: string | null) {
  const snapshot = buildUsageSnapshotFromUser(user);
  const modeId = normalizeReasoningMode(requestedMode);
  const spec = getReasoningModeSpec(modeId);
  const nextTier: PlanTier = snapshot.plan === 'FREE' ? 'PRO' : 'ULTRA_PRO';

  if (PLAN_RANK[snapshot.plan] < PLAN_RANK[spec.requiredPlan]) {
    throw new QuotaWindowError({
      status: 403,
      code: 'MODE_LOCKED',
      limitType: 'MODE',
      resetsInText: snapshot.fiveHour.resetsInText,
      resetsInMs: snapshot.fiveHour.resetsInMs,
      requiredPlan: spec.requiredPlan,
      canFallbackLow: snapshot.fiveHour.remaining >= 1 && (snapshot.weekly.isUnlimited || (snapshot.weekly.remaining ?? 0) >= 1),
      message: `Chế độ ${spec.name} (${spec.levelLabel}) yêu cầu gói ${spec.requiredPlan === 'ULTRA_PRO' ? 'Ultra Pro' : 'Pro'}.`,
    });
  }

  const canLow =
    spec.id !== 'LOW' &&
    snapshot.fiveHour.remaining >= 1 &&
    (snapshot.weekly.isUnlimited || (snapshot.weekly.remaining ?? 0) >= 1);

  if (snapshot.fiveHour.remaining <= 0 || snapshot.fiveHour.remaining < spec.pointCost) {
    throw new QuotaWindowError({
      status: 429,
      code: 'QUOTA_WINDOW_EXHAUSTED',
      limitType: '5H',
      resetsInText: snapshot.fiveHour.resetsInText,
      resetsInMs: snapshot.fiveHour.resetsInMs,
      requiredPlan: nextTier,
      canFallbackLow: canLow,
      message: `Bạn đã dùng hết hạn mức 5 tiếng của gói hiện tại. Hạn mức sẽ tự động hồi lại sau ${snapshot.fiveHour.resetsInText}.`,
    });
  }

  if (!snapshot.weekly.isUnlimited && ((snapshot.weekly.remaining ?? 0) <= 0 || (snapshot.weekly.remaining ?? 0) < spec.pointCost)) {
    throw new QuotaWindowError({
      status: 429,
      code: 'QUOTA_WINDOW_EXHAUSTED',
      limitType: 'WEEKLY',
      resetsInText: snapshot.weekly.resetsInText,
      resetsInMs: snapshot.weekly.resetsInMs,
      requiredPlan: nextTier,
      canFallbackLow: canLow,
      message: `Bạn đã dùng hết hạn mức tuần của gói hiện tại. Hạn mức sẽ tự động hồi lại sau ${snapshot.weekly.resetsInText}.`,
    });
  }

  return { snapshot, spec };
}

export async function consumeQuotaPoints(userId: string, pointCost: number, email?: string | null) {
  const user = await syncUserQuotaWindows(userId, email);
  const now = new Date();
  const today = getVietnamToday();
  const nextDaily = user.aiUsageDate === today ? user.aiUsageCount + 1 : 1;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      window5hStartAt: user.window5hStartAt ?? now,
      window5hUsed: (user.window5hUsed ?? 0) + pointCost,
      weeklyStartAt: user.weeklyStartAt ?? now,
      weeklyUsed: (user.weeklyUsed ?? 0) + pointCost,
      aiUsageDate: today,
      aiUsageCount: nextDaily,
    },
  });

  return buildUsageSnapshotFromUser(updated);
}
