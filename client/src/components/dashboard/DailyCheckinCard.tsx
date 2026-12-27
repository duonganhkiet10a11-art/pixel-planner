import { useEffect, useState } from 'react';
import { BatteryCharging, BatteryLow, BatteryMedium, Flame, RefreshCw } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getRetentionCopy } from '../../i18n/retentionCopy';
import { apiFetch, canAccessProtectedApi } from '../../lib/api';
import type { DailyCheckinState, DailyEnergyLevel } from '../../types/models';
import { getVietnamToday } from '../../utils/dateTime';

export function getEnergyDeepWorkMinutes(level?: DailyEnergyLevel | null): number {
  if (level === 'TIRED') return 25;
  if (level === 'HIGH') return 55;
  return 45;
}

function getCacheKey(scopeKey: string): string {
  return `pp_daily_checkin_v1_${scopeKey}`;
}

function readCachedCheckin(scopeKey: string): DailyCheckinState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getCacheKey(scopeKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyCheckinState;
    const today = getVietnamToday();
    if (parsed.lastCheckinDate === today) return parsed;
    return { ...parsed, dailyEnergyLevel: null, checkedInToday: false, today };
  } catch {
    return null;
  }
}

function writeCachedCheckin(scopeKey: string, state: DailyCheckinState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getCacheKey(scopeKey), JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

interface DailyCheckinCardProps {
  scopeKey: string;
  isAuthenticated: boolean;
  onEnergyChange?: (level: DailyEnergyLevel | null, focusMinutes: number, streak: number) => void;
}

export function DailyCheckinCard({
  scopeKey,
  isAuthenticated,
  onEnergyChange,
}: DailyCheckinCardProps) {
  const { lang, fmt } = useTranslation();
  const copy = getRetentionCopy(lang).checkin;
  const [state, setState] = useState<DailyCheckinState>(() => {
    return (
      readCachedCheckin(scopeKey) ?? {
        focusStreak: 0,
        lastCheckinDate: null,
        dailyEnergyLevel: null,
        checkedInToday: false,
        recommendedDeepWorkMinutes: 45,
        today: getVietnamToday(),
      }
    );
  });
  const [editing, setEditing] = useState(false);
  const [savingLevel, setSavingLevel] = useState<DailyEnergyLevel | null>(null);

  useEffect(() => {
    const cached = readCachedCheckin(scopeKey);
    if (cached) {
      setState(cached);
      onEnergyChange?.(cached.dailyEnergyLevel, cached.recommendedDeepWorkMinutes, cached.focusStreak);
    }
    if (!isAuthenticated && !canAccessProtectedApi()) return;

    let active = true;
    void apiFetch('/api/user/daily-checkin', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DailyCheckinState | null) => {
        if (!active || !data) return;
        setState(data);
        writeCachedCheckin(scopeKey, data);
        onEnergyChange?.(data.dailyEnergyLevel, data.recommendedDeepWorkMinutes, data.focusStreak);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [scopeKey, isAuthenticated]);

  const handleSelectEnergy = async (level: DailyEnergyLevel) => {
    if (savingLevel) return;
    setSavingLevel(level);
    const today = getVietnamToday();
    const optimistic: DailyCheckinState = {
      focusStreak: state.checkedInToday ? Math.max(1, state.focusStreak) : Math.max(1, state.focusStreak + 1),
      lastCheckinDate: today,
      dailyEnergyLevel: level,
      checkedInToday: true,
      recommendedDeepWorkMinutes: getEnergyDeepWorkMinutes(level),
      today,
    };
    setState(optimistic);
    setEditing(false);
    writeCachedCheckin(scopeKey, optimistic);
    onEnergyChange?.(level, optimistic.recommendedDeepWorkMinutes, optimistic.focusStreak);

    try {
      if (isAuthenticated || canAccessProtectedApi()) {
        const res = await apiFetch('/api/user/daily-checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ energyLevel: level }),
        });
        if (res.ok) {
          const saved = (await res.json()) as DailyCheckinState;
          setState(saved);
          writeCachedCheckin(scopeKey, saved);
          onEnergyChange?.(saved.dailyEnergyLevel, saved.recommendedDeepWorkMinutes, saved.focusStreak);
        }
      }
    } finally {
      setSavingLevel(null);
    }
  };

  const options: {
    id: DailyEnergyLevel;
    label: string;
    hint: string;
    Icon: typeof BatteryCharging;
    tone: string;
  }[] = [
    { id: 'HIGH', label: copy.high, hint: copy.highHint, Icon: BatteryCharging, tone: 'text-emerald-600 dark:text-emerald-400' },
    { id: 'NORMAL', label: copy.normal, hint: copy.normalHint, Icon: BatteryMedium, tone: 'text-[var(--accent-primary)]' },
    { id: 'TIRED', label: copy.tired, hint: copy.tiredHint, Icon: BatteryLow, tone: 'text-amber-600 dark:text-amber-400' },
  ];

  const activeOpt = options.find((o) => o.id === state.dailyEnergyLevel);

  if (state.checkedInToday && !editing && activeOpt) {
    const ActiveIcon = activeOpt.Icon;
    return (
      <div
        data-testid="daily-checkin-badge"
        className="mb-1.5 flex flex-nowrap items-center justify-between gap-2 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/90 px-3 py-1.5 text-xs shadow-2xs"
      >
        <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-hidden sm:gap-2">
          <span
            data-testid="focus-streak-badge"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#D96B38]/12 px-2 py-0.5 text-[11px] font-semibold text-[#D96B38] sm:px-2.5"
          >
            <Flame className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            <span className="font-mono-num">{fmt(copy.streakLabel, { count: Math.max(1, state.focusStreak) })}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium text-[var(--text-primary)]">
            <ActiveIcon className={`h-3.5 w-3.5 shrink-0 ${activeOpt.tone}`} strokeWidth={1.8} />
            <span className="truncate">{activeOpt.label}</span>
          </span>
          <span className="font-mono-num shrink-0 whitespace-nowrap rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
            {fmt(copy.deepWorkBadge, { min: state.recommendedDeepWorkMinutes })}
          </span>
        </div>

        <button
          type="button"
          data-attr="daily-checkin-edit-btn"
          aria-label={copy.changeAria}
          onClick={() => setEditing(true)}
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
    );
  }

  return (
    <section
      data-testid="daily-checkin-card"
      className="mb-1.5 flex flex-col gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-2 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">{copy.promptTitle}</h3>
          {state.focusStreak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D96B38]/12 px-2 py-0.5 text-[10px] font-semibold text-[#D96B38]">
              <Flame className="h-3 w-3 shrink-0" strokeWidth={1.8} />
              <span className="font-mono-num">{fmt(copy.streakLabel, { count: state.focusStreak })}</span>
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{copy.promptSubtitle}</p>
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-1.5">
        {options.map(({ id, label, hint, Icon, tone }) => (
          <button
            key={id}
            type="button"
            disabled={savingLevel !== null}
            data-attr={`checkin-energy-${id.toLowerCase()}`}
            onClick={() => void handleSelectEnergy(id)}
            className={`flex min-h-[36px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1 text-center transition-colors ${
              state.dailyEnergyLevel === id
                ? 'border-[#D96B38] bg-[#D96B38]/10 text-[var(--text-primary)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
            }`}
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
              <Icon className={`h-3.5 w-3.5 shrink-0 ${tone}`} strokeWidth={1.8} />
              <span>{label}</span>
            </span>
            <span className="font-mono-num text-[9px] text-[var(--text-muted)]">{hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
