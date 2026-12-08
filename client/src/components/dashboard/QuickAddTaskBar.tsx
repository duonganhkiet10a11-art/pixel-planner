import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Plus, Star } from 'lucide-react';
import type { Profession, RepeatType, TaskCategory, TaskPriority } from '../../types/models';
import { getProfessionOption, type QuickTaskTemplate } from '../../utils/professionPrompts';
import { shouldPlayKeyTap, soundManager } from '../../utils/soundManager';
import { ShimmerButton } from '../ui';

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
  const professionMeta = getProfessionOption(profession, customRoleTitle);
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

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (shouldPlayKeyTap(e)) {
      soundManager.playKeyTapInstant();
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
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={title}
          onFocus={() => setExpanded(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Thêm nhanh công việc..."
          className="min-h-[44px] min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:min-h-0"
        />
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-label="Mở rộng tùy chọn công việc"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] sm:h-8 sm:w-8"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>
        <ShimmerButton
          type="submit"
          disabled={!title.trim() || submitting}
          className="px-3.5 py-2 text-xs"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Thêm</span>
        </ShimmerButton>
      </div>

      {/* Profession Quick Task Templates */}
      <div className="scrollbar-none mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Mẫu:
        </span>
        {professionMeta.quickTemplates.map((tpl) => (
          <button
            key={tpl.title}
            type="button"
            onClick={() => applyTemplate(tpl)}
            className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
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
                  Giờ làm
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
                  Ưu tiên
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none sm:min-h-0"
                >
                  <option value="HIGH">Cao</option>
                  <option value="MEDIUM">Trung bình</option>
                  <option value="LOW">Thấp</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  Danh mục
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none sm:min-h-0"
                >
                  <option value="WORK">Công việc</option>
                  <option value="STUDY">Học tập</option>
                  <option value="HEALTH">Sức khỏe</option>
                  <option value="PERSONAL">Cá nhân</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  Lặp lại
                </label>
                <select
                  value={repeatType}
                  onChange={(e) => setRepeatType(e.target.value as RepeatType)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none sm:min-h-0"
                >
                  <option value="NONE">Không</option>
                  <option value="DAILY">Hàng ngày</option>
                  <option value="WEEKLY">Hàng tuần</option>
                  <option value="MONTHLY">Hàng tháng</option>
                </select>
              </div>

              <div className="col-span-2 flex items-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => setIsImportantDay((v) => !v)}
                  className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all sm:min-h-0 ${
                    isImportantDay
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-700'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-glass)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      isImportantDay ? 'fill-amber-400 text-amber-500' : ''
                    }`}
                  />
                  Quan trọng
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
