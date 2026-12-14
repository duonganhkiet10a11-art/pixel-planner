import { getVietnamToday, prisma } from '../lib/prisma';
import { activateOrderTransaction, parseTimelineEvents } from './subscriptionService';

function toVietnamDateKey(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function formatDayLabel(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${day}/${month}`;
}

function buildRecentDateKeys(daysBack: number): string[] {
  const todayStr = getVietnamToday();
  const baseMs = Date.parse(`${todayStr}T12:00:00+07:00`);
  const keys: string[] = [];
  for (let i = daysBack - 1; i >= 0; i -= 1) {
    keys.push(toVietnamDateKey(new Date(baseMs - i * 86_400_000)));
  }
  return keys;
}

export async function getAdminOverview() {
  const keys14 = buildRecentDateKeys(14);
  const keys7 = keys14.slice(7);
  const prevKeys7 = new Set(keys14.slice(0, 7));
  const keys7Set = new Set(keys7);
  const today = getVietnamToday();
  const windowStart = new Date(`${keys14[0]}T00:00:00+07:00`);

  const [
    totalUsers,
    freeCount,
    proCount,
    ultraCount,
    recentUsers,
    paidTxAll,
    pendingTransactions,
    recentPaidTx,
    recentUserMsgs,
    todayAiUsers,
    unresolvedErrors,
    securityAlerts,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { plan: 'FREE' } }),
    prisma.user.count({ where: { plan: 'PRO' } }),
    prisma.user.count({ where: { plan: 'ULTRA_PRO' } }),
    prisma.user.findMany({
      where: { createdAt: { gte: windowStart } },
      select: { createdAt: true },
    }),
    prisma.billingTransaction.aggregate({
      where: { status: 'PAID' },
      _sum: { amountVnd: true },
    }),
    prisma.billingTransaction.count({ where: { status: 'PENDING' } }),
    prisma.billingTransaction.findMany({
      where: { status: 'PAID', paidAt: { gte: windowStart } },
      select: { amountVnd: true, paidAt: true },
    }),
    prisma.chatMessage.findMany({
      where: { role: 'user', createdAt: { gte: new Date(`${keys7[0]}T00:00:00+07:00`) } },
      select: { createdAt: true },
    }),
    prisma.user.aggregate({
      where: { aiUsageDate: today },
      _sum: { aiUsageCount: true },
    }),
    prisma.systemErrorLog.count({ where: { resolved: false } }),
    prisma.systemErrorLog.count({ where: { resolved: false, source: 'SECURITY' } }),
  ]);

  const userCountByDay = new Map<string, number>();
  for (const u of recentUsers) {
    const k = toVietnamDateKey(u.createdAt);
    if (keys7Set.has(k)) userCountByDay.set(k, (userCountByDay.get(k) ?? 0) + 1);
  }

  const revByDay = new Map<string, number>();
  let current7dRev = 0;
  let prev7dRev = 0;
  for (const tx of recentPaidTx) {
    if (!tx.paidAt) continue;
    const k = toVietnamDateKey(tx.paidAt);
    if (keys7Set.has(k)) {
      revByDay.set(k, (revByDay.get(k) ?? 0) + tx.amountVnd);
      current7dRev += tx.amountVnd;
    } else if (prevKeys7.has(k)) {
      prev7dRev += tx.amountVnd;
    }
  }

  const aiByDay = new Map<string, number>();
  for (const msg of recentUserMsgs) {
    const k = toVietnamDateKey(msg.createdAt);
    if (keys7Set.has(k)) aiByDay.set(k, (aiByDay.get(k) ?? 0) + 1);
  }

  const aiTodaySum = Math.max(todayAiUsers._sum.aiUsageCount ?? 0, aiByDay.get(today) ?? 0);
  aiByDay.set(today, aiTodaySum);

  const revenueDeltaPct =
    prev7dRev > 0
      ? Math.round(((current7dRev - prev7dRev) / prev7dRev) * 1000) / 10
      : current7dRev > 0
        ? 100
        : 0;

  const paidUsersCount = proCount + ultraCount;
  const conversionRatePct = totalUsers > 0 ? Math.round((paidUsersCount / totalUsers) * 1000) / 10 : 0;

  return {
    totalUsers,
    newUsersToday: userCountByDay.get(today) ?? 0,
    users7d: keys7.map((date) => ({ date, label: formatDayLabel(date), count: userCountByDay.get(date) ?? 0 })),
    planBreakdown: { FREE: freeCount, PRO: proCount, ULTRA_PRO: ultraCount },
    conversionRatePct,
    aiUsageToday: aiTodaySum,
    aiUsage7d: keys7.map((date) => ({ date, label: formatDayLabel(date), count: aiByDay.get(date) ?? 0 })),
    totalRevenueVnd: paidTxAll._sum.amountVnd ?? 0,
    revenue7dTotalVnd: current7dRev,
    revenueDeltaPct,
    revenue7d: keys7.map((date) => ({ date, label: formatDayLabel(date), amountVnd: revByDay.get(date) ?? 0 })),
    pendingTransactions,
    unresolvedErrors,
    securityAlerts,
  };
}

export async function listAdminTransactions(params: {
  search?: string;
  filter?: 'ALL' | 'PENDING' | 'PAID' | 'MANUAL' | 'CANCELLED';
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const q = (params.search || '').trim();
  const filter = params.filter ?? 'ALL';

  const statusWhere =
    filter === 'MANUAL'
      ? { activatedBy: { startsWith: 'ADMIN_MANUAL:' } }
      : filter !== 'ALL'
        ? { status: filter }
        : {};

  const searchWhere = q
    ? {
        OR: [
          { orderCode: { contains: q } },
          { gatewayReference: { contains: q } },
          { user: { email: { contains: q } } },
        ],
      }
    : {};

  const where = { ...statusWhere, ...searchWhere };
  const [total, items] = await Promise.all([
    prisma.billingTransaction.count({ where }),
    prisma.billingTransaction.findMany({
      where,
      include: { user: { select: { email: true, plan: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    total,
    page,
    pageSize,
    items: items.map((tx) => ({
      id: tx.id,
      orderCode: tx.orderCode,
      userId: tx.userId,
      userEmail: tx.user?.email ?? null,
      userPlan: tx.user?.plan ?? 'FREE',
      plan: tx.plan,
      billingCycle: tx.billingCycle,
      amountVnd: tx.amountVnd,
      paymentMethod: tx.paymentMethod,
      status: tx.status,
      gatewayReference: tx.gatewayReference,
      rawWebhookPayload: tx.rawWebhookPayload,
      activatedBy: tx.activatedBy,
      adminNote: tx.adminNote,
      timelineEvents: parseTimelineEvents(tx.timelineEvents),
      paidAt: tx.paidAt?.toISOString() ?? null,
      expiresAt: tx.expiresAt?.toISOString() ?? null,
      createdAt: tx.createdAt.toISOString(),
    })),
  };
}

export async function manualApproveAdminTransaction(params: {
  orderCode: string;
  adminEmail: string;
  adminNote: string;
}) {
  const tx = await prisma.billingTransaction.findUnique({
    where: { orderCode: params.orderCode.trim() },
  });
  if (!tx) return null;
  if (tx.status === 'PAID') {
    throw new Error('Giao dịch này đã được kích hoạt trước đó.');
  }

  return activateOrderTransaction({
    orderCode: tx.orderCode,
    activatedBy: `ADMIN_MANUAL:${params.adminEmail}`,
    adminNote: params.adminNote,
    eventStep: 'ADMIN_MANUAL_APPROVED',
    eventDetail: `Kích hoạt thủ công bởi ${params.adminEmail} (${params.adminNote})`,
  });
}
