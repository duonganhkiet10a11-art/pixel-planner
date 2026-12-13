import { useState } from 'react';
import { Sparkles, Volume2, X, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getPanelsCopy } from '../../i18n/panelsCopy';
import type { Task, UserSetting } from '../../types/models';
import { buildShiftBriefing } from '../../utils/shiftBriefingUtils';
import { useLocalVoice } from '../../hooks/useLocalVoice';

export function ShiftBriefingCard({
  tasks,
  settings,
  today,
  onOpenBrainDump,
}: {
  tasks: Task[];
  settings: UserSetting;
  today: string;
  onOpenBrainDump: () => void;
}) {
  const { lang } = useTranslation();
  const p = getPanelsCopy(lang).shift;
  const [dismissed, setDismissed] = useState(() => {
    try { return window.sessionStorage.getItem(`pp_brief_dismissed_${today}`) === '1'; } catch { return false; }
  });
  const { speak, speakingId } = useLocalVoice();

  if (dismissed) return null;

  const brief = buildShiftBriefing(tasks, settings, today, lang);

  return (
    <div
      data-testid="shift-briefing-card"
      className="luxury-glass rounded-2xl border border-[var(--accent-border)] p-3.5 text-xs transition-colors duration-300"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--accent-primary)]">
            SHIFT BRIEFING · {brief.isNightShift ? p.nightBadge : p.dayBadge}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
            <span className="truncate sm:hidden">
              {brief.isNightShift ? p.nightName : p.dayName} · {settings.workStartHour || '09:00'}–{settings.workEndHour || '18:00'}
            </span>
            <span className="hidden truncate sm:inline">{brief.shiftLabel}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenBrainDump}
            data-attr="briefing-open-brain-dump"
            className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-surface)] px-2.5 text-[11px] font-semibold text-[var(--accent-primary)] shadow-2xs"
          >
            <Zap className="h-3 w-3" />
            <span>Brain Dump</span>
          </button>
          <button
            type="button"
            onClick={() => speak(brief.spokenSummary, 'shift-brief')}
            aria-label={p.listenAria}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)]"
          >
            <Volume2 className={`h-3.5 w-3.5 ${speakingId === 'shift-brief' ? 'text-[var(--accent-primary)]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDismissed(true);
              try { window.sessionStorage.setItem(`pp_brief_dismissed_${today}`, '1'); } catch { /* noop */ }
            }}
            aria-label={p.dismissAria}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <ul className="mt-2 space-y-1 text-[11px] text-[var(--text-secondary)]">
        {brief.bulletSummary.map((line) => (
          <li key={line} className="flex items-start gap-1.5">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--accent-primary)]" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
