import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type {
  AiUsageSnapshot,
  BillingCycle,
  BillingSummary,
  BillingTransactionItem,
  PaymentMethod,
  PaymentReceipt,
  PlanCatalogItem,
  PlanGateErrorCode,
  PlanTier,
  QuotaExhaustedNotice,
  ReasoningModeId,
} from '../types/models';

export interface CheckoutTargetState {
  plan: Exclude<PlanTier, 'FREE'>;
  cycle: BillingCycle;
  orderCode: string;
  amountVnd: number;
  vietqr: {
    bankId: string;
    accountNo: string;
    accountName: string;
    qrUrl: string;
    transferContent: string;
  };
}

export interface PlanGateNotice {
  code: PlanGateErrorCode;
  requiredPlan: PlanTier;
  message: string;
}

const DEFAULT_ENTITLEMENTS = {
  dailyAiLimit: 15,
  aiModelTier: 'standard' as const,
  maxActiveTasks: 30,
  canWebScan: false,
  canMultiDayAutoSchedule: false,
  canAdvancedAnalytics: false,
  canExportReport: false,
  maxDevices: 1,
};

const REASONING_MODE_KEY = 'pp_reasoning_mode_v1';

const DEFAULT_AI_USAGE: AiUsageSnapshot = {
  plan: 'FREE',
  fiveHour: { remainingPercent: 100, used: 0, limit: 15, remaining: 15, resetsInMs: 5 * 3600_000, resetsInText: '5h 0m' },
  weekly: { remainingPercent: 100, used: 0, limit: 60, remaining: 60, resetsInMs: 7 * 86400_000, resetsInText: '7d 0h', isUnlimited: false },
  modes: [
    { id: 'LOW', name: 'Pixel Flash', shortName: 'Flash', levelLabel: 'Low', descriptionVi: 'Phản hồi nhanh gọn cho hỏi đáp và ghi chú tức thì', pointCost: 1, requiredPlan: 'FREE', aiModelTier: 'standard', unlocked: true },
    { id: 'MEDIUM', name: 'Pixel Standard', shortName: 'Standard', levelLabel: 'Medium', descriptionVi: 'Cân bằng tốc độ và sắp xếp lịch trình trong ngày', pointCost: 2, requiredPlan: 'FREE', aiModelTier: 'standard', unlocked: true },
    { id: 'HIGH', name: 'Pixel Pro', shortName: 'Pro', levelLabel: 'High', descriptionVi: 'Suy luận lập kế hoạch chuyên sâu & bóc tách lịch trình', pointCost: 3, requiredPlan: 'PRO', aiModelTier: 'pro', isNew: true, unlocked: false },
    { id: 'DEEP', name: 'Pixel Ultra Orchestrator', shortName: 'Ultra', levelLabel: 'Deep', descriptionVi: 'Suy luận đa bước cho lập trình, tài chính & xếp lịch đa ngày', pointCost: 5, requiredPlan: 'ULTRA_PRO', aiModelTier: 'ultra_deep', isNew: true, unlocked: false },
  ],
};

function readInitialMode(): ReasoningModeId {
  try {
    const raw = window.localStorage.getItem(REASONING_MODE_KEY);
    if (raw === 'LOW' || raw === 'MEDIUM' || raw === 'HIGH' || raw === 'DEEP') return raw;
  } catch { /* ignore */ }
  return 'MEDIUM';
}

export function useBilling(authScopeKey: string) {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [aiUsage, setAiUsage] = useState<AiUsageSnapshot>(DEFAULT_AI_USAGE);
  const [usageLoading, setUsageLoading] = useState(false);
  const [reasoningMode, setReasoningModeState] = useState<ReasoningModeId>(() => readInitialMode());
  const [loading, setLoading] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [preselectedPlan, setPreselectedPlan] = useState<PlanTier>('PRO');
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTargetState | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<PaymentReceipt | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [transactions, setTransactions] = useState<BillingTransactionItem[]>([]);
  const [gateNotice, setGateNotice] = useState<PlanGateNotice | null>(null);
  const [quotaNotice, setQuotaNotice] = useState<QuotaExhaustedNotice | null>(null);

  const setReasoningMode = useCallback((mode: ReasoningModeId) => {
    setReasoningModeState(mode);
    try { window.localStorage.setItem(REASONING_MODE_KEY, mode); } catch { /* ignore */ }
  }, []);

  const refreshAiUsage = useCallback(async () => {
    setUsageLoading(true);
    try {
      const res = await apiFetch('/api/ai/usage');
      if (res.ok) {
        const snap = (await res.json()) as AiUsageSnapshot;
        setAiUsage(snap);
        setReasoningModeState((prev) => {
          const found = snap.modes.find((m) => m.id === prev);
          if (found && !found.unlocked) return 'MEDIUM';
          return prev;
        });
      }
    } catch {
      // keep existing usage snapshot when offline
    } finally {
      setUsageLoading(false);
    }
  }, []);

  const refreshBilling = useCallback(async () => {
    setLoading(true);
    try {
      const [planRes] = await Promise.all([apiFetch('/api/billing/plans'), refreshAiUsage()]);
      if (planRes.ok) {
        const data = (await planRes.json()) as BillingSummary;
        setSummary(data);
      }
    } catch {
      // keep existing state when offline
    } finally {
      setLoading(false);
    }
  }, [refreshAiUsage]);

  useEffect(() => {
    void refreshBilling();
  }, [authScopeKey, refreshBilling]);

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ plan?: PlanTier }>).detail;
      setPreselectedPlan(detail?.plan ?? 'PRO');
      setUpgradeModalOpen(true);
    };
    const onRefresh = () => {
      void refreshBilling();
    };
    window.addEventListener('pp:open-upgrade-modal', onOpen);
    window.addEventListener('pp:billing-refresh', onRefresh);
    return () => {
      window.removeEventListener('pp:open-upgrade-modal', onOpen);
      window.removeEventListener('pp:billing-refresh', onRefresh);
    };
  }, [refreshBilling]);

  const openUpgradeModal = useCallback((targetPlan: PlanTier = 'PRO') => {
    setPreselectedPlan(targetPlan);
    setSuccessReceipt(null);
    setCheckoutTarget(null);
    setUpgradeModalOpen(true);
  }, []);

  const startCheckout = useCallback(
    async (plan: Exclude<PlanTier, 'FREE'>, cycle: BillingCycle, paymentMethod: PaymentMethod = 'DEMO_INSTANT') => {
      const res = await apiFetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, billingCycle: cycle, paymentMethod }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
        if (res.status === 401 || errData.code === 'AUTH_REQUIRED_FOR_BILLING') {
          setUpgradeModalOpen(false);
          window.dispatchEvent(
            new CustomEvent('pp:open-auth-modal', {
              detail: {
                reason:
                  errData.error ||
                  'Đăng nhập tài khoản Pixel Planner để đảm bảo gói dịch vụ & hóa đơn của bạn được lưu trữ an toàn và đồng bộ đa thiết bị.',
              },
            })
          );
          throw new Error(errData.code || 'AUTH_REQUIRED_FOR_BILLING');
        }
        throw new Error(errData.error || 'Không thể khởi tạo đơn thanh toán.');
      }
      const data = (await res.json()) as {
        transaction: { orderCode: string; amountVnd: number };
        planDefinition: PlanCatalogItem;
        vietqr: CheckoutTargetState['vietqr'];
      };
      setUpgradeModalOpen(false);
      setCheckoutTarget({
        plan,
        cycle,
        orderCode: data.transaction.orderCode,
        amountVnd: data.transaction.amountVnd,
        vietqr: data.vietqr,
      });
    },
    []
  );

  const confirmPayment = useCallback(async (orderCode: string) => {
    const res = await apiFetch(`/api/billing/confirm/${encodeURIComponent(orderCode)}`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error('Xác nhận thanh toán thất bại.');
    const data = (await res.json()) as {
      receipt: PaymentReceipt;
      summary: BillingSummary;
    };
    setSummary(data.summary);
    setCheckoutTarget(null);
    setGateNotice(null);
    setQuotaNotice(null);
    setSuccessReceipt(data.receipt);
    void refreshAiUsage();
    window.dispatchEvent(new CustomEvent('pp:billing-refresh'));
    return data.receipt;
  }, [refreshAiUsage]);

  const loadHistory = useCallback(async () => {
    const res = await apiFetch('/api/billing/history');
    if (res.status === 401) {
      setUpgradeModalOpen(false);
      window.dispatchEvent(
        new CustomEvent('pp:open-auth-modal', {
          detail: {
            reason:
              'Đăng nhập tài khoản Pixel Planner để xem toàn bộ lịch sử thanh toán và hóa đơn điện tử của bạn.',
          },
        })
      );
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { transactions: BillingTransactionItem[] };
      setTransactions(data.transactions ?? []);
    }
    setHistoryOpen(true);
  }, []);

  const inspectTransactionReceipt = useCallback((tx: BillingTransactionItem) => {
    const planLabel = tx.plan === 'ULTRA_PRO' ? 'Ultra Pro' : tx.plan === 'PRO' ? 'Pro' : 'Free';
    const planObj = summary?.plans?.find((p) => p.id === tx.plan);
    setHistoryOpen(false);
    setSuccessReceipt({
      orderCode: tx.orderCode,
      plan: tx.plan,
      planName: tx.billingCycle === 'STUDENT_6M' ? 'Pro (Sinh viên 6 tháng)' : planLabel,
      billingCycle: tx.billingCycle,
      planDurationDays: tx.planDurationDays,
      amountVnd: tx.amountVnd,
      paymentMethod: tx.paymentMethod,
      status: tx.status,
      paidAt: tx.paidAt || tx.createdAt,
      expiresAt: tx.expiresAt || tx.createdAt,
      unlockedFeatures: planObj?.unlockedLabelsVi ?? [],
    });
  }, [summary?.plans]);

  const applyStudentClaimResult = useCallback((data: { receipt: PaymentReceipt; summary: BillingSummary }) => {
    setSummary(data.summary);
    setStudentModalOpen(false);
    setUpgradeModalOpen(false);
    setGateNotice(null);
    setQuotaNotice(null);
    setSuccessReceipt(data.receipt);
    void refreshAiUsage();
    window.dispatchEvent(new CustomEvent('pp:billing-refresh'));
  }, [refreshAiUsage]);

  const triggerGateError = useCallback((code: PlanGateErrorCode, message: string, requiredPlan?: PlanTier) => {
    const resolvedPlan: PlanTier =
      requiredPlan ?? (code === 'FEATURE_REQUIRES_ULTRA' ? 'ULTRA_PRO' : 'PRO');
    setGateNotice({ code, requiredPlan: resolvedPlan, message });
  }, []);

  const triggerQuotaError = useCallback((notice: QuotaExhaustedNotice) => {
    setQuotaNotice(notice);
    void refreshAiUsage();
  }, [refreshAiUsage]);

  const currentPlan: PlanTier = summary?.currentPlan ?? 'FREE';
  const entitlements = summary?.entitlements ?? DEFAULT_ENTITLEMENTS;

  return {
    summary,
    aiUsage,
    usageLoading,
    reasoningMode,
    setReasoningMode,
    currentPlan,
    entitlements,
    usedToday: summary?.usedToday ?? 0,
    dailyAiLimit: summary?.dailyAiLimit ?? 15,
    loading,
    upgradeModalOpen,
    setUpgradeModalOpen,
    preselectedPlan,
    checkoutTarget,
    setCheckoutTarget,
    successReceipt,
    setSuccessReceipt,
    historyOpen,
    setHistoryOpen,
    studentModalOpen,
    setStudentModalOpen,
    transactions,
    gateNotice,
    setGateNotice,
    quotaNotice,
    setQuotaNotice,
    refreshBilling,
    refreshAiUsage,
    openUpgradeModal,
    startCheckout,
    confirmPayment,
    loadHistory,
    inspectTransactionReceipt,
    applyStudentClaimResult,
    triggerGateError,
    triggerQuotaError,
  };
}
