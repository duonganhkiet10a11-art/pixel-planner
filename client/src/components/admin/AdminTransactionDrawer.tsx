import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, Clock, Copy, ShieldCheck, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { AdminTransactionItem } from '../../types/models';

interface AdminTransactionDrawerProps {
  transaction: AdminTransactionItem | null;
  onClose: () => void;
  onApproved: () => Promise<void>;
  onUnauthorized: () => void;
}

const QUICK_NOTES = [
  'Khách ghi thiếu mã đơn',
  'Đối soát sao kê ngân hàng',
  'Cấp gói trải nghiệm',
];

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '--';
  return new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export function AdminTransactionDrawer({
  transaction,
  onClose,
  onApproved,
  onUnauthorized,
}: AdminTransactionDrawerProps) {
  const [adminNote, setAdminNote] = useState(QUICK_NOTES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    setErrorMsg(null);
    setCopiedJson(false);
    if (transaction?.status === 'PENDING') {
      setAdminNote(QUICK_NOTES[0]);
    }
  }, [transaction]);

  useEffect(() => {
    if (!transaction) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [transaction, onClose]);

  if (!transaction || typeof document === 'undefined') return null;

  const jsonString = transaction.rawWebhookPayload
    ? JSON.stringify(transaction.rawWebhookPayload, null, 2)
    : JSON.stringify(
        {
          info: 'Chưa có webhook SePay gắn với giao dịch này',
          orderCode: transaction.orderCode,
          paymentMethod: transaction.paymentMethod,
          gatewayReference: transaction.gatewayReference,
        },
        null,
        2
      );

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(jsonString).catch(() => {});
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleManualApprove = async () => {
    const cleanNote = adminNote.trim();
    if (cleanNote.length < 2) {
      setErrorMsg('Vui lòng nhập ghi chú đối soát tối thiểu 2 ký tự.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch(`/api/admin/transactions/${encodeURIComponent(transaction.orderCode)}/manual-approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminNote: cleanNote }),
      });
      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể kích hoạt giao dịch.');
        return;
      }
      await onApproved();
      onClose();
    } catch {
      setErrorMsg('Mất kết nối tới máy chủ khi kích hoạt.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div style={{ zIndex: 990 }} className="fixed inset-0 z-50 flex justify-end">
      <div onClick={onClose} className="fixed inset-0 bg-black/45 backdrop-blur-xs" />
      <aside
        role="dialog"
        aria-label={`Chi tiết giao dịch ${transaction.orderCode}`}
        data-testid="admin-transaction-drawer"
        className="relative z-10 flex h-dvh w-full max-w-lg flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
          <div>
            <div className="font-mono-num text-sm font-bold text-[#C85A28]">#{transaction.orderCode}</div>
            <div className="mt-0.5 text-xs text-[var(--text-muted)]">
              {transaction.userEmail || transaction.userId} · {formatVnd(transaction.amountVnd)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết giao dịch"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 custom-scrollbar">
          {/* Status summary */}
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Gói & Chu kỳ</div>
              <div className="mt-0.5 font-semibold">
                {transaction.plan} · {transaction.billingCycle === 'YEARLY' ? 'Năm' : 'Tháng'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Trạng thái</div>
              <div className="mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    transaction.status === 'PAID'
                      ? 'bg-emerald-500/15 text-[#15803D] dark:text-emerald-400'
                      : 'bg-amber-500/15 text-[#B45309] dark:text-amber-300'
                  }`}
                >
                  {transaction.status === 'PAID' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {transaction.status}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Nguồn kích hoạt</div>
              <div className="mt-0.5 truncate font-medium">{transaction.activatedBy || 'Chờ xác nhận'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Mã tham chiếu NH</div>
              <div className="font-mono-num mt-0.5 truncate font-medium">{transaction.gatewayReference || '--'}</div>
            </div>
          </div>

          {/* Order Timeline */}
          <div>
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Timeline hành trình đơn hàng
            </h4>
            <div className="space-y-3 border-l-2 border-[var(--border-hairline)] pl-4">
              {(transaction.timelineEvents.length > 0
                ? transaction.timelineEvents
                : [{ step: 'ORDER_CREATED', at: transaction.createdAt, detail: `Tạo đơn ${transaction.orderCode}` }]
              ).map((ev, i) => (
                <div key={`${ev.step}-${i}`} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-[#C85A28]" />
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{ev.detail}</div>
                  <div className="font-mono-num mt-0.5 text-[10px] text-[var(--text-muted)]">
                    {ev.step} · {formatDateTime(ev.at)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Raw Webhook JSON Payload */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Raw Webhook Payload (JSON)
              </h4>
              <button
                type="button"
                onClick={() => void handleCopyJson()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[#C85A28]"
              >
                {copiedJson ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedJson ? 'Đã sao chép' : 'Sao chép JSON'}
              </button>
            </div>
            <pre className="max-h-48 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[#1A1715] p-3 font-mono text-[11px] leading-relaxed text-[#EFE7DC]">
              {jsonString}
            </pre>
          </div>

          {/* Manual Approval */}
          {transaction.status === 'PENDING' ? (
            <div className="rounded-2xl border border-[#C85A28]/35 bg-[#C85A28]/8 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#C85A28]">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                Kích hoạt thủ công (Đối soát tay)
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {QUICK_NOTES.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setAdminNote(chip)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      adminNote === chip
                        ? 'border-[#C85A28] bg-[#C85A28] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Ghi chú đối soát..."
                className="mt-2.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[#C85A28] focus:outline-none"
              />
              {errorMsg && <p className="mt-2 text-xs font-medium text-rose-600">{errorMsg}</p>}
              <button
                type="button"
                disabled={submitting}
                data-testid="admin-manual-approve-btn"
                onClick={() => void handleManualApprove()}
                className="mt-3 w-full cursor-pointer rounded-xl bg-[#C85A28] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {submitting ? 'Đang kích hoạt...' : 'Xác nhận kích hoạt gói ngay'}
              </button>
            </div>
          ) : (
            transaction.adminNote && (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <span className="font-semibold text-[var(--text-muted)]">Ghi chú Admin: </span>
                <span>{transaction.adminNote}</span>
              </div>
            )
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}
