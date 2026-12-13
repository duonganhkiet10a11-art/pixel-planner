import { useEffect } from 'react';
import { BellRing, Play, X } from 'lucide-react';
import type { InAppNudge } from '../../hooks/useWorkReminderNudge';
import type { Task } from '../../types/models';

export function InAppNudgeToast({
  nudge,
  onDismiss,
  onFocusTask,
}: {
  nudge: InAppNudge | null;
  onDismiss: () => void;
  onFocusTask?: (task: Task) => void;
}) {
  useEffect(() => {
    if (!nudge) return undefined;
    const timer = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [nudge, onDismiss]);

  if (!nudge) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="inapp-nudge-toast"
      className="luxury-glass fixed inset-x-3 top-16 z-[160] mx-auto w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl p-3.5 shadow-2xl md:inset-x-auto md:bottom-5 md:right-5 md:top-auto md:mx-0"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
          <BellRing className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-xs font-bold text-[var(--text-primary)]">{nudge.title}</div>
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">{nudge.body}</p>
          {nudge.task && onFocusTask && (
            <button
              type="button"
              onClick={() => {
                onFocusTask(nudge.task!);
                onDismiss();
              }}
              className="mt-1 inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full bg-[var(--accent-primary)] px-3 text-[11px] font-semibold text-[var(--accent-contrast)]"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Bắt đầu Deep Work</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
