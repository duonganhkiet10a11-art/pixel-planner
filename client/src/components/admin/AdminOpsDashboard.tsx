import { useCallback, useEffect, useState } from 'react';
import { Activity, CreditCard, MessageSquarePlus, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { AdminOverviewData, AdminTransactionItem, ProductFeedbackItem, SystemErrorLogItem } from '../../types/models';
import { AdminErrorsPanel } from './AdminErrorsPanel';
import { AdminFeedbackPanel } from './AdminFeedbackPanel';
import { AdminKpiGrid } from './AdminKpiGrid';
import { AdminTransactionDrawer } from './AdminTransactionDrawer';
import { AdminTransactionsPanel, type TransactionFilterType } from './AdminTransactionsPanel';

interface AdminOpsDashboardProps {
  adminEmail: string;
  onUnauthorized: () => void;
  onBadgeCountChange?: (count: number) => void;
}

type OpsSubTab = 'overview' | 'transactions' | 'errors' | 'feedbacks';

export function AdminOpsDashboard({
  adminEmail,
  onUnauthorized,
  onBadgeCountChange,
}: AdminOpsDashboardProps) {
  const [subTab, setSubTab] = useState<OpsSubTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [transactions, setTransactions] = useState<AdminTransactionItem[]>([]);
  const [errors, setErrors] = useState<SystemErrorLogItem[]>([]);
  const [feedbacks, setFeedbacks] = useState<ProductFeedbackItem[]>([]);
  const [selectedTx, setSelectedTx] = useState<AdminTransactionItem | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TransactionFilterType>('ALL');
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const txParams = new URLSearchParams({ filter, pageSize: '50' });
      if (search.trim()) txParams.set('search', search.trim());

      const [ovRes, txRes, errRes, fbRes] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch(`/api/admin/transactions?${txParams.toString()}`),
        apiFetch('/api/admin/errors'),
        apiFetch('/api/admin/feedbacks'),
      ]);

      if (
        ovRes.status === 401 || ovRes.status === 403 ||
        txRes.status === 401 || txRes.status === 403 ||
        errRes.status === 401 || errRes.status === 403 ||
        fbRes.status === 401 || fbRes.status === 403
      ) {
        onUnauthorized();
        return;
      }

      if (ovRes.ok) {
        const ov = (await ovRes.json()) as AdminOverviewData;
        setOverview(ov);
        onBadgeCountChange?.((ov.pendingTransactions ?? 0) + (ov.unresolvedErrors ?? 0));
      }
      if (txRes.ok) {
        const txData = (await txRes.json()) as { items?: AdminTransactionItem[] };
        setTransactions(txData.items ?? []);
      }
      if (errRes.ok) {
        const errData = (await errRes.json()) as { items?: SystemErrorLogItem[] };
        setErrors(errData.items ?? []);
      }
      if (fbRes.ok) {
        const fbData = (await fbRes.json()) as { items?: ProductFeedbackItem[] };
        setFeedbacks(fbData.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [filter, onBadgeCountChange, onUnauthorized, search]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchAll();
    }, search ? 200 : 0);
    return () => window.clearTimeout(t);
  }, [fetchAll, search]);

  const tabs: Array<{ id: OpsSubTab; label: string; Icon: typeof Activity; badge?: number }> = [
    { id: 'overview', label: 'Tổng quan', Icon: Activity },
    {
      id: 'transactions',
      label: 'Giao dịch & SePay',
      Icon: CreditCard,
      badge: overview?.pendingTransactions || undefined,
    },
    {
      id: 'errors',
      label: 'Nhật ký lỗi',
      Icon: ShieldAlert,
      badge: overview?.unresolvedErrors || undefined,
    },
    {
      id: 'feedbacks',
      label: 'Góp ý cộng đồng',
      Icon: MessageSquarePlus,
      badge: feedbacks.length > 0 ? feedbacks.length : undefined,
    },
  ];

  return (
    <section
      data-testid="admin-ops-dashboard"
      className="mx-auto w-full max-w-6xl space-y-5 pb-10 pt-2"
    >
      {/* Top Ops Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C85A28]/12 text-[#C85A28]">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
                Quản trị vận hành
              </h1>
              <span className="rounded-full border border-[#15803D]/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-[#15803D] dark:text-emerald-400">
                Zero-Trust Allowlist
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Phiên quản trị xác thực: <span className="font-medium text-[var(--text-primary)]">{adminEmail}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchAll()}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C85A28]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          Làm mới
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(({ id, label, Icon, badge }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`admin-tab-${id}`}
              onClick={() => setSubTab(id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#C85A28] text-white shadow-xs'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span>{label}</span>
              {badge !== undefined && badge > 0 && (
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/25 text-white' : 'bg-[#C85A28]/15 text-[#C85A28]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Sub-Tab Views */}
      {subTab === 'overview' && overview && <AdminKpiGrid overview={overview} />}
      {subTab === 'overview' && !overview && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-muted)]">
          Đang tải số liệu vận hành...
        </div>
      )}

      {subTab === 'transactions' && (
        <AdminTransactionsPanel
          items={transactions}
          loading={loading}
          search={search}
          filter={filter}
          onChangeSearch={setSearch}
          onChangeFilter={setFilter}
          onSelectTransaction={setSelectedTx}
          onUnauthorized={onUnauthorized}
        />
      )}

      {subTab === 'errors' && (
        <AdminErrorsPanel
          items={errors}
          loading={loading}
          onRefresh={fetchAll}
          onUnauthorized={onUnauthorized}
        />
      )}

      {subTab === 'feedbacks' && (
        <AdminFeedbackPanel items={feedbacks} loading={loading} />
      )}

      <AdminTransactionDrawer
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onApproved={fetchAll}
        onUnauthorized={onUnauthorized}
      />
    </section>
  );
}
