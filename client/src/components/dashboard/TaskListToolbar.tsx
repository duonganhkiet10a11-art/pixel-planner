import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Download, ListTodo, Plus, Sparkles, Timer, Trash2, Zap } from 'lucide-react';
import type { Task } from '../../types/models';
import { exportTasksToIcs, exportTasksToXlsx } from '../../utils/calendarExport';

export type ScheduleViewMode = 'list' | 'timeline' | 'week';
export type TaskViewDensity = 'compact' | 'comfort';

const SCHEDULE_MODES: { id: ScheduleViewMode; label: string; Icon: typeof ListTodo }[] = [
  { id: 'list', label: 'Danh sách', Icon: ListTodo },
  { id: 'timeline', label: 'Trục giờ', Icon: Timer },
  { id: 'week', label: 'Lịch tuần', Icon: CalendarDays },
];

export function SchedulePageHeader({
  viewMode,
  onChangeViewMode,
  onOpenAi,
}: {
  viewMode: ScheduleViewMode;
  onChangeViewMode?: (mode: ScheduleViewMode) => void;
  onOpenAi?: () => void;
}) {
  return (
    <div
      data-attr="schedule-page-header"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-2 shadow-2xs backdrop-blur-md sm:px-4"
    >
      <div className="flex items-center gap-2">
        {onOpenAi && (
          <button
            type="button"
            data-attr="schedule-back-ai"
            onClick={onOpenAi}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-primary)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Trợ lý AI</span>
          </button>
        )}
        <h2 className="font-editorial hidden text-base font-bold text-[var(--text-primary)] sm:block">
          Lịch trình
        </h2>
      </div>

      <nav aria-label="Chế độ xem lịch trình" className="grid w-full grid-cols-3 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 sm:flex sm:w-auto">
        {SCHEDULE_MODES.map(({ id, label, Icon }) => {
          const active = viewMode === id;
          return (
            <button
              key={id}
              type="button"
              data-attr={`schedule-mode-${id}`}
              aria-pressed={active}
              onClick={() => onChangeViewMode?.(id)}
              className={`inline-flex min-h-[32px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-xs ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

interface TaskListToolbarProps {
  selectedDate: string;
  todayDate: string;
  isSampleMode?: boolean;
  tasksToExport: Task[];
  onShiftDate: (deltaDays: number) => void;
  onResetToday: () => void;
  onAddTask: () => void;
  onOpenBrainDump?: () => void;
  onDismissSamples?: () => void;
}

function formatVietnameseFullDate(dateStr: string): string {
  try {
    const dt = new Date(`${dateStr}T12:00:00+07:00`);
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return dateStr;
  }
}

export function TaskListToolbar({
  selectedDate,
  todayDate,
  isSampleMode = false,
  tasksToExport,
  onShiftDate,
  onResetToday,
  onAddTask,
  onOpenBrainDump,
  onDismissSamples,
}: TaskListToolbarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const isToday = selectedDate === todayDate;

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-editorial text-xl font-semibold leading-snug text-[var(--text-primary)] sm:text-2xl">
            {isToday ? 'Kế hoạch hôm nay' : 'Kế hoạch trong ngày'}
          </h2>
          {isSampleMode && onDismissSamples && (
            <button
              type="button"
              data-attr="dismiss-sample-tasks"
              onClick={onDismissSamples}
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--surface-subtle)] px-2.5 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa dữ liệu mẫu</span>
            </button>
          )}
        </div>
        <p className="text-xs font-medium capitalize text-[var(--text-muted)]">
          {formatVietnameseFullDate(selectedDate)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {/* < Hôm nay > Date Navigation */}
        <div className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => onShiftDate(-1)}
            aria-label="Ngày trước"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onResetToday}
            className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors ${
              isToday ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
            }`}
          >
            Hôm nay
          </button>
          <button
            type="button"
            onClick={() => onShiftDate(1)}
            aria-label="Ngày tiếp theo"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {onOpenBrainDump && (
          <button
            type="button"
            data-attr="tasklist-braindump-btn"
            onClick={onOpenBrainDump}
            title="Brain Dump · Đổ nhanh suy nghĩ vào lịch"
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)]"
          >
            <Zap className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Brain Dump</span>
          </button>
        )}

        <button
          type="button"
          data-attr="tasklist-add-btn"
          onClick={onAddTask}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-contrast)] shadow-2xs transition-colors hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm việc</span>
        </button>

        <div className="relative">
          <button
            type="button"
            data-attr="tasklist-export-toggle"
            aria-label="Xuất lịch"
            aria-expanded={exportOpen}
            onClick={() => setExportOpen((v) => !v)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-4 w-4" />
          </button>
          {exportOpen && (
            <div className="absolute right-0 top-10 z-30 w-44 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
              <button
                type="button"
                data-attr="export-ics-download"
                onClick={() => { setExportOpen(false); exportTasksToIcs(tasksToExport); }}
                className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
              >
                Apple / Google (.ics)
              </button>
              <button
                type="button"
                data-attr="export-xlsx-download"
                onClick={() => { setExportOpen(false); exportTasksToXlsx(tasksToExport); }}
                className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
              >
                Bảng Excel (.xlsx)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
