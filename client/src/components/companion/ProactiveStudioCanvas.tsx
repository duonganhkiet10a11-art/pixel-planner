import { ArrowUpRight, CalendarClock, FolderKanban, Globe, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy } from '../../i18n/panelsCopy';
import { getStudioExtensionCopy } from '../../i18n/studioExtensionCopy';
import { isCrossMidnightShift } from '../../utils/timeScheduleUtils';

interface ProactiveStudioCanvasProps {
  userDisplayName: string;
  workStartHour: string;
  workEndHour: string;
  disabled?: boolean;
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
    <div data-testid="proactive-studio-canvas" className="w-full max-w-2xl space-y-4">
      <div className="space-y-2 text-center">
        <span className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#D96B38]/30 bg-[#D96B38]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#D96B38]">
          <Sparkles className="h-3 w-3" strokeWidth={2} />
          <span>{ext.badge}</span>
        </span>
        <h3 className="font-editorial text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
          {greetingText}
        </h3>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
          {ext.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {ext.cards.map((card) => {
          const Icon = CARD_ICONS[card.id];
          return (
            <button
              key={card.id}
              type="button"
              disabled={disabled}
              data-attr={`studio-action-${card.id}`}
              onClick={() => onTriggerCard(card.id, card.id === 'schedule' ? schedulePrompt : undefined)}
              className="group flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border border-[#E6DFD5] bg-[#FAF8F5] p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#D96B38] hover:shadow-[0_10px_24px_-12px_rgba(217,107,56,0.28)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 [[data-theme='OBSIDIAN_DARK']_&]:border-[#2E2823] [[data-theme='OBSIDIAN_DARK']_&]:bg-[#1D1916]"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[9px] font-bold uppercase tracking-[0.1em] text-[#D96B38]">
                    {card.badge}
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#D96B38]/12 text-[#D96B38] transition-colors group-hover:bg-[#D96B38] group-hover:text-white">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
                  </span>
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
