import { useEffect, useState, type FormEvent } from 'react';
import { Repeat } from 'lucide-react';
import type {
  RepeatType,
  Task,
  TaskCategory,
  TaskPriority,
} from '../types/models';
import { BottomSheetModal, ShimmerButton } from './ui';

interface EditTaskModalProps {
  task: Task | null;
  onClose: () => void;
  onSave: (id: string, patch: Partial<Task>) => Promise<void>;
}

export function EditTaskModal({ task, onClose, onSave }: EditTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('WORK');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [repeatType, setRepeatType] = useState<RepeatType>('NONE');
  const [isImportantDay, setIsImportantDay] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? '');
    setCategory(task.category);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setDueTime(task.dueTime ?? '');
    setRepeatType(task.repeatType);
    setIsImportantDay(task.isImportantDay);
  }, [task]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!task || !title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(task.id, {
        title: title.trim(),
        description: description.trim() || null,
        category,
        priority,
        dueDate,
        dueTime: dueTime || null,
        repeatType,
        isImportantDay,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleStopRecurrence = async () => {
    if (!task || repeatType === 'NONE' || saving) return;
    setSaving(true);
    setRepeatType('NONE');
    try {
      await onSave(task.id, { repeatType: 'NONE' });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheetModal
      open={Boolean(task)}
      onClose={onClose}
      title="Chỉnh sửa công việc"
      subtitle="Cập nhật chi tiết và đồng bộ tức thì"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Tiêu đề
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Ghi chú
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Danh mục
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <option value="WORK">Công việc</option>
              <option value="STUDY">Học tập</option>
              <option value="HEALTH">Sức khỏe</option>
              <option value="PERSONAL">Cá nhân</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Ưu tiên
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <option value="HIGH">Cao</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="LOW">Thấp</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Ngày
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="font-mono-num w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Giờ
            </label>
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="font-mono-num w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Lặp lại
            </label>
            <select
              value={repeatType}
              onChange={(e) => setRepeatType(e.target.value as RepeatType)}
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="NONE">Không</option>
              <option value="DAILY">Hàng ngày</option>
              <option value="WEEKLY">Hàng tuần</option>
              <option value="MONTHLY">Hàng tháng</option>
            </select>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={isImportantDay}
            onChange={(e) => setIsImportantDay(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)]"
          />
          Đánh dấu là Ngày quan trọng
        </label>

        {repeatType !== 'NONE' && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleStopRecurrence()}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/8 px-3.5 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/15 disabled:opacity-50"
          >
            <Repeat className="h-3.5 w-3.5" strokeWidth={1.6} />
            Tắt lặp lại nhanh (chuyển về Không lặp)
          </button>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <ShimmerButton type="button" variant="secondary" onClick={onClose}>
            Hủy
          </ShimmerButton>
          <ShimmerButton type="submit" disabled={!title.trim() || saving}>
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </ShimmerButton>
        </div>
      </form>
    </BottomSheetModal>
  );
}
