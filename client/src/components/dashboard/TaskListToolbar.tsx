import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus, Trash2 } from 'lucide-react';
import type { Task } from '../../types/models';
import { exportTasksToIcs, exportTasksToXlsx } from '../../utils/calendarExport';

export type ScheduleViewMode = 'list' | 'timeline' | 'week';
export type TaskViewDensity = 'compact' | 'comfort';

interface TaskListToolbarProps {
  selectedDate: string;
  todayDate: string;
  isSampleMode?: boolean;
  tasksToExport: Task[];
  onShiftDate: (deltaDays: number) => void;
  onResetToday: () => void;
  onAddTask: () => void;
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
  onDismissSamples,
}: TaskListToolbarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const isToday = selectedDate === todayDate;

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-editorial text-xl font-semibold leading-snug text-[#1F1B18] sm:text-2xl">
            {isToday ? 'Kế hoạch hôm nay' : 'Kế hoạch trong ngày'}
          </h2>
          {isSampleMode && onDismissSamples && (
            <button
              type="button"
              data-attr="dismiss-sample-tasks"
              onClick={onDismissSamples}
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-[#D96B43]/30 bg-[#F5EAE2] px-2.5 text-[11px] font-semibold text-[#D96B43] hover:bg-[#EFE0D5]"
            >
              <Trash2 className="h-3 w-3" />
              <span>Xóa dữ liệu mẫu</span>
            </button>
          )}
        </div>
        <p className="text-xs font-medium capitalize text-[#6E655F]">
          {formatVietnameseFullDate(selectedDate)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {/* < Hôm nay > Date Navigation */}
        <div className="inline-flex items-center rounded-xl border border-[#E8E2D9] bg-white p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => onShiftDate(-1)}
            aria-label="Ngày trước"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#6E655F] hover:bg-[#FAF8F5] hover:text-[#1F1B18]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onResetToday}
            className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors ${
              isToday ? 'text-[#D96B43]' : 'text-[#1F1B18] hover:bg-[#FAF8F5]'
            }`}
          >
            Hôm nay
          </button>
          <button
            type="button"
            onClick={() => onShiftDate(1)}
            aria-label="Ngày tiếp theo"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#6E655F] hover:bg-[#FAF8F5] hover:text-[#1F1B18]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          data-attr="tasklist-add-btn"
          onClick={onAddTask}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl bg-[#D96B43] px-3 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#C55B34]"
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
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E8E2D9] bg-white text-[#6E655F] hover:border-[#D96B43]/50 hover:text-[#1F1B18]"
          >
            <Download className="h-4 w-4" />
          </button>
          {exportOpen && (
            <div className="absolute right-0 top-10 z-30 w-44 rounded-2xl border border-[#E8E2D9] bg-white p-1.5 shadow-xl">
              <button
                type="button"
                data-attr="export-ics-download"
                onClick={() => { setExportOpen(false); exportTasksToIcs(tasksToExport); }}
                className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-xs font-medium text-[#1F1B18] hover:bg-[#FAF8F5]"
              >
                Apple / Google (.ics)
              </button>
              <button
                type="button"
                data-attr="export-xlsx-download"
                onClick={() => { setExportOpen(false); exportTasksToXlsx(tasksToExport); }}
                className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-xs font-medium text-[#1F1B18] hover:bg-[#FAF8F5]"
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
