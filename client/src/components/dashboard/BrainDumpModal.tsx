import { useState } from 'react';
import { AlertTriangle, Check, Mic, MicOff, Trash2, Zap } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { fmtCopy, getPanelsCopy } from '../../i18n/panelsCopy';
import { useLocalVoice } from '../../hooks/useLocalVoice';
import type { Task, UserSetting } from '../../types/models';
import { parseBrainDumpText, type BrainDumpCandidate } from '../../utils/brainDumpParser';
import type { PlanTaskCandidate } from '../companion/ResearchSourceCard';
import { BottomSheetModal, LuxuryButton, ShimmerButton } from '../ui';

interface BrainDumpModalProps {
  open: boolean;
  tasks: Task[];
  settings: UserSetting;
  onClose: () => void;
  onApplyBatch: (candidates: PlanTaskCandidate[]) => Promise<void>;
}

export function BrainDumpModal({ open, tasks, settings, onClose, onApplyBatch }: BrainDumpModalProps) {
  const { lang, t } = useTranslation();
  const bd = getPanelsCopy(lang).brainDump;
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<BrainDumpCandidate[]>([]);
  const [applying, setApplying] = useState(false);

  const { isListening, toggleListening } = useLocalVoice({
    onTranscript: (spoken) => setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${spoken}` : spoken)),
  });

  const handleAnalyze = () => {
    const parsed = parseBrainDumpText(rawText, tasks, settings);
    setPreview(parsed);
  };

  const handleApplyTimeFix = (id: string, nextTime: string) => {
    setPreview((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, scheduledTime: nextTime, conflictReason: null, suggestedTime: null } : item
      )
    );
  };

  const handleRemoveItem = (id: string) => {
    setPreview((prev) => prev.filter((item) => item.id !== id));
  };

  const handleConfirm = async () => {
    if (preview.length === 0 || applying) return;
    setApplying(true);
    try {
      await onApplyBatch(
        preview.map((p) => ({
          title: p.title,
          scheduledTime: p.scheduledTime,
          durationMinutes: p.durationMinutes,
          priority: p.priority,
          category: p.category,
          fixed: false,
          action: 'create',
        }))
      );
      setRawText('');
      setPreview([]);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={bd.title}
      subtitle={bd.subtitle}
    >
      <div className="space-y-4">
        <div className="relative">
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            data-testid="brain-dump-input"
            placeholder={bd.placeholder}
            className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 pr-12 text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={toggleListening}
            aria-label={isListening ? bd.stopMic : bd.startMic}
            className={`absolute bottom-3 right-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border ${
              isListening
                ? 'border-rose-500 bg-rose-500 text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-muted)]">
            {fmtCopy(bd.currentShift, { start: settings.workStartHour || '09:00', end: settings.workEndHour || '18:00' })}
          </span>
          <LuxuryButton
            variant="secondary"
            size="sm"
            disabled={!rawText.trim()}
            onClick={handleAnalyze}
            data-attr="brain-dump-parse-btn"
            leftIcon={<Zap className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
          >
            {bd.analyzeBtn}
          </LuxuryButton>
        </div>

        {preview.length > 0 && (
          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3" data-testid="brain-dump-preview">
            <div className="text-xs font-bold text-[var(--text-primary)]">
              {fmtCopy(bd.previewCount, { count: preview.length })}
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {preview.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-semibold text-[var(--text-primary)]">{item.title}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="font-mono-num rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-semibold text-[var(--accent-primary)]">
                          {item.scheduledTime}{item.isNextDay ? ' (+1d)' : ''} · {item.durationMinutes}m
                        </span>
                        <span className="rounded-full border border-[var(--border-hairline)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
                          {t.common.priorities[item.priority]}
                        </span>
                        <span className="rounded-full border border-[var(--border-hairline)] px-2 py-0.5 text-[var(--text-muted)]">
                          {t.common.categories[item.category]}
                        </span>
                      </div>
                      {item.conflictReason && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-amber-600">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>{item.conflictReason}</span>
                          {item.suggestedTime && (
                            <button
                              type="button"
                              onClick={() => handleApplyTimeFix(item.id, item.suggestedTime!)}
                              className="cursor-pointer rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold underline"
                            >
                              {fmtCopy(bd.moveTo, { time: item.suggestedTime })}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      aria-label={item.title}
                      className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <ShimmerButton
              type="button"
              disabled={applying}
              onClick={() => void handleConfirm()}
              data-attr="brain-dump-apply-btn"
              className="w-full py-2.5 text-xs"
            >
              <Check className="h-4 w-4" />
              <span>{applying ? bd.applyingBtn : fmtCopy(bd.applyBtn, { count: preview.length })}</span>
            </ShimmerButton>
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
}
