import { useState } from 'react';
import { CalendarDays, Download, ListTodo, MoonStar, Timer, Wand2 } from 'lucide-react';
import type { Task } from '../../types/models';
import { exportTasksToIcs, exportTasksToXlsx } from '../../utils/calendarExport';
import { LuxuryButton, SpotlightBadge } from '../ui';

export type ScheduleViewMode = 'list' | 'timeline' | 'week';
export type TaskViewDensity = 'compact' | 'comfort';

interface TaskListToolbarProps {
  completedCount: number;
  totalCount: number;
  futureTasksCount: number;
  viewMode: ScheduleViewMode;
  density: TaskViewDensity;
  schedulingAi: boolean;
  tasksToExport: Task[];
  onChangeViewMode: (mode: ScheduleViewMode) => void;
  onChangeDensity: (density: TaskViewDensity) => void;
  onAiSchedule?: () => Promise<void>;
  onOpenDailyRitual?: () => void;
}

export function TaskListToolbar({
  completedCount,
  totalCount,
  futureTasksCount,
  viewMode,
  density,
  schedulingAi,
  tasksToExport,
  onChangeViewMode,
  onChangeDensity,
  onAiSchedule,
  onOpenDailyRitual,
}: TaskListToolbarProps) {
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="font-display truncate text-base font-bold leading-snug text-[var(--text-primary)] sm:text-lg">
            Lịch trình hôm nay
          </h2>
          <SpotlightBadge tone="accent" className="font-mono-num shrink-0 whitespace-nowrap">
            {completedCount}/{totalCount}
          </SpotlightBadge>
          {futureTasksCount > 0 && (
            <span className="hidden text-[11px] font-medium text-[var(--text-muted)] sm:inline">
              +{futureTasksCount} sắp tới
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenDailyRitual && (
            <LuxuryButton
              variant="ghost"
              size="sm"
              data-attr="tasklist-daily-ritual-open"
              onClick={onOpenDailyRitual}
              leftIcon={<MoonStar className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
            >
              Tổng kết
            </LuxuryButton>
          )}

          <div className="relative">
            <LuxuryButton
              variant="secondary"
              size="sm"
              data-attr="tasklist-export-toggle"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((v) => !v)}
              leftIcon={<Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
            >
              Xuất lịch
            </LuxuryButton>
            {exportOpen && (
              <div className="absolute right-0 top-11 z-30 w-44 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-strong)] p-1.5 shadow-xl backdrop-blur-xl sm:top-10">
                <button
                  type="button"
                  data-attr="export-ics-download"
                  onClick={() => {
                    setExportOpen(false);
                    exportTasksToIcs(tasksToExport);
                  }}
                  className="tactile-btn tactile-btn-ghost flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-left text-xs font-medium"
                >
                  <span>Apple / Google (.ics)</span>
                </button>
                <button
                  type="button"
                  data-attr="export-xlsx-download"
                  onClick={() => {
                    setExportOpen(false);
                    exportTasksToXlsx(tasksToExport);
                  }}
                  className="tactile-btn tactile-btn-ghost flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-left text-xs font-medium"
                >
                  <span>Bảng Excel (.xlsx)</span>
                </button>
              </div>
            )}
          </div>

          {onAiSchedule && (
            <LuxuryButton
              variant="secondary"
              size="sm"
              loading={schedulingAi}
              data-attr="tasklist-ai-schedule"
              onClick={() => void onAiSchedule()}
              leftIcon={<Wand2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.7} />}
            >
              {schedulingAi ? 'Đang xếp...' : 'AI Sắp xếp'}
            </LuxuryButton>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Chế độ xem lịch trình"
          className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0.5 text-xs font-medium"
        >
          {(
            [
              { id: 'list', label: 'Danh sách', Icon: ListTodo },
              { id: 'timeline', label: 'Trục giờ', Icon: Timer },
              { id: 'week', label: '7 ngày', Icon: CalendarDays },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-attr={`schedule-view-${id}`}
                onClick={() => onChangeViewMode(id)}
                className={`tactile-btn inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 sm:min-h-[32px] sm:px-3 ${
                  active
                    ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {viewMode === 'list' && (
          <div
            role="group"
            aria-label="Độ chi tiết danh sách"
            className="inline-flex shrink-0 items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0.5 text-xs font-medium"
          >
            {(
              [
                { id: 'compact', label: 'Gọn' },
                { id: 'comfort', label: 'Chi tiết' },
              ] as const
            ).map((item) => {
              const active = density === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeDensity(item.id)}
                  className={`tactile-btn min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 sm:min-h-[32px] ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
