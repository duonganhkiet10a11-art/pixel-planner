import { useState } from 'react';
import { Calendar, Check, MoonStar, MoreHorizontal, Pencil, Play, Plus, Sun, Trash2, Utensils } from 'lucide-react';
import type { BreakPreference, EnergyPeak, Task, TaskCategory } from '../../types/models';
import {
  computeShiftDurationHours,
  formatMinutes,
  getCadenceMinutes,
  getGoldenHourRange,
  isCrossMidnightShift,
  parseMinutes,
  parseRestWindows,
  toShiftRelativeMinutes,
} from '../../utils/timeScheduleUtils';

interface MobileWorkspaceViewProps {
  selectedDate: string;
  tasks: Task[];
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  dailyBriefingNote?: string;
  workStartHour?: string;
  workEndHour?: string;
  isSampleMode?: boolean;
  onToggle: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
  onFocusTask: (task: Task) => void;
  onAddTask: () => void;
  onOpenWeekView?: () => void;
  onDismissSamples?: () => void;
}

const CAT_LABEL: Record<TaskCategory, string> = {
  WORK: 'Làm việc',
  STUDY: 'Học tập',
  HEALTH: 'Sức khỏe',
  PERSONAL: 'Cá nhân',
};

function parseDurationMin(task: Task, fallback: number): number {
  const m = task.description?.match(/\[(\d{2,3})p\]/);
  return m ? Math.min(360, Math.max(15, Number(m[1]))) : fallback;
}

function parseTags(task: Task): string[] {
  const matches = Array.from(task.description?.matchAll(/\[([^\]]+)\]/g) ?? []).map((x) => x[1]);
  const tagBlock = matches.find((b) => !/^\d{2,3}p$/.test(b));
  if (tagBlock) return tagBlock.split('·').map((s) => s.trim()).filter(Boolean).slice(0, 3);
  return [CAT_LABEL[task.category] ?? 'Công việc', task.priority === 'HIGH' ? 'Quan trọng' : 'Tập trung'];
}

export function MobileWorkspaceView({
  selectedDate,
  tasks,
  energyPeak,
  breakPreference,
  dailyBriefingNote,
  workStartHour = '09:00',
  workEndHour = '18:00',
  isSampleMode = false,
  onToggle,
  onEdit,
  onDelete,
  onFocusTask,
  onAddTask,
  onOpenWeekView,
  onDismissSamples,
}: MobileWorkspaceViewProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const crossMidnight = isCrossMidnightShift(workStartHour, workEndHour);
  const { focus } = getCadenceMinutes(breakPreference);
  const golden = getGoldenHourRange(energyPeak, workStartHour, workEndHour);
  const restWindows = parseRestWindows(dailyBriefingNote, workStartHour, workEndHour);
  const totalMin = tasks.reduce((acc, t) => acc + parseDurationMin(t, focus), 0);
  const estHours = Math.round((totalMin / 60) * 10) / 10;
  const availHours = computeShiftDurationHours(workStartHour, workEndHour);
  const pct = Math.min(100, Math.round((estHours / availHours) * 100));
  const remainHours = Math.max(0, Math.round((availHours - estHours) * 10) / 10);

  const dateBadge = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: 'numeric', month: 'short',
  }).format(new Date(`${selectedDate}T12:00:00+07:00`));

  const sortedTasks = [...tasks].sort((a, b) => {
    const ma = toShiftRelativeMinutes(a.dueTime, workStartHour, workEndHour) ?? 9999;
    const mb = toShiftRelativeMinutes(b.dueTime, workStartHour, workEndHour) ?? 9999;
    return ma - mb;
  });
  const lunchRest = restWindows[0];
  let shownMidnightDivider = false;

  return (
    <div className="space-y-3 md:hidden" data-attr="mobile-workspace-view">
      {/* Tổng quan ngày */}
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_10px_28px_-12px_rgba(31,27,24,0.08)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--text-primary)]">Tổng quan ngày</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-[var(--text-muted)]">
            <span>{dateBadge}</span>
            <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          </span>
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="text-base font-bold text-[var(--text-primary)]">
            Đã xếp <span className="font-mono-num text-[var(--accent-primary)]">{estHours}h</span>{' '}
            <span className="text-sm font-normal text-[var(--text-muted)]">/ {availHours}h khả dụng</span>
          </span>
          <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">{pct}%</span>
        </div>

        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
          <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300" />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-muted)]">
          <span>Còn {remainHours}h trống · Làm tốt lắm!</span>
          <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)]">
            <Sun className="h-3 w-3" /> Ngày hiệu quả đang chờ bạn!
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        {isSampleMode && onDismissSamples ? (
          <button type="button" onClick={onDismissSamples} className="text-[11px] font-semibold text-[var(--accent-primary)] underline">
            Xóa dữ liệu mẫu
          </button>
        ) : <span />}
        {onOpenWeekView && (
          <button
            type="button"
            onClick={onOpenWeekView}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Xem lịch tuần &rsaquo;</span>
          </button>
        )}
      </div>

      {/* Vertical Task Cards */}
      <div className="space-y-2.5">
        {sortedTasks.map((task) => {
          const m = parseMinutes(task.dueTime);
          const shiftMin = toShiftRelativeMinutes(task.dueTime, workStartHour, workEndHour);
          const needsMidnightHeader =
            crossMidnight && !shownMidnightDivider && shiftMin !== null && shiftMin >= 1440;
          if (needsMidnightHeader) shownMidnightDivider = true;
          const durMin = parseDurationMin(task, focus);
          const endStr = m !== null ? formatMinutes(m + durMin) : '';
          const isGolden = shiftMin !== null && shiftMin >= golden.start && shiftMin <= golden.end;
          const tags = parseTags(task);
          const menuOpen = openMenuId === task.id;

          return (
            <div key={task.id} className="space-y-2.5">
              {needsMidnightHeader && (
                <div className="flex items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-[11px] font-bold text-[var(--accent-primary)]">
                  <MoonStar className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-mono-num">00:00 · Ngày kế tiếp</span>
                </div>
              )}
              <div
                className={`relative rounded-3xl border p-4 shadow-[0_8px_22px_-12px_rgba(31,27,24,0.08)] ${
                  isGolden ? 'border-[var(--accent-border)] border-l-4 border-l-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
              <div className="flex items-start gap-3">
                <div className={`font-mono-num w-12 shrink-0 pt-0.5 text-center text-xs font-bold leading-relaxed ${isGolden ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'}`}>
                  <div>{task.dueTime || '--:--'}</div>
                  {endStr && <div className="text-[10px] font-normal text-[var(--text-muted)]">–</div>}
                  {endStr && <div>{endStr}</div>}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-start gap-1.5">
                    <span className={`min-w-0 flex-1 break-words line-clamp-2 pr-2 text-sm font-bold ${task.isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                      {task.title}
                    </span>
                    {isGolden && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                        <Sun className="h-2.5 w-2.5" /> Giờ vàng
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tg) => (
                      <span key={tg} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        {tg}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    aria-label={`Tùy chọn ${task.title}`}
                    onClick={() => setOpenMenuId(menuOpen ? null : task.id)}
                    className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 top-12 z-30 w-40 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-xs shadow-xl">
                      {!task.isCompleted && (
                        <button type="button" onClick={() => { setOpenMenuId(null); onFocusTask(task); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-canvas)]">
                          <Play className="h-3.5 w-3.5 fill-current" /> Tập trung
                        </button>
                      )}
                      <button type="button" onClick={() => { setOpenMenuId(null); onToggle(task); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]">
                        <Check className="h-3.5 w-3.5" /> {task.isCompleted ? 'Mở lại' : 'Hoàn thành'}
                      </button>
                      <button type="button" onClick={() => { setOpenMenuId(null); onEdit(task); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]">
                        <Pencil className="h-3.5 w-3.5" /> Chỉnh sửa
                      </button>
                      <button type="button" onClick={() => { setOpenMenuId(null); onDelete(task.id); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 font-medium text-rose-600 hover:bg-rose-50">
                        <Trash2 className="h-3.5 w-3.5" /> Xóa
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            </div>
          );
        })}

        {lunchRest && (
          <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-[0_8px_22px_-12px_rgba(31,27,24,0.06)]">
            <div className="flex items-start gap-3">
              <div className="font-mono-num w-12 shrink-0 text-center text-xs font-bold text-[var(--text-primary)]">
                <div>{formatMinutes(lunchRest.start)}</div>
                <div className="text-[10px] font-normal text-[var(--text-muted)]">–</div>
                <div>{formatMinutes(lunchRest.end)}</div>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                  <Utensils className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>{crossMidnight ? 'Nghỉ giữa ca' : 'Nghỉ trưa'}</span>
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {crossMidnight ? 'Thư giãn mắt, uống nước, nạp năng lượng' : 'Ăn uống, nghỉ ngơi, nạp năng lượng'}
                </div>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onAddTask}
          className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-primary)]">
            <Plus className="h-3.5 w-3.5" />
          </span>
          <span>Thêm khung thời gian</span>
        </button>
      </div>
    </div>
  );
}
