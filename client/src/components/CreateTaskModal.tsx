import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Task, TaskCategory, TaskPriority, RepeatType, UserSetting } from '../types/models';
import { checkScheduleConflict } from '../utils/shiftBriefingUtils';
import {
  TASK_CATEGORY_OPTIONS,
  TASK_PRIORITY_OPTIONS,
  TASK_REPEAT_OPTIONS,
} from '../utils/taskSelectOptions';
import { BottomSheetModal, LuxurySelect, ShimmerButton } from './ui';

interface CreateTaskModalProps {
  open: boolean;
  defaultDate: string;
  existingTasks?: Task[];
  settings?: UserSetting;
  onClose: () => void;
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

export function CreateTaskModal({
  open,
  defaultDate,
  existingTasks = [],
  settings,
  onClose,
  onCreate,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('WORK');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState(defaultDate);
  const [dueTime, setDueTime] = useState('');
  const [repeatType, setRepeatType] = useState<RepeatType>('NONE');
  const [isImportantDay, setIsImportantDay] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setDueDate(defaultDate);
    }
  }, [open, defaultDate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim() || null,
        category,
        priority,
        dueDate: dueDate || defaultDate,
        dueTime: dueTime || null,
        isImportantDay,
        repeatType,
      });
      setTitle('');
      setDescription('');
      setDueTime('');
      setIsImportantDay(false);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Thêm công việc mới"
      subtitle="Thiết lập rõ ràng để AI đồng hành nhắc nhở đúng nhịp"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Tiêu đề công việc
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Hoàn thiện giao diện Bento Grid"
            className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Ghi chú ngắn
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Chi tiết hoặc kết quả mong muốn..."
            className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Nhóm
            </label>
            <LuxurySelect
              label="Nhóm công việc"
              value={category}
              onChange={setCategory}
              options={TASK_CATEGORY_OPTIONS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Ưu tiên
            </label>
            <LuxurySelect
              label="Mức ưu tiên"
              value={priority}
              onChange={setPriority}
              options={TASK_PRIORITY_OPTIONS}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Ngày
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            />
          </div>
          <div className="col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Giờ
            </label>
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            />
          </div>
          <div className="col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Lặp lại
            </label>
            <LuxurySelect
              label="Chu kỳ lặp"
              value={repeatType}
              onChange={setRepeatType}
              options={TASK_REPEAT_OPTIONS}
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={isImportantDay}
            onChange={(e) => setIsImportantDay(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)]"
          />
          Đánh dấu là sự kiện / ngày quan trọng
        </label>

        {dueTime && settings && (() => {
          const conflict = checkScheduleConflict(dueTime, existingTasks.filter((t) => t.dueDate === (dueDate || defaultDate)), settings);
          if (!conflict.hasConflict) return null;
          return (
            <div data-testid="schedule-conflict-warning" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {conflict.reason}
              </span>
              {conflict.suggestedTime && (
                <button
                  type="button"
                  onClick={() => setDueTime(conflict.suggestedTime!)}
                  className="cursor-pointer rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold underline"
                >
                  Dời sang {conflict.suggestedTime}
                </button>
              )}
            </div>
          );
        })()}

        <div className="flex justify-end gap-2 pt-2">
          <ShimmerButton type="button" variant="secondary" onClick={onClose}>
            Hủy
          </ShimmerButton>
          <ShimmerButton type="submit" disabled={!title.trim() || submitting}>
            {submitting ? 'Đang lưu...' : 'Tạo công việc'}
          </ShimmerButton>
        </div>
      </form>
    </BottomSheetModal>
  );
}
