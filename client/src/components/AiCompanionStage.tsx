import { useEffect, useState } from 'react';
import {
  Briefcase,
  GraduationCap,
  HeartPulse,
  History,
  Laptop,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { AIProvider, AiProviderStatusMap, Profession } from '../types/models';
import { AI_PROVIDER_OPTIONS } from '../utils/taskSelectOptions';
import { LuxurySelect } from './ui';

const ROLE_ICONS: Record<Profession, typeof Sparkles> = {
  IT_DEV: Laptop,
  BUSINESS_BA: Briefcase,
  STUDENT: GraduationCap,
  CREATIVE: Palette,
  FITNESS_LIFESTYLE: HeartPulse,
  HEALTHCARE: Stethoscope,
  CUSTOM: Sparkles,
};

export interface AiCompanionStageProps {
  companionName: string;
  profession?: Profession;
  professionLabel?: string;
  aiProvider: AIProvider;
  providerStatus: AiProviderStatusMap;
  isUserTyping?: boolean;
  isAiThinking?: boolean;
  celebrateTrigger?: number;
  hasMessages?: boolean;
  onToggleHistory: () => void;
  onChangeProvider: (provider: AIProvider) => void;
  onOpenStudio: () => void;
  onClearMessages?: () => void;
}

export function AiCompanionStage({
  companionName,
  profession = 'IT_DEV',
  professionLabel,
  aiProvider,
  providerStatus,
  isUserTyping = false,
  isAiThinking = false,
  celebrateTrigger = 0,
  hasMessages = false,
  onToggleHistory,
  onChangeProvider,
  onOpenStudio,
  onClearMessages,
}: AiCompanionStageProps) {
  const [celebrating, setCelebrating] = useState(false);
  const RoleIcon = ROLE_ICONS[profession] ?? Sparkles;
  const displayName = companionName.trim() || 'Claude';
  const connected = providerStatus[aiProvider]?.connected ?? false;

  useEffect(() => {
    if (!celebrateTrigger) return;
    setCelebrating(true);
    const t = window.setTimeout(() => setCelebrating(false), 2400);
    return () => window.clearTimeout(t);
  }, [celebrateTrigger]);

  const liveStatus = isAiThinking
    ? 'Đang xử lý...'
    : celebrating
      ? 'Đã cập nhật'
      : isUserTyping
        ? 'Đang nhập...'
        : connected
          ? 'Sẵn sàng'
          : 'Ngoại tuyến';

  const providerOptions = AI_PROVIDER_OPTIONS.map((opt) => ({
    ...opt,
    description: `${providerStatus[opt.value]?.connected ? 'Đang kết nối' : 'Chưa kết nối'} · ${opt.description}`,
  }));

  return (
    <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
      {/* Left: History Toggle + Claude Identity + Role Badge + Customize */}
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onToggleHistory}
          title="Lịch sử hội thoại (Ctrl+Shift+O để tạo mới)"
          aria-label="Mở lịch sử hội thoại"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] sm:min-h-[34px] sm:min-w-0"
        >
          <History className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span className="hidden md:inline">Lịch sử</span>
        </button>

        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
          <RoleIcon className="h-4 w-4" strokeWidth={1.6} />
          <span
            title={liveStatus}
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-elevated)] ${
              isAiThinking
                ? 'animate-ping bg-[var(--accent-primary)]'
                : connected
                  ? 'bg-emerald-500'
                  : 'bg-amber-400'
            }`}
          />
        </span>

        <div className="flex min-w-0 items-center gap-1.5">
          <span className="font-display truncate text-sm font-bold text-[var(--text-primary)] sm:shrink-0">
            {displayName}
          </span>
          {professionLabel && (
            <span className="hidden truncate rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)] sm:inline-block">
              {professionLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isAiThinking}
          onClick={onOpenStudio}
          title="Tùy chỉnh Người bạn AI & Ngữ cảnh"
          aria-label="Tùy chỉnh Người bạn AI"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-45 sm:min-h-[34px] sm:min-w-0"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span className="hidden xl:inline">Tùy chỉnh</span>
        </button>
      </div>

      {/* Right: LuxurySelect Model Switcher + Reset Conversation */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <div className="w-[132px] sm:w-[154px]">
          <LuxurySelect
            size="sm"
            label="Chọn mô hình AI"
            ariaLabel="Chọn mô hình AI"
            disabled={isAiThinking}
            value={aiProvider}
            onChange={onChangeProvider}
            options={providerOptions}
          />
        </div>

        {hasMessages && onClearMessages && (
          <button
            type="button"
            disabled={isAiThinking}
            onClick={onClearMessages}
            title="Làm mới hội thoại hiện tại"
            aria-label="Làm mới hội thoại"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-45 sm:min-h-[34px] sm:min-w-0"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span className="hidden xl:inline">Làm mới</span>
          </button>
        )}
      </div>
    </div>
  );
}
