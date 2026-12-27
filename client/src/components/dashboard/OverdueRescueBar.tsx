import { useState } from 'react';
import { CalendarClock, Loader2 } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getRetentionCopy } from '../../i18n/retentionCopy';

interface OverdueRescueBarProps {
  overdueCount: number;
  onRescue: () => Promise<void>;
}

export function OverdueRescueBar({ overdueCount, onRescue }: OverdueRescueBarProps) {
  const { lang, fmt } = useTranslation();
  const copy = getRetentionCopy(lang).overdueRescue;
  const [busy, setBusy] = useState(false);

  if (overdueCount <= 0) return null;

  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onRescue();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="overdue-rescue-bar"
      className="flex flex-col gap-2 rounded-2xl border border-[#D96B38]/28 bg-[#D96B38]/8 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-2 text-[var(--text-primary)]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#D96B38]/14 text-[#D96B38]">
          <CalendarClock className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <div className="truncate font-semibold">{copy.label}</div>
          <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
            {fmt(copy.countLabel, { count: overdueCount })}
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        data-attr="overdue-rescue-btn"
        onClick={() => void handleClick()}
        className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#C8724B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B2603B] disabled:opacity-65"
      >
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>{busy ? copy.working : copy.cta}</span>
      </button>
    </div>
  );
}
