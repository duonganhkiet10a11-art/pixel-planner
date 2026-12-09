import { useEffect, useState } from 'react';
import { CheckCircle2, Coffee, Pause, Play, RotateCcw } from 'lucide-react';
import type { BreakPreference, Task } from '../../types/models';
import { ANALYTICS_EVENTS, trackEvent } from '../../utils/analytics';
import { addDailyFocusMinutes } from '../../utils/calendarExport';
import { soundManager } from '../../utils/soundManager';
import { getCadenceMinutes } from '../../utils/timeScheduleUtils';
import { BottomSheetModal, LuxuryButton } from '../ui';

interface FocusSessionModalProps {
  task: Task | null;
  today: string;
  breakPreference: BreakPreference;
  onClose: () => void;
  onCompleteTask: (task: Task) => Promise<void>;
}

const PRESETS = [
  { label: '15p Nhanh', focus: 15, rest: 3 },
  { label: '25/5 Pomodoro', focus: 25, rest: 5 },
  { label: '50/10 Deep Work', focus: 50, rest: 10 },
] as const;

export function FocusSessionModal({
  task,
  today,
  breakPreference,
  onClose,
  onCompleteTask,
}: FocusSessionModalProps) {
  const cadence = getCadenceMinutes(breakPreference);
  const [focusMins, setFocusMins] = useState(cadence.focus);
  const [restMins, setRestMins] = useState(cadence.rest);
  const [phase, setPhase] = useState<'focus' | 'rest'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(cadence.focus * 60);
  const [running, setRunning] = useState(false);
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    if (!task) return;
    const c = getCadenceMinutes(breakPreference);
    setFocusMins(c.focus);
    setRestMins(c.rest);
    setPhase('focus');
    setSecondsLeft(c.focus * 60);
    setRunning(false);
  }, [task?.id, breakPreference]);

  useEffect(() => {
    if (!running || !task) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          soundManager.playTaskDone({ force: true });
          if (phase === 'focus') {
            addDailyFocusMinutes(today, focusMins);
            trackEvent(ANALYTICS_EVENTS.FOCUS_SESSION_COMPLETED, {
              minutes: focusMins,
              early: false,
              task_id: task.id,
            });
            setPhase('rest');
            return restMins * 60;
          }
          setPhase('focus');
          return focusMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusMins, phase, restMins, running, task, today]);

  if (!task) return null;

  const totalSecs = (phase === 'focus' ? focusMins : restMins) * 60;
  const progress = Math.max(0, Math.min(1, 1 - secondsLeft / Math.max(1, totalSecs)));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleFinishEarly = async () => {
    if (completing) return;
    setCompleting(true);
    setRunning(false);
    try {
      const elapsedMins = Math.max(1, Math.round((totalSecs - secondsLeft) / 60));
      if (phase === 'focus') addDailyFocusMinutes(today, elapsedMins);
      trackEvent(ANALYTICS_EVENTS.FOCUS_SESSION_COMPLETED, {
        minutes: elapsedMins,
        early: true,
        task_id: task.id,
      });
      if (!task.isCompleted) {
        await onCompleteTask(task);
      }
      onClose();
    } finally {
      setCompleting(false);
    }
  };

  return (
    <BottomSheetModal
      open={Boolean(task)}
      onClose={onClose}
      title={phase === 'focus' ? 'Phiên tập trung sâu' : 'Giờ nghỉ phục hồi'}
      subtitle={task.title}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap justify-center gap-1.5">
          {PRESETS.map((p) => {
            const selected = focusMins === p.focus && restMins === p.rest;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setRunning(false);
                  setFocusMins(p.focus);
                  setRestMins(p.rest);
                  setPhase('focus');
                  setSecondsLeft(p.focus * 60);
                }}
                className={`tactile-btn min-h-[40px] rounded-full border px-3 text-xs font-semibold sm:min-h-[34px] ${
                  selected ? 'tactile-btn-primary' : 'tactile-btn-secondary'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col items-center justify-center py-2">
          <div className="relative flex h-40 w-40 items-center justify-center">
            <svg className="h-40 w-40 -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="8"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-500 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-num text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {mm}:{ss}
              </span>
              <span className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                {phase === 'focus' ? `Nhịp ${focusMins} phút` : `Nghỉ ${restMins} phút`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <LuxuryButton
            variant="primary"
            size="md"
            data-attr="focus-timer-toggle"
            onClick={() => setRunning((r) => !r)}
            leftIcon={running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          >
            {running ? 'Tạm dừng' : 'Bắt đầu'}
          </LuxuryButton>

          <LuxuryButton
            variant="secondary"
            size="md"
            onClick={() => {
              setRunning(false);
              setSecondsLeft((phase === 'focus' ? focusMins : restMins) * 60);
            }}
            leftIcon={<RotateCcw className="h-4 w-4" />}
          >
            Đặt lại
          </LuxuryButton>

          <LuxuryButton
            variant="ghost"
            size="md"
            onClick={() => {
              setRunning(false);
              const next = phase === 'focus' ? 'rest' : 'focus';
              setPhase(next);
              setSecondsLeft((next === 'focus' ? focusMins : restMins) * 60);
            }}
            leftIcon={<Coffee className="h-4 w-4" />}
          >
            {phase === 'focus' ? 'Chuyển sang nghỉ' : 'Về phiên làm'}
          </LuxuryButton>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-3">
          <LuxuryButton
            variant="secondary"
            size="lg"
            fullWidth
            loading={completing}
            data-attr="focus-complete-early"
            onClick={() => void handleFinishEarly()}
            leftIcon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          >
            Hoàn thành sớm &amp; Đánh dấu xong việc
          </LuxuryButton>
        </div>
      </div>
    </BottomSheetModal>
  );
}
