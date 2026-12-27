import { ArrowUpRight, CalendarClock, FolderKanban, Globe, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy } from '../../i18n/panelsCopy';
import { getStudioExtensionCopy } from '../../i18n/studioExtensionCopy';
import { isCrossMidnightShift } from '../../utils/timeScheduleUtils';
import type { PlanTier } from '../../types/models';
import { FeatureLockTag } from '../billing/PlanTierBadge';

interface ProactiveStudioCanvasProps {
  userDisplayName: string;
  workStartHour: string;
  workEndHour: string;
  disabled?: boolean;
  canWebScan?: boolean;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onTriggerCard: (cardId: 'schedule' | 'disk' | 'audit', autoPrompt?: string) => void;
}

const CARD_ICONS = {
  schedule: CalendarClock,
  disk: FolderKanban,
  audit: Globe,
} as const;

/** Empty-chat Proactive Studio Canvas featuring user shift greeting and 3 one-tap action cards. */
export function ProactiveStudioCanvas({
  userDisplayName,
  workStartHour,
  workEndHour,
  disabled = false,
  canWebScan = true,
  onOpenPlanUpgrade,
  onTriggerCard,
}: ProactiveStudioCanvasProps) {
  const { lang } = useTranslation();
  const ext = getStudioExtensionCopy(lang).proactiveStudio;
  const isNight = isCrossMidnightShift(workStartHour, workEndHour);

  const greetingText = fmtCopy(isNight ? ext.greetingNight : ext.greetingDay, {
    name: userDisplayName,
    start: workStartHour,
    end: workEndHour,
  });
  const schedulePrompt = fmtCopy(isNight ? ext.schedulePromptNight : ext.schedulePromptDay, {
    start: workStartHour,
    end: workEndHour,
  });

  return (
    <div data-testid="proactive-studio-canvas" className="w-full max-w-2xl space-y-3">
      <div className="space-y-1.5 text-center">
        <span className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#D96B38]/30 bg-[#D96B38]/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#D96B38]">
          <Sparkles className="h-3 w-3" strokeWidth={2} />
          <span>{ext.badge}</span>
        </span>
        <h3 className="font-editorial text-lg font-semibold text-[var(--text-primary)] sm:text-xl">
          {greetingText}
        </h3>
        <p className="mx-auto max-w-md text-[11.5px] leading-relaxed text-[var(--text-muted)]">
          {ext.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {ext.cards.map((card) => {
          const Icon = CARD_ICONS[card.id];
          const lockedPro = card.id === 'audit' && !canWebScan;
          return (
            <button
              key={card.id}
              type="button"
              disabled={disabled}
              data-attr={`studio-action-${card.id}`}
              onClick={() => {
                if (lockedPro && onOpenPlanUpgrade) {
                  onOpenPlanUpgrade('PRO');
                  return;
                }
                onTriggerCard(card.id, card.id === 'schedule' ? schedulePrompt : undefined);
              }}
              className="group flex cursor-pointer flex-col justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#D96B38] hover:shadow-[0_10px_24px_-12px_rgba(217,107,56,0.28)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono-num whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.06em] text-[#D96B38]">
                    {card.badge}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {lockedPro && <FeatureLockTag requiredPlan="PRO" />}
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#D96B38]/12 text-[#D96B38] transition-colors group-hover:bg-[#D96B38] group-hover:text-white">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
                    </span>
                  </div>
                </div>
                <div className="text-xs font-bold leading-snug text-[var(--text-primary)]">
                  {card.title}
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {card.description}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D96B38] transition-transform group-hover:translate-x-0.5">
                <span>{card.cta}</span>
                <ArrowUpRight className="h-3 w-3" strokeWidth={2} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
