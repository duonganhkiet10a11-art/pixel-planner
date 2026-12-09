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
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const estHours = Math.round(((tasks.length * focus) / 60) * 10) / 10;

  const sMin = parseMinutes(workStartHour) ?? 540;
  const eMin = parseMinutes(workEndHour) ?? 1080;
  const availHours = Math.max(1, Math.round((Math.max(60, eMin - sMin) / 60) * 10) / 10);

  const timed = tasks.map((t) => parseMinutes(t.dueTime)).filter((m): m is number => m !== null);
  const goldenCount = timed.filter((m) => m >= golden.start && m <= golden.end).length;
  const pct = Math.min(100, Math.round((estHours / availHours) * 100));
  const overloaded = estHours > availHours || tasks.length > dailyFocusGoal + 2;

  return (
    <div className="rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1B18]">
            <Flame className="h-3.5 w-3.5 text-[#D96B43]" />
            <span>Đã xếp</span>
            <span className="font-mono-num text-[#D96B43]">{estHours}h</span>
            <span>/ {availHours}h khả dụng</span>
          </span>
          {timed.length > 0 && (
            <span className="font-mono-num rounded-full bg-[#F5EAE2] px-2.5 py-0.5 text-[11px] font-semibold text-[#D96B43]">
              {goldenCount}/{timed.length} giờ vàng
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {conflicts.size > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              Trùng {conflicts.size} mốc
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {overloaded ? 'Lịch hơi dày' : `Cân bằng · ${completedCount}/${tasks.length}`}
            </span>
          )}
          <span className="font-mono-num font-bold text-[#1F1B18]">{pct}%</span>
        </div>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8E2D9]">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full transition-all duration-300 ${
            overloaded ? 'bg-amber-500' : 'bg-[#D96B43]'
          }`}
        />
      </div>
    </div>
  );
}
