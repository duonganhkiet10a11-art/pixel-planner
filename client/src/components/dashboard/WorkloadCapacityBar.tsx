import type { BreakPreference, EnergyPeak, Task } from '../../types/models';
import { getCadenceMinutes, parseMinutes } from '../../utils/timeScheduleUtils';

interface WorkloadCapacityBarProps {
  tasks: Task[];
  dailyFocusGoal?: number;
  energyPeak?: EnergyPeak;
  breakPreference: BreakPreference;
  workStartHour?: string;
  workEndHour?: string;
}

function getTaskDurationMinutes(task: Task, fallbackMin: number): number {
  const m = task.description?.match(/\[(\d{2,3})p\]/);
  if (m) {
    const val = Number(m[1]);
    if (val >= 10 && val <= 360) return val;
  }
  return fallbackMin;
}

export function WorkloadCapacityBar({
  tasks,
  breakPreference,
  workStartHour = '09:00',
  workEndHour = '18:00',
}: WorkloadCapacityBarProps) {
  const { focus } = getCadenceMinutes(breakPreference);
  const totalMin = tasks.reduce((acc, t) => acc + getTaskDurationMinutes(t, focus), 0);
  const estHours = Math.round((totalMin / 60) * 10) / 10;

  const sMin = parseMinutes(workStartHour) ?? 540;
  const eMin = parseMinutes(workEndHour) ?? 1080;
  const availHours = Math.max(1, Math.round((Math.max(60, eMin - sMin) / 60) * 10) / 10);
  const pct = Math.min(100, Math.round((estHours / availHours) * 100));

  return (
    <div className="space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-[var(--text-primary)]">
          Đã xếp <span className="font-mono-num font-bold text-[var(--text-primary)]">{estHours}h</span>{' '}
          <span className="text-[var(--text-muted)]">/ {availHours}h khả dụng</span>
        </span>
        <span className="font-mono-num font-semibold text-[var(--text-muted)]">{pct}%</span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
        <div
          style={{ width: `${pct}%` }}
          className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
        />
      </div>
    </div>
  );
}
