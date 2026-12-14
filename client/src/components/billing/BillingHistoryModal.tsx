import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Receipt, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { formatVndPrice, getBillingCopy } from '../../i18n/billingCopy';
import type { BillingTransactionItem } from '../../types/models';

interface BillingHistoryModalProps {
  open: boolean;
  transactions: BillingTransactionItem[];
  onClose: () => void;
}

export function BillingHistoryModal({ open, transactions, onClose }: BillingHistoryModalProps) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);

  if (typeof document === 'undefined') return null;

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
            className="custom-scrollbar max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-5 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2]"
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

            {transactions.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-6 text-center text-xs text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]">
                {copy.history.empty}
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] px-4 py-3 text-xs dark:border-[#2E2924] dark:bg-[#1C1917]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-bold text-[#C85A28]">#{tx.orderCode}</span>
                        <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-semibold dark:bg-[#26221E]">
                          {copy.tierNames[tx.plan] ?? tx.plan}
                        </span>
                      </div>
                      <div className="font-mono-num mt-1 text-[11px] text-[#6E655F] dark:text-[#A89F96]">
                        {tx.createdAt.slice(0, 10)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-bold">{formatVndPrice(tx.amountVnd)}</div>
                      <div
                        className={`mt-0.5 text-[10px] font-semibold ${
                          tx.status === 'PAID' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                        }`}
                      >
                        {tx.status === 'PAID' ? copy.history.paid : copy.history.pending}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
