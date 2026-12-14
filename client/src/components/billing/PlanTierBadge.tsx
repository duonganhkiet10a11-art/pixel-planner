import { Crown, Lock, Sparkles, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getBillingCopy } from '../../i18n/billingCopy';
import type { PlanTier } from '../../types/models';

interface PlanTierBadgeProps {
  plan: PlanTier;
  onClick?: () => void;
  compact?: boolean;
}

export function PlanTierBadge({ plan, onClick, compact = false }: PlanTierBadgeProps) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);
  const isUltra = plan === 'ULTRA_PRO';
  const isPro = plan === 'PRO';
  const Icon = isUltra ? Crown : isPro ? Zap : Sparkles;

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="plan-tier-badge"
      data-plan={plan}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border font-semibold transition-colors ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'min-h-[30px] px-2.5 text-[11px]'
      } ${
        isUltra
          ? 'border-[#C85A28] bg-[#C85A28] text-white shadow-2xs'
          : isPro
            ? 'border-[#C85A28]/55 bg-[#C85A28]/12 text-[#C85A28]'
            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#C85A28] hover:text-[#C85A28]'
      }`}
    >
      <Icon className="h-3 w-3 shrink-0" strokeWidth={1.75} />
      <span>{copy.tierNames[plan]}</span>
    </button>
  );
}

export function FeatureLockTag({
  requiredPlan,
  onClick,
}: {
  requiredPlan: Exclude<PlanTier, 'FREE'>;
  onClick?: () => void;
}) {
  const { lang } = useTranslation();
  const copy = getBillingCopy(lang);
  const label = requiredPlan === 'ULTRA_PRO' ? copy.touchpoints.lockUltra : copy.touchpoints.lockPro;

  return (
    <span
      role={onClick ? 'button' : undefined}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
      data-testid={`feature-lock-${requiredPlan.toLowerCase()}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C85A28]/35 bg-[#C85A28]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C85A28]"
    >
      <Lock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
      <span>{label}</span>
    </span>
  );
}
