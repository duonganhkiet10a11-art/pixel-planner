import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, CreditCard, QrCode, ShieldCheck, X, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { formatVndPrice, getBillingCopy } from '../../i18n/billingCopy';
import type { CheckoutTargetState } from '../../hooks/useBilling';

interface CheckoutModalProps {
  target: CheckoutTargetState | null;
  onClose: () => void;
  onBack: () => void;
  onConfirmPayment: (orderCode: string) => Promise<void>;
}

export function CheckoutModal({ target, onClose, onBack, onConfirmPayment }: CheckoutModalProps) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);
  const [tab, setTab] = useState<'instant' | 'vietqr'>('instant');
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setTab('instant');
    setErrMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, target]);

  if (typeof document === 'undefined' || !target) return null;

  const renewalDate = new Date(
    Date.now() + (target.cycle === 'YEARLY' ? 365 : 30) * 24 * 60 * 60_000
  )
    .toISOString()
    .slice(0, 10);

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    });
  };

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrMsg(null);
    try {
      await onConfirmPayment(target.orderCode);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Thanh toán thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        data-testid="checkout-modal"
        className="fixed inset-0 z-[125] flex items-end justify-center bg-black/55 p-2 backdrop-blur-xs sm:items-center sm:p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="custom-scrollbar max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-4 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2] sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C85A28]">
                {copy.checkout.eyebrow}
              </div>
              <h2 id="checkout-modal-title" className="font-editorial mt-1 text-xl font-bold">
                {copy.checkout.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-5">
            {/* Order Summary (Left 2 cols) */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-4 dark:border-[#2E2924] dark:bg-[#1C1917] md:col-span-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                  <ShieldCheck className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
                  <span>{copy.checkout.summaryTitle}</span>
                </div>

                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.planLabel}</dt>
                    <dd className="font-bold text-[#C85A28]">{copy.tierNames[target.plan]}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.cycleLabel}</dt>
                    <dd className="font-medium">
                      {target.cycle === 'YEARLY' ? copy.checkout.yearlyText : copy.checkout.monthlyText}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.renewalLabel}</dt>
                    <dd className="font-mono-num font-medium">{renewalDate}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#EFEAE2] pt-3 dark:border-[#2E2924]">
                    <dt className="font-semibold">{copy.checkout.totalLabel}</dt>
                    <dd className="font-mono-num text-lg font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                      {formatVndPrice(target.amountVnd)}
                    </dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={onBack}
                className="mt-5 inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#6E655F] hover:text-[#C85A28] dark:text-[#A89F96]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{copy.checkout.backBtn}</span>
              </button>
            </div>

            {/* Payment Method Tabs (Right 3 cols) */}
            <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-4 dark:border-[#2E2924] dark:bg-[#1C1917] md:col-span-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-1 dark:border-[#2E2924] dark:bg-[#141210]">
                <button
                  type="button"
                  data-attr="checkout-tab-instant"
                  onClick={() => setTab('instant')}
                  className={`flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                    tab === 'instant' ? 'bg-[#C85A28] text-white' : 'text-[#6E655F] dark:text-[#A89F96]'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span className="truncate">{copy.checkout.instantTab}</span>
                </button>
                <button
                  type="button"
                  data-attr="checkout-tab-vietqr"
                  onClick={() => setTab('vietqr')}
                  className={`flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                    tab === 'vietqr' ? 'bg-[#C85A28] text-white' : 'text-[#6E655F] dark:text-[#A89F96]'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span className="truncate">{copy.checkout.vietqrTab}</span>
                </button>
              </div>

              {errMsg && (
                <div className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  {errMsg}
                </div>
              )}

              {tab === 'instant' ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-4 dark:border-[#2E2924] dark:bg-[#141210]">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <CreditCard className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
                      <span>{copy.checkout.instantTitle}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#6E655F] dark:text-[#A89F96]">
                      {copy.checkout.instantDesc}
                    </p>
                    <div className="font-mono-num mt-3 inline-block rounded-lg border border-[#E6DDD0] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#C85A28] dark:border-[#2E2924] dark:bg-[#1C1917]">
                      {target.orderCode}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    data-attr="confirm-instant-payment-btn"
                    onClick={() => void handleConfirm()}
                    className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#C85A28] px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#B24E20] active:scale-[0.985] disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" strokeWidth={1.75} />
                    <span>{submitting ? copy.checkout.processing : copy.checkout.instantBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="text-xs font-semibold text-[#574F49] dark:text-[#CFC6BC]">
                    {copy.checkout.qrTitle}
                  </div>
                  <div className="flex flex-col items-center gap-3 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-3.5 dark:border-[#2E2924] dark:bg-[#141210] sm:flex-row">
                    <img
                      src={target.vietqr.qrUrl}
                      alt="VietQR"
                      className="h-32 w-32 shrink-0 rounded-xl border border-[#E6DDD0] bg-white object-contain p-1"
                    />
                    <div className="min-w-0 flex-1 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.qrBank}</span>
                        <span className="font-semibold">{target.vietqr.bankId}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.qrAccount}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('acct', target.vietqr.accountNo)}
                          className="font-mono-num inline-flex cursor-pointer items-center gap-1 font-semibold text-[#C85A28]"
                        >
                          <span>{target.vietqr.accountNo}</span>
                          {copiedKey === 'acct' ? <Check className="h-3 w-3" strokeWidth={1.75} /> : <Copy className="h-3 w-3" strokeWidth={1.75} />}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.qrHolder}</span>
                        <span className="truncate font-semibold">{target.vietqr.accountName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6E655F] dark:text-[#A89F96]">{copy.checkout.qrContent}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('ref', target.vietqr.transferContent)}
                          className="font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#C85A28]/10 px-2 py-0.5 font-bold text-[#C85A28]"
                        >
                          <span>{target.vietqr.transferContent}</span>
                          {copiedKey === 'ref' ? <Check className="h-3 w-3" strokeWidth={1.75} /> : <Copy className="h-3 w-3" strokeWidth={1.75} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    data-attr="confirm-vietqr-payment-btn"
                    onClick={() => void handleConfirm()}
                    className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#C85A28] px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#B24E20] active:scale-[0.985] disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" strokeWidth={1.75} />
                    <span>{submitting ? copy.checkout.processing : copy.checkout.qrConfirmBtn}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
