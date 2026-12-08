import { useEffect, useState } from 'react';
import { getVietnamClock } from '../../utils/dateTime';
import { BentoCard } from '../ui';

interface ClockProgressCardProps {
  completedCount: number;
  totalCount: number;
}

export function ClockProgressCard({
  completedCount,
  totalCount,
}: ClockProgressCardProps) {
  const [clock, setClock] = useState(() => getVietnamClock());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(getVietnamClock());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const progress =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const formattedDate = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date());

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <BentoCard padding="none" className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="editorial-label">Vietnam Standard Time</div>
          <div className="mt-0.5 truncate text-[11px] font-medium capitalize text-[var(--text-secondary)]">
            {formattedDate}
          </div>
          <div className="font-mono-num mt-0.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {clock}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden w-28 space-y-1 sm:block">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span>Hôm nay</span>
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {completedCount}/{totalCount}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
              <div
                style={{ width: `${progress}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent-secondary)] to-[var(--accent-primary)] transition-all duration-700 ease-out"
              />
            </div>
          </div>

          {/* Minimalist Radial Ring */}
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
            <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
              <circle
                cx="24"
                cy="24"
                r={radius}
                stroke="var(--accent-soft)"
                strokeWidth="4.5"
                fill="none"
              />
              <circle
                cx="24"
                cy="24"
                r={radius}
                stroke="var(--accent-primary)"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <span className="font-mono-num absolute text-[11px] font-bold text-[var(--text-primary)]">
              {progress}%
            </span>
          </div>
        </div>
      </div>

      {/* Mobile inline progress bar */}
      <div className="mt-2.5 flex items-center gap-2.5 sm:hidden">
        <span className="font-mono-num shrink-0 text-[11px] font-semibold text-[var(--text-secondary)]">
          {completedCount}/{totalCount} việc
        </span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--accent-soft)]">
          <div
            style={{ width: `${progress}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[var(--accent-secondary)] to-[var(--accent-primary)] transition-all duration-700 ease-out"
          />
        </div>
      </div>
    </BentoCard>
  );
}
