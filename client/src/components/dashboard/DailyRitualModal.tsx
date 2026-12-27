import { useState } from 'react';
import { ArrowRight, Award, CheckCircle2, Clock, MoonStar, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../../i18n/panelsCopy';
import { getRetentionCopy } from '../../i18n/retentionCopy';
import type { EnergyPeak, Task } from '../../types/models';
import { getDailyFocusMinutes } from '../../utils/calendarExport';
import { addDaysToDate, getGoldenHourRange, isCrossMidnightShift, parseMinutes, toShiftRelativeMinutes } from '../../utils/timeScheduleUtils';
import { BottomSheetModal, LuxuryButton } from '../ui';

interface DailyRitualModalProps {
  open: boolean;
  today: string;
  tasks: Task[];
  energyPeak: EnergyPeak;
  workStartHour?: string;
  workEndHour?: string;
  onClose: () => void;
  onOpenWeeklyRecap?: () => void;
  onMovePendingToTomorrow: (tomorrowDate: string) => Promise<number>;
}

export function DailyRitualModal({
  open,
  today,
  tasks,
  energyPeak,
  workStartHour = '09:00',
  workEndHour = '18:00',
  onClose,
  onOpenWeeklyRecap,
  onMovePendingToTomorrow,
}: DailyRitualModalProps) {
  const { lang } = useTranslation();
  const r = getPanelsCopy(lang).ritual;
  const recapCopy = getRetentionCopy(lang).weeklyRecap;
  const [moving, setMoving] = useState(false);
  const [movedCount, setMovedCount] = useState<number | null>(null);

  const crossMidnight = isCrossMidnightShift(workStartHour, workEndHour);
  const todayList = tasks.filter((t) => t.dueDate === today);
  const doneList = todayList.filter((t) => t.isCompleted);
  const pendingList = tasks.filter((t) => !t.isCompleted && t.dueDate <= today);
  const completionPct = todayList.length > 0 ? Math.round((doneList.length / todayList.length) * 100) : 0;

  const focusMinutes = getDailyFocusMinutes(today);
  const golden = getGoldenHourRange(energyPeak, workStartHour, workEndHour);
  const timedDone = doneList.filter((t) => {
    const m = toShiftRelativeMinutes(t.dueTime, workStartHour, workEndHour) ?? parseMinutes(t.dueTime);
    return m !== null && m >= golden.start && m <= golden.end;
  });
  const goldenMatchPct = doneList.length > 0
    ? Math.round((timedDone.length / doneList.length) * 100)
    : 0;

  const tomorrow = addDaysToDate(today, 1);

  const handleCarryOver = async () => {
    if (moving || pendingList.length === 0) return;
    setMoving(true);
    try {
      const moved = await onMovePendingToTomorrow(tomorrow);
      setMovedCount(moved);
    } finally {
      setMoving(false);
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={() => {
        setMovedCount(null);
        onClose();
      }}
      title={crossMidnight ? r.titleNight : r.titleDay}
      subtitle={fmtCopy(r.subtitle, { pct: completionPct, done: doneList.length, total: todayList.length, start: workStartHour, end: workEndHour })}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="ceramic-surface rounded-2xl p-3 text-center">
            <CheckCircle2 className="mx-auto h-4 w-4 text-[var(--accent-primary)]" />
            <div className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
              {doneList.length}/{todayList.length}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">{r.statDone}</div>
          </div>

          <div className="ceramic-surface rounded-2xl p-3 text-center">
            <Clock className="mx-auto h-4 w-4 text-[var(--accent-primary)]" />
            <div className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
              {focusMinutes}m
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">{r.statFocus}</div>
          </div>

          <div className="ceramic-surface rounded-2xl p-3 text-center">
            <Sparkles className="mx-auto h-4 w-4 text-[var(--accent-primary)]" />
            <div className="font-mono-num mt-1 text-lg font-bold text-[var(--text-primary)]">
              {goldenMatchPct}%
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">{r.statGolden}</div>
          </div>
        </div>

        {movedCount !== null ? (
          <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4 text-center text-xs font-medium text-[var(--text-primary)]">
            {fmtCopy(r.movedMsg, { count: movedCount, tomorrow })}
          </div>
        ) : pendingList.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
            <MoonStar className="mx-auto mb-1.5 h-5 w-5 text-[var(--accent-primary)]" />
            {r.allDoneMsg}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                {fmtCopy(r.pendingTitle, { count: pendingList.length })}
              </span>
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {fmtCopy(r.moveToDate, { date: tomorrow })}
              </span>
            </div>

            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {pendingList.map((t) => (
                <div
                  key={t.id}
                  className="ceramic-surface flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]">{t.title}</span>
                  {t.dueTime && (
                    <span className="font-mono-num shrink-0 text-[11px] text-[var(--text-muted)]">
                      {t.dueTime}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <LuxuryButton
              variant="primary"
              size="lg"
              fullWidth
              loading={moving}
              data-attr="daily-ritual-carryover"
              onClick={() => void handleCarryOver()}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {fmtCopy(r.carryBtn, { count: pendingList.length, tomorrow })}
            </LuxuryButton>
          </div>
        )}

        {onOpenWeeklyRecap && (
          <LuxuryButton
            variant="secondary"
            size="md"
            fullWidth
            data-attr="ritual-open-weekly-recap"
            onClick={() => {
              onClose();
              onOpenWeeklyRecap();
            }}
            leftIcon={<Award className="h-4 w-4 text-[#D96B38]" strokeWidth={1.8} />}
          >
            {recapCopy.openBtn}
          </LuxuryButton>
        )}
      </div>
    </BottomSheetModal>
  );
}
