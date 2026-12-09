import { useEffect, useRef, useState } from 'react';
import { Check, History, MoreVertical, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { AIProvider, AiProviderStatusMap, Profession } from '../types/models';
import { AI_PROVIDER_OPTIONS } from '../utils/taskSelectOptions';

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

/** Compact three-dot overflow menu for AI Companion Studio settings, history, and model routing. */
export function AiCompanionStage({
  professionLabel,
  aiProvider,
  providerStatus,
  isAiThinking = false,
  hasMessages = false,
  onToggleHistory,
  onChangeProvider,
  onOpenStudio,
  onClearMessages,
}: AiCompanionStageProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        data-attr="studio-menu-toggle"
        aria-label="Tùy chọn AI Companion Studio"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#6E655F] transition-colors hover:bg-[#FAF8F5] hover:text-[#1F1B18]"
      >
        <MoreVertical className="h-4 w-4" strokeWidth={1.9} />
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-40 w-64 space-y-2 rounded-2xl border border-[#E8E2D9] bg-white p-2 text-xs shadow-xl">
          <button
            type="button"
            onClick={() => { setOpen(false); onToggleHistory(); }}
            className="flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 font-medium text-[#1F1B18] hover:bg-[#FAF8F5]"
          >
            <History className="h-3.5 w-3.5 text-[#D96B43]" />
            <span>Lịch sử hội thoại</span>
          </button>

          <button
            type="button"
            disabled={isAiThinking}
            onClick={() => { setOpen(false); onOpenStudio(); }}
            className="flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 font-medium text-[#1F1B18] hover:bg-[#FAF8F5] disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#D96B43]" />
              <span>Lĩnh vực &amp; Nhịp sống</span>
            </span>
            {professionLabel && (
              <span className="rounded-full bg-[#F5EAE2] px-2 py-0.5 text-[10px] font-semibold text-[#D96B43]">
                {professionLabel}
              </span>
            )}
          </button>

          <div className="border-t border-[#EFE9E1] pt-1.5">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#6E655F]">
              Mô hình AI
            </div>
            {AI_PROVIDER_OPTIONS.map((opt) => {
              const selected = aiProvider === opt.value;
              const online = providerStatus[opt.value]?.connected ?? false;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isAiThinking}
                  onClick={() => {
                    onChangeProvider(opt.value);
                    setOpen(false);
                  }}
                  className={`flex min-h-[36px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 text-left transition-colors ${
                    selected ? 'bg-[#F5EAE2]/80 font-semibold text-[#1F1B18]' : 'text-[#6E655F] hover:bg-[#FAF8F5] hover:text-[#1F1B18]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D96B43]" />}
                </button>
              );
            })}
          </div>

          {hasMessages && onClearMessages && (
            <button
              type="button"
              disabled={isAiThinking}
              onClick={() => { setOpen(false); onClearMessages(); }}
              className="flex min-h-[36px] w-full cursor-pointer items-center gap-2 rounded-xl border-t border-[#EFE9E1] px-2.5 pt-1 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Làm mới hội thoại</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
