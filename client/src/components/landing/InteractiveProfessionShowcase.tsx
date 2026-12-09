import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Check, CheckCircle2, Clock, FileDown, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import type { Profession } from '../../types/models';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { BentoCard, LuxuryButton } from '../ui';
import { DEMO_COMPANIONS, DEMO_SCENARIOS } from './demoScenarios';

interface InteractiveProfessionShowcaseProps {
  aiName?: string;
  scenarioIdx?: number;
  onChangeAiName?: (name: string) => void;
  onChangeScenario?: (idx: number, profession: Profession) => void;
}

export function InteractiveProfessionShowcase({
  aiName: controlledAiName,
  scenarioIdx: controlledIdx,
  onChangeAiName,
  onChangeScenario,
}: InteractiveProfessionShowcaseProps = {}) {
  const [localAiName, setLocalAiName] = useState<string>('Claude');
  const [localScenarioIdx, setLocalScenarioIdx] = useState(0);
  const [scheduled, setScheduled] = useState(true);
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>({});
  const [downloading, setDownloading] = useState(false);

  const aiName = controlledAiName ?? localAiName;
  const scenarioIdx = controlledIdx ?? localScenarioIdx;
  const scenario = DEMO_SCENARIOS[scenarioIdx] ?? DEMO_SCENARIOS[0];

  const handleSelectAi = (name: string) => {
    setLocalAiName(name);
    onChangeAiName?.(name);
  };

  const handleRunCommand = (idx: number) => {
    setLocalScenarioIdx(idx);
    onChangeScenario?.(idx, DEMO_SCENARIOS[idx].profession);
    setScheduled(true);
    setDoneMap({});
  };

  const handleDownloadDemoGuide = async () => {
    setDownloading(true);
    try {
      await downloadPersonalizedDocxGuide({
        companionName: aiName,
        profession: scenario.profession,
        customRole: scenario.roleLabel,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section id="interactive-showcase" className="scroll-mt-24 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <span className="font-mono-num text-xs font-medium text-[var(--accent-primary)]">
            Thử nghiệm trực tiếp
          </span>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Chọn tên AI &amp; bấm thử một câu lệnh tự nhiên
          </h2>
        </div>

        <div className="ceramic-surface inline-flex flex-wrap items-center gap-1 rounded-2xl p-1">
          <span className="px-2.5 text-xs font-medium text-[var(--text-muted)]">Người bạn AI:</span>
          {DEMO_COMPANIONS.map((name) => {
            const active = aiName === name;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectAi(name)}
                className={`tactile-btn min-h-[44px] min-w-[56px] whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold active:scale-[0.98] sm:min-h-[36px] ${
                  active
                    ? 'tactile-btn-primary'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <BentoCard hoverable={false} spotlight={false} className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Bot className="h-3.5 w-3.5" />
              </span>
              <span>
                {aiName} · {scenario.roleLabel}
              </span>
            </div>
            <span className="text-xs text-[var(--text-muted)]">Chọn kịch bản</span>
          </div>

          <div className="space-y-2">
            {DEMO_SCENARIOS.map((item, idx) => {
              const active = idx === scenarioIdx && scheduled;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleRunCommand(idx)}
                  className={`tactile-btn flex min-h-[48px] w-full items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-medium active:scale-[0.99] ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'tactile-btn-secondary text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
                      {item.roleLabel}
                    </div>
                    <div className="truncate text-xs text-[var(--text-primary)]">
                      &ldquo;{item.command}&rdquo;
                    </div>
                  </div>
                  <Wand2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {scheduled ? (
              <motion.div
                key={`receipt-${scenario.id}-${aiName}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{aiName} đã chia xong lịch</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      Tự xếp {scenario.tasks.length} đầu việc vào giờ vàng, né giờ nghỉ và không chồng chéo.
                    </p>
                  </div>
                  <LuxuryButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setScheduled(false)}
                    leftIcon={<RotateCcw className="h-3 w-3 text-[var(--accent-primary)]" />}
                  >
                    Hoàn tác
                  </LuxuryButton>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="undone-note"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-2xl border border-dashed border-[var(--border-strong)] p-3.5 text-xs text-[var(--text-muted)]"
              >
                Đã hoàn tác về trạng thái trước đó. Chọn một câu lệnh phía trên để {aiName} xếp lịch lại.
              </motion.div>
            )}
          </AnimatePresence>
        </BentoCard>

        <BentoCard hoverable={false} spotlight={false} className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Lịch trình {aiName} đề xuất
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Bấm trực tiếp vào từng thẻ để đánh dấu hoàn thành thử
                </p>
              </div>
              <span
                className={`font-mono-num inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  scheduled
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${scheduled ? 'bg-emerald-600' : 'bg-[var(--text-muted)]'}`} />
                {scheduled ? 'Đã xếp giờ vàng' : 'Chưa xếp giờ'}
              </span>
            </div>

            <div className="space-y-2">
              {scenario.tasks.map((task, idx) => {
                const checked = Boolean(doneMap[task.title]);
                return (
                  <motion.button
                    key={`${scenario.id}-${task.title}`}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                    type="button"
                    onClick={() => setDoneMap((p) => ({ ...p, [task.title]: !p[task.title] }))}
                    className={`tactile-btn flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left active:scale-[0.99] ${
                      scheduled
                        ? 'border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:border-[var(--accent-primary)]/50'
                        : 'ceramic-surface opacity-70'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          checked
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                            : 'border-[var(--border-strong)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" strokeWidth={2.3} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-sm font-medium ${checked ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'}`}>
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <Sparkles className="h-3 w-3 text-[var(--accent-primary)]" />
                          <span>{task.tag}</span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        scheduled
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                          : 'border border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {scheduled ? task.time : '--:--'}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-[var(--text-muted)]">
              Xuất bộ 21 câu lệnh thực chiến cho{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {aiName} · {scenario.roleLabel}
              </strong>
            </span>
            <LuxuryButton
              variant="secondary"
              size="md"
              loading={downloading}
              onClick={() => void handleDownloadDemoGuide()}
              className="w-full sm:w-auto"
              leftIcon={<FileDown className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />}
            >
              {downloading ? 'Đang tạo .docx...' : 'Tải Cẩm nang (.docx)'}
            </LuxuryButton>
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
