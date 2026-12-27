import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Download, Flame, Loader2, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getRetentionCopy } from '../../i18n/retentionCopy';
import { apiFetch, canAccessProtectedApi } from '../../lib/api';
import type { Task, WeeklyRecapData } from '../../types/models';
import { getDailyFocusMinutes } from '../../utils/calendarExport';
import { getVietnamToday } from '../../utils/dateTime';
import { renderWeeklyRecapPng } from '../../utils/recapCanvasRenderer';
import { addDaysToDate, parseTaskDurationMinutes } from '../../utils/timeScheduleUtils';
import { BottomSheetModal, LuxuryButton } from '../ui';

function buildLocalFallbackRecap(tasks: Task[], focusStreak: number): WeeklyRecapData {
  const today = getVietnamToday();
  const labels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dates = Array.from({ length: 7 }, (_, i) => addDaysToDate(today, i - 6));
  const hourBuckets = new Map<number, number>();
  let totalDeepWorkMinutes = 0;
  let completedTasksCount = 0;
  let totalTasksCount = 0;

  const dailyBreakdown = dates.map((date) => {
    const dayTasks = tasks.filter((t) => t.dueDate === date);
    const done = dayTasks.filter((t) => t.isCompleted);
    const taskMins = done.reduce((acc, t) => acc + parseTaskDurationMinutes(t, 45), 0);
    const localFocusMins = Math.round(getDailyFocusMinutes(date));
    const minutes = Math.max(taskMins, localFocusMins);
    totalTasksCount += dayTasks.length;
    completedTasksCount += done.length;
    totalDeepWorkMinutes += minutes;
    for (const t of done) {
      if (t.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime)) {
        const h = Number(t.dueTime.slice(0, 2));
        hourBuckets.set(h, (hourBuckets.get(h) ?? 0) + 1);
      }
    }
    const dow = new Date(`${date}T12:00:00+07:00`).getUTCDay();
    return { date, label: labels[dow] ?? date.slice(8), completed: done.length, total: dayTasks.length, minutes };
  });

  let peakHour: number | null = null;
  let peakCount = 0;
  for (const [h, c] of hourBuckets.entries()) {
    if (c > peakCount) {
      peakCount = c;
      peakHour = h;
    }
  }

  return {
    rangeStart: dates[0],
    rangeEnd: dates[6],
    totalDeepWorkMinutes,
    completedTasksCount,
    totalTasksCount,
    completionRatePct: totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0,
    peakProductivityHour: peakHour !== null ? `${String(peakHour).padStart(2, '0')}:00` : null,
    focusStreak,
    dailyBreakdown,
  };
}

interface WeeklyRecapModalProps {
  open: boolean;
  tasks: Task[];
  focusStreak: number;
  isDark?: boolean;
  onClose: () => void;
  onToast?: (title: string, body: string) => void;
}

export function WeeklyRecapModal({
  open,
  tasks,
  focusStreak,
  isDark = false,
  onClose,
  onToast,
}: WeeklyRecapModalProps) {
  const { lang } = useTranslation();
  const copy = getRetentionCopy(lang).weeklyRecap;
  const [data, setData] = useState<WeeklyRecapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const localRecap = buildLocalFallbackRecap(tasks, focusStreak);
    setData(localRecap);
    if (!canAccessProtectedApi()) return;

    setLoading(true);
    void apiFetch('/api/analytics/weekly-recap', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((server: WeeklyRecapData | null) => {
        if (!active || !server) return;
        const merged: WeeklyRecapData =
          server.totalTasksCount > 0 || localRecap.totalTasksCount === 0
            ? {
                ...server,
                focusStreak: Math.max(server.focusStreak, focusStreak),
                totalDeepWorkMinutes: Math.max(server.totalDeepWorkMinutes, localRecap.totalDeepWorkMinutes),
              }
            : { ...localRecap, focusStreak: Math.max(server.focusStreak, focusStreak) };
        setData(merged);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, focusStreak, tasks]);

  const recap = data ?? buildLocalFallbackRecap(tasks, focusStreak);
  const hours = Math.floor(recap.totalDeepWorkMinutes / 60);
  const mins = recap.totalDeepWorkMinutes % 60;
  const maxDayMin = Math.max(45, ...recap.dailyBreakdown.map((d) => d.minutes));

  const handleDownloadPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await renderWeeklyRecapPng(recap, copy, isDark);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixel-planner-recap-${recap.rangeEnd}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast?.(copy.openBtn, copy.pngSaved);
    } finally {
      setExporting(false);
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={copy.title}
      subtitle={`${copy.subtitle} · ${recap.rangeStart} – ${recap.rangeEnd}`}
    >
      <div data-testid="weekly-recap-modal" className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-center">
            <Clock className="mx-auto h-4 w-4 text-[#D96B38]" strokeWidth={1.8} />
            <div className="font-mono-num mt-1 text-base font-bold text-[var(--text-primary)]">
              {hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">{copy.totalDeepWork}</div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-center">
            <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.8} />
            <div className="font-mono-num mt-1 text-base font-bold text-[var(--text-primary)]">
              {recap.completedTasksCount}/{recap.totalTasksCount}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">{copy.completedTasks}</div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-center">
            <Sparkles className="mx-auto h-4 w-4 text-[#D96B38]" strokeWidth={1.8} />
            <div className="font-mono-num mt-1 text-base font-bold text-[var(--text-primary)]">
              {recap.peakProductivityHour || '—'}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">{copy.peakHour}</div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-center">
            <Flame className="mx-auto h-4 w-4 text-[#D96B38]" strokeWidth={1.8} />
            <div className="font-mono-num mt-1 text-base font-bold text-[var(--text-primary)]">
              {recap.focusStreak} {copy.daysUnit}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">{copy.focusStreak}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Award className="h-3.5 w-3.5 text-[#D96B38]" strokeWidth={1.8} />
              <span>{copy.dailyChartTitle}</span>
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-[#D96B38]">
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : `${recap.completionRatePct}%`}
            </span>
          </div>

          <div className="grid grid-cols-7 items-end gap-2 pt-3">
            {recap.dailyBreakdown.map((day) => {
              const pct = Math.max(10, Math.round((day.minutes / maxDayMin) * 100));
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5">
                  <span className="font-mono-num text-[9px] text-[var(--text-muted)]">
                    {day.minutes > 0 ? `${day.minutes}m` : ''}
                  </span>
                  <div className="flex h-24 w-full items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full max-w-[30px] rounded-xl transition-all duration-300 ${
                        day.completed > 0 ? 'bg-[#D96B38]' : 'bg-[var(--border-hairline)]'
                      }`}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-[var(--text-muted)]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <LuxuryButton
          variant="primary"
          size="lg"
          fullWidth
          loading={exporting}
          data-attr="weekly-recap-download-png"
          onClick={() => void handleDownloadPng()}
          leftIcon={<Download className="h-4 w-4" strokeWidth={1.8} />}
        >
          {exporting ? copy.downloadingPng : copy.downloadPng}
        </LuxuryButton>
      </div>
    </BottomSheetModal>
  );
}
