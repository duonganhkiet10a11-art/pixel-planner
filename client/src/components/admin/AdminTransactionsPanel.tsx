import { CheckCircle2, Clock, Download, Eye, Search } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { AdminTransactionItem } from '../../types/models';

export type TransactionFilterType = 'ALL' | 'PENDING' | 'PAID' | 'MANUAL';

interface AdminTransactionsPanelProps {
  items: AdminTransactionItem[];
  loading: boolean;
  search: string;
  filter: TransactionFilterType;
  onChangeSearch: (v: string) => void;
  onChangeFilter: (f: TransactionFilterType) => void;
  onSelectTransaction: (tx: AdminTransactionItem) => void;
  onUnauthorized: () => void;
}

const FILTER_OPTIONS: Array<{ id: TransactionFilterType; label: string }> = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chờ đối soát' },
  { id: 'PAID', label: 'Đã thanh toán' },
  { id: 'MANUAL', label: 'Kích hoạt tay' },
];

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}

function formatSourceLabel(activatedBy?: string | null): string {
  if (!activatedBy) return 'Chờ xử lý';
  if (activatedBy === 'WEBHOOK_AUTO') return 'Webhook SePay';
  if (activatedBy === 'DEMO_INSTANT') return '1-Chạm';
  if (activatedBy.startsWith('ADMIN_MANUAL:')) return 'Admin tay';
  return activatedBy;
}

export function AdminTransactionsPanel({
  items,
  loading,
  search,
  filter,
  onChangeSearch,
  onChangeFilter,
  onSelectTransaction,
  onUnauthorized,
}: AdminTransactionsPanelProps) {
  const handleExportCsv = async () => {
    const qs = new URLSearchParams({ format: 'csv', filter });
    if (search.trim()) qs.set('search', search.trim());
    const res = await apiFetch(`/api/admin/transactions?${qs.toString()}`);
    if (res.status === 401 || res.status === 403) {
      onUnauthorized();
      return;
    }
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixel-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.75} />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Tìm mã đơn (#PPPRO...), email khách, mã tham chiếu..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-xs text-[var(--text-primary)] focus:border-[#C85A28] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeFilter(opt.id)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === opt.id
                  ? 'bg-[#C85A28] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C85A28]"
          >
            <Download className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
            Xuất CSV
          </button>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 text-[11px] font-semibold text-[var(--text-muted)]">
                <th className="px-4 py-3">Mã đơn</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Gói / Chu kỳ</th>
                <th className="px-4 py-3">Số tiền</th>
                <th className="px-4 py-3">Nguồn kích hoạt</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    Đang tải danh sách giao dịch...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                    Không có giao dịch nào phù hợp bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                items.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => onSelectTransaction(tx)}
                    className="cursor-pointer transition-colors hover:bg-[var(--bg-canvas)]/60"
                  >
                    <td className="font-mono-num px-4 py-3 font-bold text-[#C85A28]">#{tx.orderCode}</td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-[var(--text-primary)]">
                      {tx.userEmail || tx.userId}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {tx.plan} · {tx.billingCycle === 'YEARLY' ? 'Năm' : 'Tháng'}
                    </td>
                    <td className="font-mono-num px-4 py-3 font-semibold">{formatVnd(tx.amountVnd)}</td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{formatSourceLabel(tx.activatedBy)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          tx.status === 'PAID'
                            ? 'bg-emerald-500/15 text-[#15803D] dark:text-emerald-400'
                            : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                        }`}
                      >
                        {tx.status === 'PAID' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {tx.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTransaction(tx);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-semibold hover:border-[#C85A28]"
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Chi tiết
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-2.5 md:hidden">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
            {loading ? 'Đang tải giao dịch...' : 'Không có giao dịch phù hợp.'}
          </div>
        ) : (
          items.map((tx) => (
            <div
              key={tx.id}
              onClick={() => onSelectTransaction(tx)}
              className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-[#C85A28]">#{tx.orderCode}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    tx.status === 'PAID'
                      ? 'bg-emerald-500/15 text-[#15803D] dark:text-emerald-400'
                      : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                  }`}
                >
                  {tx.status}
                </span>
              </div>
              <div className="mt-1.5 truncate text-xs font-medium text-[var(--text-primary)]">
                {tx.userEmail || tx.userId}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>
                  {tx.plan} · {formatVnd(tx.amountVnd)} ({formatSourceLabel(tx.activatedBy)})
                </span>
                <span className="font-semibold text-[#C85A28]">Chi tiết</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
