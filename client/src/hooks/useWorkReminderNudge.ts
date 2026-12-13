import { useCallback, useEffect, useState } from 'react';
import type { Task, UserSetting } from '../types/models';
import { showLocalBrowserNotification } from '../utils/pushManager';
import { soundManager } from '../utils/soundManager';
import { isCrossMidnightShift, parseMinutes } from '../utils/timeScheduleUtils';

export interface InAppNudge {
  id: string;
  title: string;
  body: string;
  task?: Task;
}

const NUDGE_EVENT = 'pp:inapp-nudge';
const SENT_STORAGE_KEY = 'pp_nudged_keys_v1';

function getVietnamHHMM(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

function readSentKeys(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(SENT_STORAGE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function markKeySent(key: string): void {
  try {
    const set = readSentKeys();
    set.add(key);
    window.sessionStorage.setItem(SENT_STORAGE_KEY, JSON.stringify(Array.from(set).slice(-60)));
  } catch {
    /* ignore */
  }
}

export function dispatchInAppNudge(title: string, body: string, task?: Task): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(NUDGE_EVENT, { detail: { title, body, task } }));
}

function buildShiftEncouragement(settings: UserSetting, phase: 'start' | 'end'): { title: string; body: string } {
  const ai = settings.companionName?.trim() || 'Claude';
  const cross = isCrossMidnightShift(settings.workStartHour, settings.workEndHour);
  if (phase === 'start') {
    return {
      title: `${ai} · Bắt đầu ${cross ? 'Ca Đêm' : 'ngày làm việc'} (${settings.workStartHour})`,
      body: cross
        ? 'Giữ ánh sáng dịu, uống ngụm nước ấm và khởi động bằng 1 việc quan trọng nhất trong ca đêm nhé!'
        : 'Chúc bạn một ngày bình tĩnh và rõ ràng — hãy bắt đầu từ đầu việc ưu tiên cao nhất!',
    };
  }
  return {
    title: `${ai} · Tổng kết cuối ca (${settings.workEndHour})`,
    body: cross
      ? 'Đã gần kết thúc Ca Đêm rồi, hãy khép lại các đầu việc dang dở và nghỉ ngơi phục hồi thật tốt nhé.'
      : 'Bạn đã đi qua trọn vẹn khung giờ làm việc hôm nay. Dành thời gian thư giãn và nạp lại năng lượng nhé!',
  };
}

export function useWorkReminderNudge(tasks: Task[], settings: UserSetting, today: string, disabled = false) {
  const [nudge, setNudge] = useState<InAppNudge | null>(null);

  const triggerNudge = useCallback((title: string, body: string, task?: Task) => {
    setNudge({ id: `nudge-${Date.now()}`, title, body, task });
    soundManager.playTaskDone();
    void showLocalBrowserNotification(title, body);
  }, []);

  const dismissNudge = useCallback(() => setNudge(null), []);

  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ title?: string; body?: string; task?: Task }>).detail;
      if (detail?.title && detail?.body) {
        triggerNudge(detail.title, detail.body, detail.task);
      }
    };
    window.addEventListener(NUDGE_EVENT, onCustom);
    return () => window.removeEventListener(NUDGE_EVENT, onCustom);
  }, [triggerNudge]);

  useEffect(() => {
    if (disabled || !settings.motivationEnabled) return undefined;

    const evaluate = () => {
      const nowHHMM = getVietnamHHMM();
      const nowMin = parseMinutes(nowHHMM) ?? 0;
      const sent = readSentKeys();

      // 1. Check due tasks matching current minute (including night-shift early morning tasks)
      for (const t of tasks) {
        if (t.isCompleted || !t.dueTime) continue;
        const dueMin = parseMinutes(t.dueTime);
        if (dueMin === null) continue;
        const isTodayOrNight = t.dueDate === today || (isCrossMidnightShift(settings.workStartHour, settings.workEndHour) && nowMin <= 360);
        if (!isTodayOrNight) continue;
        if (nowMin >= dueMin && nowMin <= dueMin + 1) {
          const key = `task:${t.id}:${today}:${t.dueTime}`;
          if (!sent.has(key)) {
            markKeySent(key);
            const ai = settings.companionName?.trim() || 'Claude';
            triggerNudge(
              `⏰ Đến giờ (${t.dueTime}): ${t.title}`,
              `${ai} nhắc nhẹ: đã đến khung giờ dự kiến — hãy bắt đầu 5 phút đầu tiên thật nhẹ nhàng nhé.`,
              t
            );
            return;
          }
        }
      }

      // 2. Check shift start & shift end encouragement
      const startMin = parseMinutes(settings.workStartHour);
      const endMin = parseMinutes(settings.workEndHour);
      if (startMin !== null && nowMin >= startMin && nowMin <= startMin + 1) {
        const key = `shift-start:${today}:${settings.workStartHour}`;
        if (!sent.has(key)) {
          markKeySent(key);
          const msg = buildShiftEncouragement(settings, 'start');
          triggerNudge(msg.title, msg.body);
          return;
        }
      }
      if (endMin !== null && nowMin >= endMin && nowMin <= endMin + 1) {
        const key = `shift-end:${today}:${settings.workEndHour}`;
        if (!sent.has(key)) {
          markKeySent(key);
          const msg = buildShiftEncouragement(settings, 'end');
          triggerNudge(msg.title, msg.body);
        }
      }
    };

    evaluate();
    const timer = window.setInterval(evaluate, 30_000);
    return () => window.clearInterval(timer);
  }, [disabled, settings, tasks, today, triggerNudge]);

  return { nudge, triggerNudge, dismissNudge };
}
