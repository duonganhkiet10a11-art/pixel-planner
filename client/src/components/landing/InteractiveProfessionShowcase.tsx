import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Check, CheckCircle2, Clock, FileDown, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import type { Profession } from '../../types/models';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { BentoCard, SpotlightBadge } from '../ui';

const DEMO_COMPANIONS = ['Claude', 'An', 'Mây'] as const;

interface DemoScenario {
  id: string;
  profession: Profession;
  command: string;
  roleLabel: string;
  tasks: Array<{ title: string; time: string; tag: string; priority: 'HIGH' | 'MEDIUM' | 'LOW' }>;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'clinic',
    profession: 'HEALTHCARE',
    command: 'Sáng khám bệnh, chiều họp, tối nghỉ ngơi',
    roleLabel: 'Bác sĩ / Y tế',
    tasks: [
      { title: 'Khám lâm sàng & Giao ban sáng', time: '08:00', tag: 'Lâm sàng', priority: 'HIGH' },
      { title: 'Hội chẩn & Họp chuyên môn khoa', time: '14:00', tag: 'Hội chẩn', priority: 'MEDIUM' },
      { title: 'Thư giãn & Phục hồi sau ca trực', time: '19:30', tag: 'Nghỉ ngơi', priority: 'LOW' },
    ],
  },
  {
    id: 'work',
    profession: 'BUSINESS_BA',
    command: 'Sáng tập trung việc khó, chiều trao đổi team, tối đọc sách',
    roleLabel: 'Công sở / Chuyên môn',
    tasks: [
      { title: 'Xử lý đầu việc trọng tâm giờ vàng', time: '09:00', tag: 'Giờ vàng', priority: 'HIGH' },
      { title: 'Họp đồng bộ tiến độ với nhóm', time: '14:30', tag: 'Phối hợp', priority: 'MEDIUM' },
      { title: 'Đọc sách & Tổng kết ngày nhẹ nhàng', time: '20:00', tag: 'Cá nhân', priority: 'LOW' },
    ],
  },
  {
    id: 'study',
    profession: 'STUDENT',
    command: 'Sáng ôn thi, chiều làm đồ án, tối chạy bộ',
    roleLabel: 'Sinh viên / Học tập',
    tasks: [
      { title: '2 phiên Pomodoro ôn đề trọng tâm', time: '08:30', tag: 'Ôn thi', priority: 'HIGH' },
      { title: 'Hoàn thiện báo cáo đồ án nhóm', time: '14:00', tag: 'Deadline', priority: 'HIGH' },
      { title: 'Chạy bộ nhẹ 25 phút giữ sức', time: '18:00', tag: 'Sức khỏe', priority: 'LOW' },
    ],
  },
];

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
    <section id="interactive-showcase" className="scroll-mt-20 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="editorial-label">Khu Demo Sống Dễ Hiểu</span>
          <h2 className="font-display mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Chọn tên AI &amp; bấm thử một câu lệnh tự nhiên
          </h2>
        </div>

        <div className="ceramic-surface inline-flex flex-wrap items-center gap-1.5 rounded-full p-1">
          <span className="pl-2.5 text-[11px] font-semibold text-[var(--text-muted)]">Tên AI:</span>
          {DEMO_COMPANIONS.map((name) => {
            const active = aiName === name;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectAi(name)}
                className={`min-h-[44px] min-w-[52px] rounded-full px-3.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Natural Command Picker & Action Receipt */}
        <BentoCard hoverable={false} className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <SpotlightBadge tone="accent" dot>
              <Bot className="mr-1 inline h-3.5 w-3.5" />
              {aiName} · {scenario.roleLabel}
            </SpotlightBadge>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Bấm thử lệnh</span>
          </div>

          <div className="space-y-2">
            {DEMO_SCENARIOS.map((item, idx) => {
              const active = idx === scenarioIdx && scheduled;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleRunCommand(idx)}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'ceramic-surface text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="min-w-0 flex-1">&ldquo;{item.command}&rdquo;</span>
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
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)]/90 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Action Receipt · {aiName} đã xếp lịch</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Tự chia {scenario.tasks.length} đầu việc vào giờ vàng, né giờ nghỉ trưa &amp; không chồng chéo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScheduled(false)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3 text-[11px] font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] sm:min-h-[38px]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Hoàn tác</span>
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="undone-note"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-2xl border border-dashed border-[var(--border-strong)] p-3.5 text-xs text-[var(--text-muted)]"
              >
                Đã hoàn tác về trạng thái trước đó! Chọn một câu lệnh phía trên để {aiName} xếp lịch lại.
              </motion.div>
            )}
          </AnimatePresence>
        </BentoCard>

        {/* Right: Simulated Live Golden-Hour Timeline */}
        <BentoCard hoverable={false} className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                Lịch trình tự động ({aiName} đề xuất)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Thẻ việc tự động nhảy vào khung giờ vàng — bấm thử để đánh dấu hoàn thành
              </p>
            </div>
            <SpotlightBadge tone={scheduled ? 'success' : 'neutral'} dot>
              {scheduled ? 'Đã xếp giờ vàng' : 'Chưa xếp giờ'}
            </SpotlightBadge>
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
                  transition={{ duration: 0.28, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  type="button"
                  onClick={() => setDoneMap((p) => ({ ...p, [task.title]: !p[task.title] }))}
                  className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                    scheduled
                      ? 'border-[var(--accent-primary)]/45 bg-[var(--surface-elevated)] shadow-xs'
                      : 'ceramic-surface opacity-75'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        checked
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-strong)] bg-white/75'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={2.2} />}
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
                    className={`font-mono-num inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <span className="text-[11px] text-[var(--text-muted)]">
              Xuất bộ 21 câu lệnh thực chiến cho <strong className="text-[var(--text-primary)]">{aiName} · {scenario.roleLabel}</strong>
            </span>
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadDemoGuide()}
              className="ceramic-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-60"
            >
              <FileDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>{downloading ? 'Đang tạo .docx...' : 'Tải Cẩm nang (.docx)'}</span>
            </button>
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
