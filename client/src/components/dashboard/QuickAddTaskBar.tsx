import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Plus, Star } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getStudioCopy } from '../../i18n/studioCopy';
import type { Profession, RepeatType, TaskCategory, TaskPriority } from '../../types/models';
import { getProfessionOption, type QuickTaskTemplate } from '../../utils/professionPrompts';
import {
  getTaskCategoryOptions,
  getTaskPriorityOptions,
  getTaskRepeatOptions,
} from '../../utils/taskSelectOptions';
import { LuxuryButton, LuxurySelect } from '../ui';

interface QuickAddTaskBarProps {
  defaultDate: string;
  profession?: Profession;
  customRoleTitle?: string | null;
  onTypingChange: (typing: boolean) => void;
  onCreate: (payload: {
    title: string;
    description: string | null;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string;
    dueTime: string | null;
    isImportantDay: boolean;
    repeatType: RepeatType;
  }) => Promise<void>;
}

export function QuickAddTaskBar({
  defaultDate,
  profession,
  customRoleTitle,
  onTypingChange,
  onCreate,
}: QuickAddTaskBarProps) {
  const { lang, t } = useTranslation();
  const tk = getStudioCopy(lang).task;
  const professionMeta = getProfessionOption(profession, customRoleTitle, lang);
  const [title, setTitle] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [category, setCategory] = useState<TaskCategory>('WORK');
  const [repeatType, setRepeatType] = useState<RepeatType>('NONE');
  const [isImportantDay, setIsImportantDay] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const typingTimerRef = useRef<number | null>(null);
  const wasTypingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const setTypingState = (active: boolean) => {
    if (wasTypingRef.current !== active) {
      wasTypingRef.current = active;
      onTypingChange(active);
    }
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!expanded && val.trim().length > 0) setExpanded(true);
    const hasText = val.trim().length > 0;
    setTypingState(hasText);
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
    }
    if (hasText) {
      typingTimerRef.current = window.setTimeout(() => {
        setTypingState(false);
      }, 900);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setTypingState(false);
    try {
      await onCreate({
        title: trimmed,
        description: null,
        category,
        priority,
        dueDate: defaultDate,
        dueTime: dueTime || null,
        isImportantDay,
        repeatType,
      });
      setTitle('');
      setDueTime('');
      setIsImportantDay(false);
      setRepeatType('NONE');
      setExpanded(false);
    } finally {
      setSubmitting(false);
    }
  };

  const applyTemplate = (tpl: QuickTaskTemplate) => {
    setTitle(tpl.title);
    setCategory(tpl.category);
    setPriority(tpl.priority);
    setDueTime(tpl.dueTime ?? '');
    setExpanded(true);
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 p-3 shadow-xs transition-colors focus-within:border-[var(--accent-primary)]"
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <input
          type="text"
          value={title}
          onFocus={() => setExpanded(true)}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder={fmtCopy(tk.quickPh, { date: defaultDate })}
          className="min-h-[44px] min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:min-h-0"
        />
        <LuxuryButton
          variant="ghost"
          size="icon"
          onClick={() => setExpanded((prev) => !prev)}
          aria-label={tk.workHour}
          aria-expanded={expanded}
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </LuxuryButton>
        <LuxuryButton
          type="submit"
          variant="primary"
          size="sm"
          disabled={!title.trim() || submitting}
          leftIcon={<Plus className="h-4 w-4" />}
        >
          {t.workspace.schedule.addTask}
        </LuxuryButton>
      </div>

      {/* Profession Quick Task Templates */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
          {tk.quickTemplates}
        </span>
        {professionMeta.quickTemplates.map((tpl) => (
          <button
            key={tpl.title}
            type="button"
            onClick={() => applyTemplate(tpl)}
            className="tactile-btn tactile-btn-secondary min-h-[44px] whitespace-nowrap rounded-full px-3 py-1 text-left text-xs font-medium active:scale-[0.98] sm:min-h-[34px]"
          >
            + {tpl.title}
          </button>
        ))}
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  {tk.workHour}
                </label>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none sm:min-h-0"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  {tk.prioLabel}
                </label>
                <LuxurySelect
                  size="sm"
                  label={tk.prioLabel}
                  value={priority}
                  onChange={setPriority}
                  options={getTaskPriorityOptions(lang)}
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  {tk.catLabel}
                </label>
                <LuxurySelect
                  size="sm"
                  label={tk.catLabel}
                  value={category}
                  onChange={setCategory}
                  options={getTaskCategoryOptions(lang)}
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  {tk.repeatLabel}
                </label>
                <LuxurySelect
                  size="sm"
                  label={tk.repeatLabel}
                  value={repeatType}
                  onChange={setRepeatType}
                  options={getTaskRepeatOptions(lang)}
                />
              </div>

              <div className="col-span-2 flex items-end sm:col-span-1">
                <button
                  type="button"
                  aria-pressed={isImportantDay}
                  onClick={() => setIsImportantDay((v) => !v)}
                  className={`tactile-btn flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold active:scale-[0.98] sm:min-h-[36px] ${
                    isImportantDay
                      ? 'border-amber-400/55 bg-amber-400/15 text-amber-800'
                      : 'tactile-btn-secondary'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isImportantDay ? 'fill-amber-400 text-amber-500' : ''
                    }`}
                  />
                  <span>{tk.importantShort}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
