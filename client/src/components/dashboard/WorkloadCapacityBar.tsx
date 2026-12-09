import { AlertTriangle, CheckCircle2, Flame } from 'lucide-react';
import type { BreakPreference, EnergyPeak, Task } from '../../types/models';
import { detectTimeConflicts, getCadenceMinutes, getGoldenHourRange, parseMinutes } from '../../utils/timeScheduleUtils';

interface WorkloadCapacityBarProps {
  tasks: Task[];
  dailyFocusGoal: number;
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  workStartHour?: string;
  workEndHour?: string;
}

export function WorkloadCapacityBar({
  tasks,
  dailyFocusGoal,
  energyPeak,
  breakPreference,
  workStartHour = '09:00',
  workEndHour = '18:00',
}: WorkloadCapacityBarProps) {
  const { focus } = getCadenceMinutes(breakPreference);
  const golden = getGoldenHourRange(energyPeak);
  const conflicts = detectTimeConflicts(tasks, Math.min(focus, 30));
  const pendingCount = tasks.filter((t) => !t.isCompleted).length;
  const completedCount = tasks.length - pendingCount;
  const estHours = Math.round(((tasks.length * focus) / 60) * 10) / 10;

  const sMin = parseMinutes(workStartHour) ?? 540;
  const eMin = parseMinutes(workEndHour) ?? 1080;
  const availHours = Math.max(1, Math.round((Math.max(60, eMin - sMin) / 60) * 10) / 10);

  const timed = tasks.map((t) => parseMinutes(t.dueTime)).filter((m): m is number => m !== null);
  const goldenCount = timed.filter((m) => m >= golden.start && m <= golden.end).length;
  const ratio = Math.min(100, Math.round((tasks.length / Math.max(1, dailyFocusGoal)) * 100));
  const overloaded = estHours > availHours || tasks.length > dailyFocusGoal + 2;

  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/75 px-3.5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
            <Flame className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Đã xếp {estHours}h / {availHours}h khả dụng
          </span>
          {timed.length > 0 && (
            <span className="font-mono-num rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
              {goldenCount}/{timed.length} trong giờ vàng
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {conflicts.size > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              Trùng {conflicts.size} mốc giờ
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {overloaded ? 'Lịch hơi dày' : `Cân bằng · Xong ${completedCount}/${tasks.length}`}
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
        <div
          style={{ width: `${ratio}%` }}
          className={`h-full rounded-full transition-all duration-300 ${
            overloaded ? 'bg-amber-500' : 'bg-[var(--accent-primary)]'
          }`}
        />
      </div>
    </div>
  );
}
