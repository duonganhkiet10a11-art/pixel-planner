import { useEffect, useState, type FormEvent } from 'react';
import type { TaskCategory, TaskPriority, RepeatType } from '../types/models';
import { BottomSheetModal, ShimmerButton } from './ui';

interface CreateTaskModalProps {
  open: boolean;
  defaultDate: string;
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
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none"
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
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none"
            >
              <option value="HIGH">Cao</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="LOW">Thấp</option>
            </select>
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
              className="font-mono-num w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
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
              className="font-mono-num w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            />
          </div>
          <div className="col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Lặp lại
            </label>
            <select
              value={repeatType}
              onChange={(e) => setRepeatType(e.target.value as RepeatType)}
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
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
          Đánh dấu là sự kiện / ngày quan trọng
        </label>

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
