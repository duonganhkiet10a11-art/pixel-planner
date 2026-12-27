import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Cpu,
  Gauge,
  Lock,
  RefreshCw,
} from 'lucide-react';
import type { AiUsageSnapshot, PlanTier, ReasoningModeId } from '../../types/models';

interface ModelUsagePopoverProps {
  selectedMode: ReasoningModeId;
  usage: AiUsageSnapshot;
  usageLoading?: boolean;
  disabled?: boolean;
  embedded?: boolean;
  onSelectMode: (mode: ReasoningModeId) => void;
  onRefreshUsage?: () => Promise<void> | void;
  onOpenPlanUpgrade?: (plan?: PlanTier) => void;
}

function getRingStrokeColor(pct: number): string {
  if (pct <= 0) return '#DC2626';
  if (pct < 20) return '#C85A28';
  return '#15803D';
}

function CircularUsageRing({ percent }: { percent: number }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = c - (clamped / 100) * c;
  const strokeColor = getRingStrokeColor(clamped);

  return (
    <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0 -rotate-90" aria-hidden="true">
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        className="text-[var(--border-hairline)]"
      />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke={strokeColor}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset,stroke] duration-300"
      />
    </svg>
  );
}

export function ModelUsagePopover({
  selectedMode,
  usage,
  usageLoading = false,
  disabled = false,
  embedded = false,
  onSelectMode,
  onRefreshUsage,
  onOpenPlanUpgrade,
}: ModelUsagePopoverProps) {
  const [open, setOpen] = useState(false);
  const [usagePanelOpen, setUsagePanelOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [anchorPos, setAnchorPos] = useState<{ left: number; bottom: number; isMobile: boolean }>({
    left: 16,
    bottom: 84,
    isMobile: false,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);

  const activeSpec = usage.modes.find((m) => m.id === selectedMode) ?? usage.modes[0];
  const planTitle =
    usage.plan === 'ULTRA_PRO'
      ? 'Pixel Ultra Pro'
      : usage.plan === 'PRO'
        ? 'Pixel Pro'
        : 'Pixel Free';
  const nextUpgradePlan: PlanTier = usage.plan === 'FREE' ? 'PRO' : 'ULTRA_PRO';

  const syncAnchorPosition = () => {
    if (typeof window === 'undefined') return;
    const isMobile = window.innerWidth < 640;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) {
      setAnchorPos({ left: 16, bottom: 84, isMobile });
      return;
    }
    const maxDesktopWidth = usagePanelOpen ? 610 : 326;
    const clampedLeft = Math.max(12, Math.min(rect.left, window.innerWidth - maxDesktopWidth - 12));
    const bottomOffset = Math.max(16, window.innerHeight - rect.top + 8);
    setAnchorPos({ left: clampedLeft, bottom: bottomOffset, isMobile });
  };

  useEffect(() => {
    if (!open) return;
    syncAnchorPosition();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setUsagePanelOpen(false);
      }
    };
    const onResize = () => syncAnchorPosition();
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, usagePanelOpen]);

  const handleTogglePopover = () => {
    const next = !open;
    if (next) syncAnchorPosition();
    setOpen(next);
    if (next) {
      void onRefreshUsage?.();
    } else {
      setUsagePanelOpen(false);
    }
  };

  const handleRefreshClick = async () => {
    setRefreshing(true);
    try {
      await onRefreshUsage?.();
    } finally {
      window.setTimeout(() => setRefreshing(false), 320);
    }
  };

  const closeAll = () => {
    setOpen(false);
    setUsagePanelOpen(false);
  };

  return (
    <div className="relative shrink-0 self-center">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label="Chọn chế độ suy nghĩ Pixel AI"
        aria-expanded={open}
        data-testid="model-mode-pill"
        onClick={handleTogglePopover}
        className={
          embedded
            ? 'inline-flex h-7 max-w-[116px] cursor-pointer items-center gap-1 rounded-full px-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] active:scale-[0.985] disabled:opacity-45 sm:max-w-none sm:px-2'
            : 'inline-flex h-9 max-w-[116px] cursor-pointer items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[#C85A28]/55 active:scale-[0.985] disabled:opacity-45 sm:max-w-none sm:gap-1.5 sm:px-2.5'
        }
      >
        <Cpu className="h-3.5 w-3.5 shrink-0 text-[#C85A28]" strokeWidth={1.75} />
        <span className="hidden truncate sm:inline">{activeSpec?.name || 'Pixel Standard'}</span>
        <span className="hidden truncate min-[430px]:inline sm:hidden">{activeSpec?.shortName || 'Standard'}</span>
        <span className="rounded-md bg-[#C85A28]/12 px-1.5 py-0.5 text-[9.5px] font-bold text-[#C85A28]">
          {activeSpec?.levelLabel === 'Medium' ? 'Med' : activeSpec?.levelLabel || 'Med'}
        </span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.75}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div style={{ zIndex: 980 }} className="fixed inset-0 bg-black/20 sm:bg-transparent" onClick={closeAll} />
            <div
              role="dialog"
              aria-label="Bộ chọn chế độ và hạn mức sử dụng"
              data-testid="model-usage-popover"
              style={
                anchorPos.isMobile
                  ? { zIndex: 985, left: 12, right: 12, bottom: Math.min(anchorPos.bottom, 160), maxHeight: 'calc(100dvh - 32px)' }
                  : { zIndex: 985, left: anchorPos.left, bottom: anchorPos.bottom, maxHeight: 'calc(100dvh - 32px)' }
              }
              className="animate-popover-origin fixed flex origin-bottom-left flex-col gap-2 overflow-y-auto sm:flex-row sm:items-end"
            >
            {/* Layer 1: Reasoning Modes List */}
            <div
              className={`${
                usagePanelOpen ? 'hidden md:flex' : 'flex'
              } w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-2xl backdrop-blur-xl sm:w-[318px]`}
            >
              <div className="border-b border-[var(--border-hairline)] px-3.5 py-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Chế độ suy nghĩ Pixel AI
                </div>
              </div>

              <div className="space-y-1 p-1.5">
                {usage.modes.map((mode) => {
                  const selected = selectedMode === mode.id;
                  const tierTag = mode.requiredPlan === 'ULTRA_PRO' ? 'Ultra' : 'Pro';
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`mode-option-${mode.id}`}
                      onClick={() => {
                        if (!mode.unlocked) {
                          closeAll();
                          onOpenPlanUpgrade?.(mode.requiredPlan);
                          return;
                        }
                        onSelectMode(mode.id);
                        closeAll();
                      }}
                      className={`flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-[#C85A28]/10 text-[var(--text-primary)]'
                          : mode.unlocked
                            ? 'hover:bg-[var(--bg-canvas)]'
                            : 'opacity-85 hover:bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold">{mode.name}</span>
                          <span className="rounded-md bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
                            {mode.levelLabel}
                          </span>
                          {mode.isNew && (
                            <span className="rounded-full bg-[#15803D]/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[#15803D] dark:text-emerald-400">
                              New
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                          {mode.descriptionVi} · {mode.pointCost} điểm/lượt
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center pt-0.5">
                        {selected ? (
                          <Check className="h-4 w-4 text-[#C85A28]" strokeWidth={2} />
                        ) : !mode.unlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#C85A28]/35 bg-[#C85A28]/10 px-2 py-0.5 text-[10px] font-bold text-[#C85A28]">
                            <Lock className="h-3 w-3" strokeWidth={1.75} />
                            {tierTag}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* View Usage Trigger Row */}
              <div className="border-t border-[var(--border-hairline)] p-1.5">
                <button
                  type="button"
                  data-testid="view-usage-trigger"
                  onClick={() => {
                    setUsagePanelOpen((v) => !v);
                    void onRefreshUsage?.();
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                    usagePanelOpen
                      ? 'bg-[#C85A28]/12 text-[#C85A28]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
                    <span>Xem hạn mức sử dụng</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-mono-num rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                      5h: {usage.fiveHour.remainingPercent}%
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
                  </span>
                </button>
              </div>

              {/* Popover Footer */}
              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">{planTitle}</div>
                  <div className="truncate text-[10px] text-[var(--text-muted)]">
                    {usage.plan === 'ULTRA_PRO'
                      ? 'Đã mở khóa toàn bộ chế độ cao cấp'
                      : 'Hạn mức cao hơn ở gói Pro / Ultra'}
                  </div>
                </div>
                {usage.plan !== 'ULTRA_PRO' && onOpenPlanUpgrade && (
                  <button
                    type="button"
                    data-testid="popover-upgrade-btn"
                    onClick={() => {
                      closeAll();
                      onOpenPlanUpgrade(nextUpgradePlan);
                    }}
                    className="shrink-0 cursor-pointer rounded-xl bg-[#C85A28] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#B24E20]"
                  >
                    Nâng cấp gói
                  </button>
                )}
              </div>
            </div>

            {/* Layer 2: View Usage Circular Progress Rings Panel */}
            {usagePanelOpen && (
              <div
                data-testid="view-usage-panel"
                className="flex w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-2xl backdrop-blur-xl sm:w-[276px]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => setUsagePanelOpen(false)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] md:hidden"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Quay lại
                  </button>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Hạn mức sử dụng (View Usage)
                  </span>
                </div>

                <div className="space-y-3 p-3.5">
                  {/* 5-hour Limit Card */}
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <CircularUsageRing percent={usage.fiveHour.remainingPercent} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">5h limit</span>
                        <span className="font-mono-num text-xs font-bold" style={{ color: getRingStrokeColor(usage.fiveHour.remainingPercent) }}>
                          {usage.fiveHour.remainingPercent}% left
                        </span>
                      </div>
                      <div className="font-mono-num mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Hồi lại sau {usage.fiveHour.resetsInText} · {usage.fiveHour.used}/{usage.fiveHour.limit}đ
                      </div>
                    </div>
                  </div>

                  {/* Weekly Limit Card */}
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <CircularUsageRing percent={usage.weekly.isUnlimited ? 100 : usage.weekly.remainingPercent} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">Weekly limit</span>
                        <span
                          className="font-mono-num text-xs font-bold"
                          style={{ color: getRingStrokeColor(usage.weekly.isUnlimited ? 100 : usage.weekly.remainingPercent) }}
                        >
                          {usage.weekly.isUnlimited ? 'Không giới hạn' : `${usage.weekly.remainingPercent}% left`}
                        </span>
                      </div>
                      <div className="font-mono-num mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {usage.weekly.isUnlimited
                          ? 'Gói Ultra Pro · Không giới hạn tuần'
                          : `Hồi lại sau ${usage.weekly.resetsInText} · ${usage.weekly.used}/${usage.weekly.limit}đ`}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-3">
                  <button
                    type="button"
                    disabled={refreshing || usageLoading}
                    data-testid="usage-refresh-btn"
                    onClick={() => void handleRefreshClick()}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[#C85A28] disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshing || usageLoading ? 'animate-spin text-[#C85A28]' : ''}`} strokeWidth={1.75} />
                    <span>Làm mới số liệu</span>
                  </button>

                  {usage.plan !== 'ULTRA_PRO' && onOpenPlanUpgrade && (
                    <button
                      type="button"
                      onClick={() => {
                        closeAll();
                        onOpenPlanUpgrade(nextUpgradePlan);
                      }}
                      className="w-full cursor-pointer rounded-xl bg-[#C85A28] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#B24E20]"
                    >
                      Nâng cấp lên Pro / Ultra Pro
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
