import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Crown, GraduationCap, History, ShieldCheck, Sparkles, X, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { formatVndPrice, getBillingCopy } from '../../i18n/billingCopy';
import type { BillingCycle, BillingSummary, PlanTier } from '../../types/models';

interface PlanUpgradeModalProps {
  open: boolean;
  summary: BillingSummary | null;
  initialPlan?: PlanTier;
  onClose: () => void;
  onSelectCheckout: (plan: Exclude<PlanTier, 'FREE'>, cycle: BillingCycle) => Promise<void>;
  onOpenStudentOffer?: () => void;
  onOpenHistory: () => void;
}

const PLAN_ORDER: PlanTier[] = ['FREE', 'PRO', 'ULTRA_PRO'];
const PLAN_RANK: Record<PlanTier, number> = { FREE: 0, PRO: 1, ULTRA_PRO: 2 };

export function PlanUpgradeModal({
  open,
  summary,
  initialPlan = 'PRO',
  onClose,
  onSelectCheckout,
  onOpenStudentOffer,
  onOpenHistory,
}: PlanUpgradeModalProps) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [mobileTab, setMobileTab] = useState<PlanTier>(initialPlan);
  const [busyPlan, setBusyPlan] = useState<PlanTier | null>(null);

  useEffect(() => {
    if (open) {
      setCycle('MONTHLY');
      setMobileTab(initialPlan);
    }
  }, [initialPlan, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (typeof document === 'undefined') return null;

  const currentPlan: PlanTier = summary?.currentPlan ?? 'FREE';
  const currentPlanCycle: BillingCycle | null = summary?.planCycle ?? (currentPlan === 'FREE' ? null : 'MONTHLY');
  const currentExpiresStr = summary?.planExpiresAt
    ? new Date(summary.planExpiresAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : null;
  const usedToday = summary?.usedToday ?? 0;
  const dailyLimit = summary?.dailyAiLimit;

  const getPriceDisplay = (tier: PlanTier) => {
    if (tier === 'FREE') {
      return { main: copy.modal.freePrice, suffix: copy.modal.perForever, subHint: copy.modal.freeSubHint };
    }
    const planItem = summary?.plans?.find((p) => p.id === tier);
    const monthly = planItem?.monthlyVnd ?? (tier === 'PRO' ? 79000 : 169000);
    const yearly = planItem?.yearlyVnd ?? (tier === 'PRO' ? 690000 : 1490000);
    return cycle === 'YEARLY'
      ? {
          main: formatVndPrice(yearly),
          suffix: copy.modal.perYear,
          subHint: copy.modal.yearlySubHints[tier],
        }
      : {
          main: formatVndPrice(monthly),
          suffix: copy.modal.perMonth,
          subHint: copy.modal.monthlySubHint,
        };
  };

  const handleChoose = async (tier: Exclude<PlanTier, 'FREE'>) => {
    if (busyPlan) return;
    setBusyPlan(tier);
    try {
      await onSelectCheckout(tier, cycle);
    } finally {
      setBusyPlan(null);
    }
  };

  const renderPlanCard = (tier: PlanTier, mobileOnly = false) => {
    const isPopular = tier === 'PRO';
    const isUltra = tier === 'ULTRA_PRO';
    const isSameTier = currentPlan === tier;
    const isSameTierAndCycle = isSameTier && (tier === 'FREE' || currentPlanCycle === cycle);
    const isMonthlyUpgradeToYearly = isSameTier && tier !== 'FREE' && currentPlanCycle === 'MONTHLY' && cycle === 'YEARLY';
    const isAlreadyOnYearly = isSameTier && tier !== 'FREE' && currentPlanCycle === 'YEARLY' && cycle === 'MONTHLY';
    const isStudentConvertingPaid = isSameTier && tier === 'PRO' && currentPlanCycle === 'STUDENT_6M';
    const isLowerThanCurrent = PLAN_RANK[tier] < PLAN_RANK[currentPlan];
    const price = getPriceDisplay(tier);
    const features = copy.modal.features[tier];
    const TierIcon = isUltra ? Crown : isPopular ? Zap : ShieldCheck;

    return (
      <div
        key={tier}
        data-testid={`plan-card-${tier.toLowerCase()}`}
        className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
          mobileOnly ? 'w-full' : 'h-full'
        } ${
          isPopular
            ? 'border-[#C85A28] bg-[#FFFFFF] shadow-[0_14px_34px_-16px_rgba(200,90,40,0.28)] dark:bg-[#1C1917]'
            : 'border-[#E6DDD0] bg-[#FFFFFF] dark:border-[#2E2924] dark:bg-[#1C1917]'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                  isPopular || isUltra
                    ? 'bg-[#C85A28]/12 text-[#C85A28]'
                    : 'bg-[#FAF7F2] text-[#574F49] dark:bg-[#26221E] dark:text-[#CFC6BC]'
                }`}
              >
                <TierIcon className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <span className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                {copy.tierNames[tier]}
              </span>
            </div>

            {isPopular && (
              <span className="rounded-full bg-[#C85A28] px-2.5 py-0.5 text-[10px] font-bold text-white">
                {copy.modal.popularBadge}
              </span>
            )}
          </div>

          <div className="mt-4">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-2xl font-bold tracking-tight text-[#1C1917] dark:text-[#FAF7F2]">
                {price.main}
              </span>
              <span className="text-xs text-[#6E655F] dark:text-[#A89F96]">{price.suffix}</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#6E655F] dark:text-[#A89F96]">{price.subHint}</p>
          </div>

          <div className="mt-4 border-t border-[#EFEAE2] pt-3.5 dark:border-[#2E2924]">
            <p className="text-[11px] font-semibold text-[#6E655F] dark:text-[#A89F96]">
              {copy.modal.deltaHeaders[tier]}
            </p>
            <ul className="mt-2.5 space-y-2">
              {features.map((feat) => (
                <li key={feat} className="flex items-start gap-2 text-xs leading-relaxed text-[#2E2824] dark:text-[#E5DDD5]">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C85A28]" strokeWidth={1.75} />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-5 pt-2">
          {isSameTierAndCycle ? (
            <button
              type="button"
              disabled
              data-attr={`plan-cta-${tier.toLowerCase()}`}
              className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#6E655F] dark:border-[#2E2924] dark:bg-[#26221E] dark:text-[#A89F96]"
            >
              {copy.modal.currentBtn}
            </button>
          ) : isAlreadyOnYearly ? (
            <button
              type="button"
              disabled
              data-attr={`plan-cta-${tier.toLowerCase()}`}
              className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#6E655F] dark:border-[#2E2924] dark:bg-[#26221E] dark:text-[#A89F96]"
            >
              {copy.modal.activeYearlyBtn}
            </button>
          ) : isLowerThanCurrent || tier === 'FREE' ? (
            <button
              type="button"
              disabled
              className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[#E6DDD0] bg-transparent px-4 text-xs font-medium text-[#8A8077] dark:border-[#2E2924]"
            >
              {copy.modal.includedLowerBtn}
            </button>
          ) : (
            <button
              type="button"
              disabled={busyPlan !== null}
              data-attr={`plan-cta-${tier.toLowerCase()}`}
              onClick={() => void handleChoose(tier)}
              className={`flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-all active:scale-[0.985] disabled:opacity-60 ${
                isPopular
                  ? 'bg-[#C85A28] text-white shadow-sm hover:bg-[#B24E20]'
                  : 'border border-[#C85A28] bg-[#C85A28]/10 text-[#C85A28] hover:bg-[#C85A28] hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>
                {isMonthlyUpgradeToYearly
                  ? copy.modal.renewYearlyBtn
                  : isStudentConvertingPaid
                    ? copy.modal.convertPaidBtn
                    : tier === 'PRO'
                      ? copy.modal.upgradeProBtn
                      : copy.modal.upgradeUltraBtn}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-upgrade-title"
          data-testid="plan-upgrade-modal"
          className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 p-2 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="custom-scrollbar max-h-[92dvh] w-full max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-4 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2] sm:max-w-4xl sm:p-6"
          >
            <div className="sticky top-0 z-20 -mx-4 -mt-4 mb-2 flex items-start justify-between gap-3 border-b border-[#E6DDD0]/60 bg-[#FAF7F2]/95 px-4 pb-3 pt-4 backdrop-blur-md dark:border-[#2E2924]/70 dark:bg-[#141210]/95 sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C85A28]">
                  {copy.modal.eyebrow}
                </div>
                <h2 id="plan-upgrade-title" className="font-editorial mt-1 text-xl font-bold sm:text-2xl">
                  {copy.modal.title}
                </h2>
                <p className="mt-1 text-xs text-[#6E655F] dark:text-[#A89F96]">{copy.modal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] text-[#6E655F] hover:text-[#1C1917] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] p-1 dark:border-[#2E2924] dark:bg-[#1C1917]">
                <button
                  type="button"
                  data-attr="billing-cycle-monthly"
                  onClick={() => setCycle('MONTHLY')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    cycle === 'MONTHLY'
                      ? 'bg-[#C85A28] text-white'
                      : 'text-[#6E655F] hover:text-[#1C1917] dark:text-[#A89F96]'
                  }`}
                >
                  {copy.modal.monthly}
                </button>
                <button
                  type="button"
                  data-attr="billing-cycle-yearly"
                  onClick={() => setCycle('YEARLY')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    cycle === 'YEARLY'
                      ? 'bg-[#C85A28] text-white'
                      : 'text-[#6E655F] hover:text-[#1C1917] dark:text-[#A89F96]'
                  }`}
                >
                  <span>{copy.modal.yearly}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      cycle === 'YEARLY' ? 'bg-white/20 text-white' : 'bg-[#C85A28]/12 text-[#C85A28]'
                    }`}
                  >
                    {copy.modal.saveBadge}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  data-testid="current-plan-status-pill"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C85A28]/35 bg-[#C85A28]/10 px-3 py-1 text-[11px] font-semibold text-[#C85A28]"
                >
                  <span>
                    {copy.modal.statusPrefix}: {copy.tierNames[currentPlan]}
                    {currentPlan !== 'FREE' && currentPlanCycle ? ` · ${copy.cycleBadges[currentPlanCycle]}` : ''}
                    {currentExpiresStr ? ` · ${copy.modal.expiryPrefix} ${currentExpiresStr}` : ''}
                  </span>
                </span>
                <span className="font-mono-num rounded-full border border-[#E6DDD0] bg-[#FFFFFF] px-3 py-1 text-[11px] font-medium text-[#574F49] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#CFC6BC]">
                  {copy.modal.quotaToday}: {usedToday} / {dailyLimit ?? copy.modal.unlimited}
                </span>
                <button
                  type="button"
                  data-attr="open-billing-history-btn"
                  onClick={onOpenHistory}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#C85A28] hover:underline"
                >
                  <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{copy.modal.historyLink}</span>
                </button>
              </div>
            </div>

            {/* Mobile Quick Plan Tab Switcher */}
            <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-1 dark:border-[#2E2924] dark:bg-[#1C1917] md:hidden">
              {PLAN_ORDER.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  data-attr={`mobile-plan-tab-${tier.toLowerCase()}`}
                  onClick={() => setMobileTab(tier)}
                  className={`min-h-[36px] cursor-pointer rounded-xl text-xs font-semibold transition-colors ${
                    mobileTab === tier
                      ? 'bg-[#C85A28] text-white'
                      : 'text-[#6E655F] dark:text-[#A89F96]'
                  }`}
                >
                  {copy.tierNames[tier]}
                </button>
              ))}
            </div>

            <div className="mt-3 md:hidden">{renderPlanCard(mobileTab, true)}</div>

            {/* Desktop 3-Column Balanced Grid */}
            <div className="mt-5 hidden gap-4 md:grid md:grid-cols-3">
              {PLAN_ORDER.map((tier) => renderPlanCard(tier, false))}
            </div>

            {/* Minimal Luxury Student Pro 6-Month Banner */}
            {onOpenStudentOffer && (
              <div
                data-testid="student-offer-banner"
                className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-[#C85A28]/35 bg-[#FFFFFF] p-4 dark:border-[#C85A28]/40 dark:bg-[#1C1917] sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C85A28]/12 text-[#C85A28]">
                    <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1C1917] dark:text-[#FAF7F2]">
                      {copy.modal.studentBannerTitle}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#6E655F] dark:text-[#A89F96]">
                      {summary?.isStudentVerified ? copy.modal.studentVerifiedBadge : copy.modal.studentBannerDesc}
                    </p>
                  </div>
                </div>
                {summary?.isStudentVerified ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/12 px-3 py-2 text-xs font-bold text-[#15803D] dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>{copy.modal.studentVerifiedBadge}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    data-testid="open-student-offer-btn"
                    onClick={onOpenStudentOffer}
                    className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C85A28] bg-[#C85A28]/10 px-3.5 py-2 text-xs font-bold text-[#C85A28] transition-colors hover:bg-[#C85A28] hover:text-white"
                  >
                    <GraduationCap className="h-4 w-4" strokeWidth={1.75} />
                    <span>{copy.modal.studentBannerBtn}</span>
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
