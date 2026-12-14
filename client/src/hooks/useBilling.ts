import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type {
  BillingCycle,
  BillingSummary,
  BillingTransactionItem,
  PaymentMethod,
  PaymentReceipt,
  PlanCatalogItem,
  PlanGateErrorCode,
  PlanTier,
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

export function useBilling(authScopeKey: string) {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [preselectedPlan, setPreselectedPlan] = useState<PlanTier>('PRO');
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTargetState | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<PaymentReceipt | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [transactions, setTransactions] = useState<BillingTransactionItem[]>([]);
  const [gateNotice, setGateNotice] = useState<PlanGateNotice | null>(null);

  const refreshBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/billing/plans');
      if (res.ok) {
        const data = (await res.json()) as BillingSummary;
        setSummary(data);
      }
    } catch {
      // keep existing state when offline
    } finally {
      setLoading(false);
    }
  }, []);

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
      if (!res.ok) throw new Error('Không thể khởi tạo đơn thanh toán.');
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
    setSuccessReceipt(data.receipt);
    window.dispatchEvent(new CustomEvent('pp:billing-refresh'));
    return data.receipt;
  }, []);

  const loadHistory = useCallback(async () => {
    const res = await apiFetch('/api/billing/history');
    if (res.ok) {
      const data = (await res.json()) as { transactions: BillingTransactionItem[] };
      setTransactions(data.transactions ?? []);
    }
    setHistoryOpen(true);
  }, []);

  const triggerGateError = useCallback((code: PlanGateErrorCode, message: string, requiredPlan?: PlanTier) => {
    const resolvedPlan: PlanTier =
      requiredPlan ?? (code === 'FEATURE_REQUIRES_ULTRA' ? 'ULTRA_PRO' : 'PRO');
    setGateNotice({ code, requiredPlan: resolvedPlan, message });
  }, []);

  const currentPlan: PlanTier = summary?.currentPlan ?? 'FREE';
  const entitlements = summary?.entitlements ?? DEFAULT_ENTITLEMENTS;

  return {
    summary,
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
    transactions,
    gateNotice,
    setGateNotice,
    refreshBilling,
    openUpgradeModal,
    startCheckout,
    confirmPayment,
    loadHistory,
    triggerGateError,
  };
}
