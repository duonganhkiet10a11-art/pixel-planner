import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  RotateCcw,
} from 'lucide-react';
import type { Task } from '../types/models';
import { useTranslation } from '../i18n/I18nContext';
import { getStudioCopy } from '../i18n/studioCopy';
import { getVietnamToday } from '../utils/dateTime';
import { SelectedDayPanel } from '../components/calendar/SelectedDayPanel';
import { ImportantCountdownCard } from '../components/dashboard/ImportantCountdownCard';
import { BentoCard } from '../components/ui';

export interface CalendarViewProps {
  tasks: Task[];
  importantTasks: Task[];
  onOpenCreateForDate: (date: string) => void;
  onToggleTask: (task: Task) => Promise<void>;
  onEditTask: (task: Task) => void;
  onDeleteTask: (id: string) => Promise<void>;
}

const CATEGORY_DOT_COLORS: Record<Task['category'], string> = {
  WORK: '#60A5FA',
  STUDY: '#D96B38',
  HEALTH: '#34D399',
  PERSONAL: '#FB7185',
};

export function CalendarView({
  tasks,
  importantTasks,
  onOpenCreateForDate,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: CalendarViewProps) {
  const { lang, intlLocale } = useTranslation();
  const cal = getStudioCopy(lang).calendar;
  const today = getVietnamToday();
  const [selectedDate, setSelectedDate] = useState(today);
  const [cursorMonth, setCursorMonth] = useState(() => today.slice(0, 7));
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0.4, y: 8 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
      );
    }, el);
    return () => ctx.revert();
  }, [cursorMonth]);

  const calendarCells = useMemo(() => {
    const [year, month] = cursorMonth.split('-').map(Number);
    const firstDay = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startOffset = (firstDay.getUTCDay() + 6) % 7;

    const cells: { date: string | null; day: number | null }[] = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ date: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ date: dateStr, day: d });
    }
    return cells;
  }, [cursorMonth]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((task) => {
      const list = map.get(task.dueDate) ?? [];
      list.push(task);
      map.set(task.dueDate, list);
    });
    return map;
  }, [tasks]);

  const shiftMonth = (delta: number) => {
    const [year, month] = cursorMonth.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1 + delta, 1));
    setCursorMonth(next.toISOString().slice(0, 7));
  };

  const jumpToToday = () => {
    setCursorMonth(today.slice(0, 7));
    setSelectedDate(today);
  };

  const [yearNum, monthNum] = cursorMonth.split('-').map(Number);
  const monthLabel = new Intl.DateTimeFormat(intlLocale, {
    timeZone: 'Asia/Ho_Chi_Minh',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${yearNum}-${String(monthNum).padStart(2, '0')}-15T12:00:00+07:00`));

  const selectedTasks = tasksByDate.get(selectedDate) ?? [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
      {/* Left / Primary: Luxury 7-Column Bento Calendar */}
      <div className="lg:col-span-7">
        <BentoCard hoverable={false} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold capitalize text-[var(--text-primary)]">
                {monthLabel}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {cal.hint}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={jumpToToday}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] sm:min-h-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {cal.backToday}
              </button>

              <div className="flex items-center gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label={cal.prevMonth}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] sm:h-8 sm:w-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label={cal.nextMonth}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] sm:h-8 sm:w-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] sm:gap-2">
            {cal.weekdays.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div
            ref={gridRef}
            className="grid grid-cols-7 gap-1.5 sm:gap-2.5"
          >
            {calendarCells.map((cell, idx) => {
              if (!cell.date || !cell.day) {
                return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
              }

              const dayTasks = tasksByDate.get(cell.date) ?? [];
              const hasImportant = dayTasks.some((t) => t.isImportantDay);
              const isSelected = cell.date === selectedDate;
              const isToday = cell.date === today;

              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDate(cell.date!)}
                  className={`group relative flex h-14 flex-col items-center justify-between rounded-2xl border p-2 transition-all duration-200 sm:h-16 ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-md'
                      : hasImportant
                        ? 'border-[var(--accent-primary)]/45 bg-[var(--accent-soft)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                        : isToday
                          ? 'border-[var(--accent-primary)]/50 bg-[var(--surface-elevated)] font-bold text-[var(--accent-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={`font-mono-num text-xs font-semibold sm:text-sm ${
                        isToday && !isSelected
                          ? 'text-[var(--accent-primary)]'
                          : ''
                      }`}
                    >
                      {cell.day}
                    </span>

                    {hasImportant && (
                      <Crown
                        className={`h-3 w-3 shrink-0 ${
                          isSelected
                            ? 'text-white'
                            : 'text-[var(--accent-primary)]'
                        }`}
                      />
                    )}
                  </div>

                  {/* Pastel Dots */}
                  <div className="flex w-full items-center justify-center gap-1">
                    {dayTasks.slice(0, 4).map((t) => (
                      <span
                        key={t.id}
                        style={{
                          backgroundColor: isSelected
                            ? 'rgba(255,255,255,0.9)'
                            : CATEGORY_DOT_COLORS[t.category],
                        }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                    ))}
                    {dayTasks.length > 4 && (
                      <span className="font-mono-num text-[9px] opacity-80">
                        +{dayTasks.length - 4}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </BentoCard>
      </div>

      {/* Right / Bottom: Selected Day Details + Dedicated Upcoming Important Countdown */}
      <div className="space-y-6 lg:col-span-5 lg:space-y-8">
        <SelectedDayPanel
          selectedDate={selectedDate}
          tasks={selectedTasks}
          onOpenCreateForDate={onOpenCreateForDate}
          onToggleTask={onToggleTask}
          onEditTask={onEditTask}
          onDeleteTask={onDeleteTask}
        />

        <ImportantCountdownCard
          importantTasks={importantTasks}
          maxItems={10}
          onSelectDate={(date) => {
            setCursorMonth(date.slice(0, 7));
            setSelectedDate(date);
          }}
        />
      </div>
    </div>
  );
}
