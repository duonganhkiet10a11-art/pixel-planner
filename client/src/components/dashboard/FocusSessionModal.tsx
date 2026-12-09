import { useEffect, useRef, useState } from 'react';
import { Check, FileText, Headphones, Pause, Play, RotateCcw, Target, X } from 'lucide-react';
import type { BreakPreference, Task } from '../../types/models';
import { ANALYTICS_EVENTS, trackEvent } from '../../utils/analytics';
import { addDailyFocusMinutes } from '../../utils/calendarExport';
import { soundManager } from '../../utils/soundManager';
import { cancelFocusNotification, scheduleFocusCompleteNotification } from '../../utils/nativeBridge';
import { getCadenceMinutes } from '../../utils/timeScheduleUtils';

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

export function FocusSessionModal({ task, today, breakPreference, onClose, onCompleteTask }: FocusSessionModalProps) {
  const cadence = getCadenceMinutes(breakPreference);
  const [focusMins, setFocusMins] = useState(cadence.focus);
  const [restMins, setRestMins] = useState(cadence.rest);
  const [phase, setPhase] = useState<'focus' | 'rest'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(cadence.focus * 60);
  const [running, setRunning] = useState(false);
  const [rainOn, setRainOn] = useState(false);
  const [completing, setCompleting] = useState(false);
  const rainCtxRef = useRef<{ ctx: AudioContext; stop: () => void } | null>(null);

  useEffect(() => {
    if (!task) return;
    const c = getCadenceMinutes(breakPreference);
    setFocusMins(c.focus);
    setRestMins(c.rest);
    setPhase('focus');
    setSecondsLeft(c.focus * 60);
    setRunning(true);
    void scheduleFocusCompleteNotification(task.title, c.focus);
    return () => {
      void cancelFocusNotification();
    };
  }, [task?.id, breakPreference]);

  useEffect(() => {
    if (!rainOn || !task) {
      rainCtxRef.current?.stop();
      rainCtxRef.current = null;
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < data.length; i += 1) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 0.45;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.value = 0.14;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      rainCtxRef.current = { ctx, stop: () => { try { src.stop(); void ctx.close(); } catch { /* ignore */ } } };
    } catch { /* audio blocked */ }
    return () => {
      rainCtxRef.current?.stop();
      rainCtxRef.current = null;
    };
  }, [rainOn, task]);

  useEffect(() => {
    if (!running || !task) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          soundManager.playTaskDone({ force: true });
          if (phase === 'focus') {
            addDailyFocusMinutes(today, focusMins);
            trackEvent(ANALYTICS_EVENTS.FOCUS_SESSION_COMPLETED, { minutes: focusMins, early: false, task_id: task.id });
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
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const handleComplete = async () => {
    if (completing) return;
    setCompleting(true);
    setRunning(false);
    setRainOn(false);
    try {
      const elapsedMins = Math.max(1, Math.round((totalSecs - secondsLeft) / 60));
      if (phase === 'focus') addDailyFocusMinutes(today, elapsedMins);
      trackEvent(ANALYTICS_EVENTS.FOCUS_SESSION_COMPLETED, { minutes: elapsedMins, early: true, task_id: task.id });
      if (!task.isCompleted) await onCompleteTask(task);
      onClose();
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-session-title"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-3 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-5 rounded-3xl border border-[#E8E2D9] bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5EAE2] text-[#D96B43]">
              <Target className="h-4 w-4" />
            </span>
            <div>
              <h3 id="focus-session-title" className="font-editorial text-xl font-semibold text-[#1F1B18]">
                Deep Work Focus Session
              </h3>
              <p className="text-xs text-[#6E655F]">
                Tập trung hôm nay, một phiên bản tốt hơn ngày mai.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng phiên tập trung"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6E655F] hover:bg-[#FAF8F5] hover:text-[#1F1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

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
                className={`min-h-[34px] cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors ${
                  selected ? 'bg-[#D96B43] text-white' : 'border border-[#E8E2D9] bg-[#FAF8F5] text-[#6E655F]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Circular Countdown */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative flex h-44 w-44 items-center justify-center">
            <svg className="h-44 w-44 -rotate-90" viewBox="0 0 160 160">
              <circle cx="80" cy="80" r={radius} fill="none" stroke="#F0EAE2" strokeWidth="9" />
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#D96B43"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-500 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-editorial text-4xl font-semibold tracking-tight text-[#1F1B18]">
                {mm}:{ss}
              </span>
              <span className="mt-1 text-xs font-medium text-[#6E655F]">
                {phase === 'focus' ? (running ? 'Đang tập trung' : 'Đã tạm dừng') : `Nghỉ ${restMins} phút`}
              </span>
            </div>
          </div>
        </div>

        {/* Current Task Card */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] px-4 py-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E655F]">
            Nhiệm vụ hiện tại
          </div>
          <div className="mt-1 flex items-center gap-2.5">
            <FileText className="h-4 w-4 shrink-0 text-[#D96B43]" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#1F1B18]">{task.title}</div>
              <div className="text-[11px] text-[#6E655F]">
                Nhịp {focusMins}p tập trung · {restMins}p nghỉ ngắn
              </div>
            </div>
          </div>
        </div>

        {/* Ambient Sound Row */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E8E2D9] bg-white px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Headphones className="h-4 w-4 text-[#1F1B18]" />
            <div>
              <div className="text-xs font-semibold text-[#1F1B18]">Âm thanh nền</div>
              <div className="text-[11px] text-[#6E655F]">Tiếng mưa nhẹ</div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={rainOn}
            aria-label="Bật tắt âm thanh tiếng mưa nhẹ"
            onClick={() => setRainOn((v) => !v)}
            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${
              rainOn ? 'bg-[#D96B43]' : 'bg-[#E2DBD1]'
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                rainOn ? 'left-6' : 'left-1'
              }`}
            />
          </button>
        </div>

        {/* Footer Action Buttons */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 pt-1">
          <button
            type="button"
            data-attr="focus-timer-toggle"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E8E2D9] bg-white px-4 text-xs font-semibold text-[#1F1B18] hover:border-[#D96B43]"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{running ? 'Tạm dừng' : 'Tiếp tục'}</span>
          </button>

          <button
            type="button"
            aria-label="Đặt lại đồng hồ"
            onClick={() => {
              setRunning(false);
              setSecondsLeft((phase === 'focus' ? focusMins : restMins) * 60);
            }}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-[#E8E2D9] bg-white text-[#6E655F] hover:text-[#1F1B18]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={completing}
            data-attr="focus-complete-early"
            onClick={() => void handleComplete()}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D96B43] px-4 text-xs font-semibold text-white shadow-[0_8px_18px_-6px_rgba(217,107,67,0.45)] hover:bg-[#C55B34] disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            <span>Hoàn thành</span>
          </button>
        </div>
      </div>
    </div>
  );
}
