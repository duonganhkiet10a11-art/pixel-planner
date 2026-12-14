import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCircle2, History, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { formatVndPrice, getBillingCopy } from '../../i18n/billingCopy';
import type { PaymentReceipt } from '../../types/models';

interface PaymentSuccessModalProps {
  receipt: PaymentReceipt | null;
  onClose: () => void;
  onOpenHistory: () => void;
}

export function PaymentSuccessModal({ receipt, onClose, onOpenHistory }: PaymentSuccessModalProps) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);

  useEffect(() => {
    if (!receipt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, receipt]);

  if (typeof document === 'undefined' || !receipt) return null;

  const unlockedHighlights = copy.modal.features[receipt.plan].slice(0, 3);

  return createPortal(
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-success-title"
        data-testid="payment-success-modal"
        className="fixed inset-0 z-[130] flex items-end justify-center bg-black/55 p-2 backdrop-blur-xs sm:items-center sm:p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => e.stopPropagation()}
          className="custom-scrollbar max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-5 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2] sm:p-6"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-col items-center text-center">
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#C85A28] to-[#E89B4F] text-white shadow-[0_0_28px_rgba(200,90,40,0.42)]"
            >
              <Check className="h-8 w-8" strokeWidth={2.2} />
            </motion.div>

            <div className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C85A28]">
              {copy.success.eyebrow}
            </div>
            <h2 id="payment-success-title" className="font-editorial mt-1 text-2xl font-bold">
              {copy.success.title}
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#6E655F] dark:text-[#A89F96]">
              {copy.success.subtitle}
            </p>
          </div>

          {/* Electronic Invoice Card */}
          <div className="mt-5 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-4 dark:border-[#2E2924] dark:bg-[#1C1917]">
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.success.orderCode}</dt>
                <dd data-testid="receipt-order-code" className="font-mono-num font-bold text-[#C85A28]">
                  #{receipt.orderCode}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.success.plan}</dt>
                <dd data-testid="receipt-plan-name" className="font-bold">
                  {copy.tierNames[receipt.plan]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.success.validity}</dt>
                <dd className="font-mono-num font-medium">{receipt.expiresAt.slice(0, 10)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.success.amount}</dt>
                <dd className="font-mono-num font-bold">{formatVndPrice(receipt.amountVnd)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.success.method}</dt>
                <dd className="font-medium">
                  {receipt.paymentMethod === 'VIETQR' ? copy.success.methodQr : copy.success.methodInstant}
                </dd>
              </div>
            </dl>
          </div>

          {/* 3 Newly Unlocked Highlights */}
          <div className="mt-4 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-4 dark:border-[#2E2924] dark:bg-[#1C1917]">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
              <span>{copy.success.unlockedTitle}</span>
            </div>
            <ul className="mt-2.5 space-y-2">
              {unlockedHighlights.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-[#2E2824] dark:text-[#E5DDD5]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C85A28]" strokeWidth={1.75} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              data-attr="payment-success-start-btn"
              onClick={onClose}
              className="flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#C85A28] px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#B24E20] active:scale-[0.985]"
            >
              <span>{copy.success.startBtn}</span>
            </button>
            <button
              type="button"
              data-attr="payment-success-history-btn"
              onClick={() => {
                onClose();
                onOpenHistory();
              }}
              className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#C85A28] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#FAF7F2]"
            >
              <History className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
              <span>{copy.success.historyBtn}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
