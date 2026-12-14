import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, CheckCircle2, Clock, Eye, Receipt, X, XCircle } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { formatVndPrice, getBillingCopy } from '../../i18n/billingCopy';
import type { BillingSummary, BillingTransactionItem } from '../../types/models';

interface BillingHistoryModalProps {
  open: boolean;
  summary?: BillingSummary | null;
  transactions: BillingTransactionItem[];
  onClose: () => void;
  onViewReceipt?: (tx: BillingTransactionItem) => void;
}

export function BillingHistoryModal({
  open,
  summary = null,
  transactions,
  onClose,
  onViewReceipt,
}: BillingHistoryModalProps) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);

  if (typeof document === 'undefined') return null;

  const activeTier = summary?.currentPlan ?? 'FREE';
  const activeCycle = summary?.planCycle ? copy.cycleBadges[summary.planCycle] : null;
  const expiresStr = summary?.planExpiresAt
    ? new Date(summary.planExpiresAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : copy.history.noExpiry;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="billing-history-modal"
          className="fixed inset-0 z-[135] flex items-end justify-center bg-black/50 p-2 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="custom-scrollbar max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-5 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
                <h2 className="font-editorial text-lg font-bold">{copy.history.title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={copy.history.close}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Active Plan Summary Card */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-4 dark:border-[#2E2924] dark:bg-[#1C1917]">
              <div>
                <div className="text-[11px] font-medium text-[#6E655F] dark:text-[#A89F96]">
                  {copy.history.currentSummaryLabel}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold text-[#C85A28]">
                    {copy.tierNames[activeTier]}
                  </span>
                  {activeCycle && (
                    <span className="rounded-full bg-[#C85A28]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#C85A28]">
                      {activeCycle}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="inline-flex items-center gap-1 text-[11px] text-[#6E655F] dark:text-[#A89F96]">
                  <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{copy.history.expiresOn}</span>
                </div>
                <div className="font-mono-num mt-0.5 font-semibold">{expiresStr}</div>
              </div>
            </div>

            {transactions.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-6 text-center text-xs text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]">
                {copy.history.empty}
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {transactions.map((tx) => {
                  const isPaid = tx.status === 'PAID';
                  const isCancelled = tx.status === 'CANCELLED';
                  const methodLabel = copy.methodLabels[tx.paymentMethod] ?? tx.paymentMethod;
                  const cycleLabel = copy.cycleBadges[tx.billingCycle] ?? tx.billingCycle;
                  const timestampStr = new Date(tx.paidAt || tx.createdAt).toLocaleString('vi-VN', {
                    timeZone: 'Asia/Ho_Chi_Minh',
                  });

                  return (
                    <div
                      key={tx.id}
                      data-testid={`history-row-${tx.orderCode}`}
                      className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] px-4 py-3 text-xs dark:border-[#2E2924] dark:bg-[#1C1917] sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-num font-bold text-[#C85A28]">#{tx.orderCode}</span>
                          <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-semibold dark:bg-[#26221E]">
                            {copy.tierNames[tx.plan] ?? tx.plan} · {cycleLabel}
                          </span>
                          <span className="rounded-full border border-[#E6DDD0] px-2 py-0.5 text-[10px] font-medium text-[#6E655F] dark:border-[#2E2924] dark:text-[#A89F96]">
                            {methodLabel}
                          </span>
                        </div>
                        <div className="font-mono-num mt-1 text-[11px] text-[#6E655F] dark:text-[#A89F96]">
                          {timestampStr}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <div className="font-mono-num font-bold">{formatVndPrice(tx.amountVnd)}</div>
                          <div
                            className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold ${
                              isPaid
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : isCancelled
                                  ? 'text-[#6E655F]'
                                  : 'text-[#B45309]'
                            }`}
                          >
                            {isPaid ? (
                              <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                            ) : isCancelled ? (
                              <XCircle className="h-3 w-3" strokeWidth={1.75} />
                            ) : (
                              <Clock className="h-3 w-3" strokeWidth={1.75} />
                            )}
                            <span>
                              {isPaid ? copy.history.paid : isCancelled ? copy.history.cancelled : copy.history.pending}
                            </span>
                          </div>
                        </div>

                        {onViewReceipt && isPaid && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(tx)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] font-semibold text-[#1C1917] transition-colors hover:border-[#C85A28] dark:border-[#2E2924] dark:bg-[#26221E] dark:text-[#FAF7F2]"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
                            <span>{copy.history.viewInvoice}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
