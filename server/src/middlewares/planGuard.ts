import type { Request } from 'express';
import { prisma } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';
import {
  getEffectiveEntitlements,
  getOrCreateBillingUser,
  normalizePlanTier,
  resolveBillingUserId,
  type PlanTier,
} from '../services/subscriptionService';

export class PlanGuardError extends Error {
  readonly status = 403;
  readonly code:
    | 'PLAN_LIMIT_REACHED'
    | 'TASK_LIMIT_REACHED'
    | 'FEATURE_REQUIRES_PRO'
    | 'FEATURE_REQUIRES_ULTRA';
  readonly requiredPlan: PlanTier;

  constructor(
    code:
      | 'PLAN_LIMIT_REACHED'
      | 'TASK_LIMIT_REACHED'
      | 'FEATURE_REQUIRES_PRO'
      | 'FEATURE_REQUIRES_ULTRA',
    requiredPlan: PlanTier,
    message: string
  ) {
    super(message);
    this.code = code;
    this.requiredPlan = requiredPlan;
  }
}

export async function getRequestEntitlements(req: Request) {
  const billingUserId = resolveBillingUserId(req);
  const user = await getOrCreateBillingUser(billingUserId, req.verifiedEmail);
  const plan = normalizePlanTier(user.plan);
  return {
    billingUserId,
    user,
    plan,
    entitlements: getEffectiveEntitlements(plan),
  };
}

export async function assertAiChatAllowed(req: Request, userMessage: string) {
  const { billingUserId, user, plan, entitlements } = await getRequestEntitlements(req);
  const trimmed = userMessage.trim();
  const hasWebScanIntent =
    /^\/quetweb\b/i.test(trimmed) ||
    (/https?:\/\/\S+/i.test(trimmed) &&
      /\b(quét|audit|tóm tắt|kiểm tra|phân tích|inspect|scan|summarize)\b/i.test(trimmed));

  if (hasWebScanIntent && !entitlements.canWebScan) {
    throw new PlanGuardError(
      'FEATURE_REQUIRES_PRO',
      'PRO',
      'Tính năng Quét web (/quetweb) và bóc tách liên kết yêu cầu gói Pro trở lên.'
    );
  }

  const hasMultiDayAutoScheduleIntent =
    /\b(xếp\s+lịch\s+(?:cả\s+tuần|nhiều\s+ngày|đa\s+ngày)|tự\s+động\s+xếp\s+lịch\s+(?:tuần|nhiều\s+ngày)|multi-?day\s+(?:auto-?)?schedule)\b/i.test(
      trimmed
    );
  if (hasMultiDayAutoScheduleIntent && !entitlements.canMultiDayAutoSchedule) {
    throw new PlanGuardError(
      'FEATURE_REQUIRES_ULTRA',
      'ULTRA_PRO',
      'Tính năng Tự động xếp lịch đa ngày thông minh yêu cầu gói Ultra Pro.'
    );
  }

  if (entitlements.dailyAiLimit !== null && user.aiUsageCount >= entitlements.dailyAiLimit) {
    const nextTier: PlanTier = plan === 'FREE' ? 'PRO' : 'ULTRA_PRO';
    throw new PlanGuardError(
      'PLAN_LIMIT_REACHED',
      nextTier,
      `Bạn đã dùng hết ${entitlements.dailyAiLimit} lượt hỏi Pixel AI trong ngày của gói ${plan}. Nâng cấp để mở rộng giới hạn.`
    );
  }

  return { billingUserId, plan, entitlements };
}

export async function assertWebAuditAllowed(req: Request) {
  const { entitlements } = await getRequestEntitlements(req);
  if (!entitlements.canWebScan) {
    throw new PlanGuardError(
      'FEATURE_REQUIRES_PRO',
      'PRO',
      'Tính năng Quét web chuyên sâu yêu cầu gói Pro trở lên.'
    );
  }
}

export async function assertMultiDayScheduleAllowed(req: Request) {
  const { entitlements } = await getRequestEntitlements(req);
  if (!entitlements.canMultiDayAutoSchedule) {
    throw new PlanGuardError(
      'FEATURE_REQUIRES_ULTRA',
      'ULTRA_PRO',
      'Tính năng Tự động xếp lịch đa ngày yêu cầu gói Ultra Pro.'
    );
  }
}

export async function assertReportExportAllowed(req: Request) {
  const { entitlements } = await getRequestEntitlements(req);
  if (!entitlements.canExportReport) {
    throw new PlanGuardError(
      'FEATURE_REQUIRES_ULTRA',
      'ULTRA_PRO',
      'Tính năng Xuất báo cáo tiến độ PDF/CSV yêu cầu gói Ultra Pro.'
    );
  }
}

export async function assertTaskCreationAllowed(req: Request, incomingCount = 1) {
  const { entitlements } = await getRequestEntitlements(req);
  if (entitlements.maxActiveTasks === null) return;
  const ownerUid = resolveOwnerUid(req);
  const activeCount = await prisma.task.count({
    where: { ownerUid, isCompleted: false },
  });
  if (activeCount + incomingCount > entitlements.maxActiveTasks) {
    throw new PlanGuardError(
      'TASK_LIMIT_REACHED',
      'PRO',
      `Gói Free giới hạn tối đa ${entitlements.maxActiveTasks} công việc đang hoạt động. Nâng cấp Pro để không giới hạn công việc.`
    );
  }
}
