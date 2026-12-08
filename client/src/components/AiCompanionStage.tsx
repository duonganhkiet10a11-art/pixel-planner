import { useEffect, useState } from 'react';
import {
  Briefcase,
  Cloud,
  Cpu,
  GraduationCap,
  HeartPulse,
  Laptop,
  Palette,
  RotateCcw,
  Route,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { AIProvider, AiProviderStatusMap, Profession } from '../types/models';

const ROLE_ICONS: Record<Profession, typeof Sparkles> = {
  IT_DEV: Laptop,
  BUSINESS_BA: Briefcase,
  STUDENT: GraduationCap,
  CREATIVE: Palette,
  FITNESS_LIFESTYLE: HeartPulse,
  HEALTHCARE: Stethoscope,
  CUSTOM: Sparkles,
};

const PROVIDERS: { id: AIProvider; shortLabel: string; Icon: typeof Cloud }[] = [
  { id: 'freellmapi', shortLabel: 'FreeLLMAPI', Icon: Route },
  { id: 'gemini', shortLabel: 'Gemini', Icon: Cloud },
  { id: 'ollama', shortLabel: 'Ollama', Icon: Cpu },
];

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

  return (
    <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
      {/* Left: Claude-style minimalist identity strip */}
      <div className="flex min-w-0 items-center gap-2">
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
          <span className="font-display truncate text-sm font-bold text-[var(--text-primary)]">
            {displayName}
          </span>
          {professionLabel && (
            <span className="hidden truncate rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)] sm:inline-block">
              {professionLabel}
            </span>
          )}
          <span className="hidden text-[11px] text-[var(--text-muted)] xl:inline">
            · {liveStatus}
          </span>
        </div>

        <button
          type="button"
          disabled={isAiThinking}
          onClick={onOpenStudio}
          title="Tùy chỉnh Người bạn AI & Ngữ cảnh"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-45 sm:min-h-[30px] sm:px-2.5"
        >
          <SlidersHorizontal className="h-3 w-3" strokeWidth={1.6} />
          <span className="hidden sm:inline">Tùy chỉnh</span>
        </button>
      </div>

      {/* Right: Compact Model Selector + Clear Conversation */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div
          role="group"
          aria-label="Chọn mô hình AI"
          className="ceramic-surface flex items-center gap-0.5 rounded-full p-0.5"
        >
          {PROVIDERS.map(({ id, shortLabel, Icon }) => {
            const active = aiProvider === id;
            const ok = providerStatus[id]?.connected ?? false;
            return (
              <button
                key={id}
                type="button"
                disabled={isAiThinking}
                onClick={() => onChangeProvider(id)}
                title={`${shortLabel} (${ok ? 'Đã kết nối' : 'Chưa sẵn sàng'})`}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-all disabled:opacity-45 sm:min-h-[28px] ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    ok ? 'bg-emerald-400' : 'bg-amber-400/80'
                  }`}
                />
                <Icon className="h-3 w-3 shrink-0" strokeWidth={1.6} />
                <span className="hidden sm:inline">{shortLabel}</span>
              </button>
            );
          })}
        </div>

        {hasMessages && onClearMessages && (
          <button
            type="button"
            disabled={isAiThinking}
            onClick={onClearMessages}
            title="Làm mới hội thoại"
            aria-label="Làm mới hội thoại"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 text-[11px] font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-45 sm:min-h-[30px] sm:min-w-0 sm:px-2.5"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
            <span className="hidden md:inline">Làm mới</span>
          </button>
        )}
      </div>
    </div>
  );
}
