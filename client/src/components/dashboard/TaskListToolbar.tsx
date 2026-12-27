import { useState } from 'react';
import { Award, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Download, ExternalLink, FileSpreadsheet, ListTodo, Plus, Sparkles, Timer, Trash2, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getBillingCopy } from '../../i18n/billingCopy';
import { getRetentionCopy } from '../../i18n/retentionCopy';
import type { PlanTier, Task } from '../../types/models';
import { buildGoogleCalendarUrl, downloadServerIcs, exportTasksToXlsx } from '../../utils/calendarExport';
import { FeatureLockTag } from '../billing/PlanTierBadge';

export type ScheduleViewMode = 'list' | 'timeline' | 'week';
export type TaskViewDensity = 'compact' | 'comfort';

export function SchedulePageHeader({
  viewMode,
  onChangeViewMode,
  onOpenAi,
}: {
  viewMode: ScheduleViewMode;
  onChangeViewMode?: (mode: ScheduleViewMode) => void;
  onOpenAi?: () => void;
}) {
  const { t } = useTranslation();
  const SCHEDULE_MODES: { id: ScheduleViewMode; label: string; Icon: typeof ListTodo }[] = [
    { id: 'list', label: t.workspace.schedule.modeList, Icon: ListTodo },
    { id: 'timeline', label: t.workspace.schedule.modeTimeline, Icon: Timer },
    { id: 'week', label: t.workspace.schedule.modeWeek, Icon: CalendarDays },
  ];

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
            <span>{t.workspace.schedule.backToAi}</span>
          </button>
        )}
        <h2 className="font-editorial hidden text-base font-bold text-[var(--text-primary)] sm:block">
          {t.workspace.schedule.title}
        </h2>
      </div>

      <nav aria-label={t.workspace.schedule.title} className="grid w-full grid-cols-3 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 sm:flex sm:w-auto">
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
              <span className="truncate">{label}</span>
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
  canMultiDayAutoSchedule?: boolean;
  canExportReport?: boolean;
  onMultiDayAutoSchedule?: () => void;
  onExportReport?: () => void;
  onOpenWeeklyRecap?: () => void;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
  onShiftDate: (deltaDays: number) => void;
  onResetToday: () => void;
  onAddTask: () => void;
  onOpenBrainDump?: () => void;
  onDismissSamples?: () => void;
}

export function TaskListToolbar({
  selectedDate,
  todayDate,
  isSampleMode = false,
  tasksToExport,
  canMultiDayAutoSchedule = false,
  canExportReport = false,
  onMultiDayAutoSchedule,
  onExportReport,
  onOpenWeeklyRecap,
  onOpenPlanUpgrade,
  onShiftDate,
  onResetToday,
  onAddTask,
  onOpenBrainDump,
  onDismissSamples,
}: TaskListToolbarProps) {
  const { lang, t, intlLocale } = useTranslation();
  const billingCopy = getBillingCopy(lang);
  const retCopy = getRetentionCopy(lang);
  const [exportOpen, setExportOpen] = useState(false);
  const isToday = selectedDate === todayDate;
  const firstGcalTask = tasksToExport.find((x) => !x.isCompleted) ?? tasksToExport[0];
  const gcalHref = firstGcalTask
    ? buildGoogleCalendarUrl({
        title: firstGcalTask.title,
        dueDate: firstGcalTask.dueDate,
        dueTime: firstGcalTask.dueTime,
        description: firstGcalTask.description,
      })
    : null;

  let formattedDate = selectedDate;
  try {
    formattedDate = new Intl.DateTimeFormat(intlLocale, {
      timeZone: 'Asia/Ho_Chi_Minh',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${selectedDate}T12:00:00+07:00`));
  } catch {
    // keep raw date
  }

  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-editorial text-xl font-semibold leading-snug text-[var(--text-primary)] sm:text-2xl">
            {isToday ? t.workspace.schedule.todayPlan : t.workspace.schedule.dayPlan}
          </h2>
          {isSampleMode && onDismissSamples && (
            <button
              type="button"
              data-attr="dismiss-sample-tasks"
              onClick={onDismissSamples}
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--surface-subtle)] px-2.5 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
            >
              <Trash2 className="h-3 w-3" />
              <span>{t.workspace.schedule.dismissSamples}</span>
            </button>
          )}
        </div>
        <p className="text-xs font-medium capitalize text-[var(--text-muted)]">
          {formattedDate}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end">
        <div className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => onShiftDate(-1)}
            aria-label={t.workspace.schedule.prevDay}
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
            {t.workspace.schedule.todayBtn}
          </button>
          <button
            type="button"
            onClick={() => onShiftDate(1)}
            aria-label={t.workspace.schedule.nextDay}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onMultiDayAutoSchedule && (
            <button
              type="button"
              data-attr="tasklist-multiday-btn"
              onClick={() => {
                if (!canMultiDayAutoSchedule) {
                  onOpenPlanUpgrade?.('ULTRA_PRO');
                  return;
                }
                onMultiDayAutoSchedule();
              }}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[#C85A28]"
            >
              <CalendarRange className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
              <span className="hidden sm:inline">{billingCopy.touchpoints.multiDayBtn}</span>
              {!canMultiDayAutoSchedule && <FeatureLockTag requiredPlan="ULTRA_PRO" />}
            </button>
          )}

          {onOpenBrainDump && (
            <button
              type="button"
              data-attr="tasklist-braindump-btn"
              onClick={onOpenBrainDump}
              title={t.workspace.schedule.brainDump}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)]"
            >
              <Zap className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.workspace.schedule.brainDump}</span>
            </button>
          )}

          <button
            type="button"
            data-attr="tasklist-add-btn"
            onClick={onAddTask}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-semibold text-[var(--accent-contrast)] shadow-2xs transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.workspace.schedule.addTask}</span>
          </button>

          {onOpenWeeklyRecap && (
            <button
              type="button"
              data-attr="tasklist-weekly-recap-btn"
              onClick={onOpenWeeklyRecap}
              title={retCopy.weeklyRecap.openBtn}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[#D96B38] hover:text-[#D96B38]"
            >
              <Award className="h-3.5 w-3.5 text-[#D96B38]" strokeWidth={1.75} />
              <span className="hidden sm:inline">{retCopy.weeklyRecap.openBtn}</span>
            </button>
          )}

          <button
            type="button"
            data-attr="tasklist-quick-ics-btn"
            onClick={() => void downloadServerIcs(tasksToExport, 'day', selectedDate)}
            title={retCopy.calendarSync.downloadIcs}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[#D96B38] hover:text-[#D96B38]"
          >
            <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>{retCopy.calendarSync.icsShort}</span>
          </button>

          {gcalHref && (
            <a
              href={gcalHref}
              target="_blank"
              rel="noopener noreferrer"
              data-attr="tasklist-google-calendar-link"
              title={retCopy.calendarSync.addGoogle}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[#D96B38] hover:text-[#D96B38]"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="hidden sm:inline">{retCopy.calendarSync.gcalShort}</span>
            </a>
          )}

          <div className="relative">
            <button
              type="button"
              data-attr="tasklist-export-toggle"
              aria-label={t.workspace.schedule.exportLabel}
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((v) => !v)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]"
            >
              <FileSpreadsheet className="h-4 w-4" />
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-10 z-30 w-52 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-xl">
                <button
                  type="button"
                  data-attr="export-ics-download"
                  onClick={() => { setExportOpen(false); void downloadServerIcs(tasksToExport, 'week', selectedDate); }}
                  className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                >
                  {t.workspace.schedule.exportIcs}
                </button>
                <button
                  type="button"
                  data-attr="export-xlsx-download"
                  onClick={() => { setExportOpen(false); exportTasksToXlsx(tasksToExport); }}
                  className="flex min-h-[38px] w-full cursor-pointer items-center rounded-xl px-3 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                >
                  {t.workspace.schedule.exportXlsx}
                </button>
                {onExportReport && (
                  <button
                    type="button"
                    data-attr="export-report-ultra-btn"
                    onClick={() => {
                      setExportOpen(false);
                      if (!canExportReport) {
                        onOpenPlanUpgrade?.('ULTRA_PRO');
                        return;
                      }
                      onExportReport();
                    }}
                    className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-[#C85A28]" strokeWidth={1.75} />
                      <span>{billingCopy.touchpoints.exportReportBtn}</span>
                    </span>
                    {!canExportReport && <FeatureLockTag requiredPlan="ULTRA_PRO" />}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
