import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Briefcase,
  Check,
  Clock,
  Dumbbell,
  GraduationCap,
  Laptop,
  Palette,
  Sparkles,
} from 'lucide-react';
import type { Profession } from '../../types/models';
import { PROFESSION_OPTIONS } from '../../utils/professionPrompts';
import { BentoCard, SpotlightBadge } from '../ui';

const DEMO_PROFESSIONS: {
  id: Exclude<Profession, 'CUSTOM'>;
  Icon: typeof Laptop;
  sampleBlocks: [string, string, string];
}[] = [
  {
    id: 'IT_DEV',
    Icon: Laptop,
    sampleBlocks: [
      '09:15–09:45 · Standup & Review PR #142',
      '10:00–12:00 · Deep Work: Auth & Firestore Sync',
      '16:00–17:00 · Kiểm thử CI/CD & Deploy production',
    ],
  },
  {
    id: 'BUSINESS_BA',
    Icon: Briefcase,
    sampleBlocks: [
      '09:30–11:00 · Soạn thảo SRS module Onboarding',
      '14:00–15:00 · Họp Sync Stakeholder & Chốt KPI',
      '16:30–17:30 · Nghiệm thu UAT & Action Items',
    ],
  },
  {
    id: 'STUDENT',
    Icon: GraduationCap,
    sampleBlocks: [
      '09:00–10:50 · 2 phiên Pomodoro ôn tập thuật toán',
      '14:30–16:00 · Hoàn thành bài Lab đúng deadline',
      '20:00–21:00 · Tổng hợp Note & ôn Flashcard Exam',
    ],
  },
  {
    id: 'CREATIVE',
    Icon: Palette,
    sampleBlocks: [
      '09:30–10:30 · Thu thập Moodboard & Đọc Brief',
      '10:30–12:30 · Flow State: Phác thảo Concept chính',
      '16:00–17:30 · Polish micro-interaction & Xuất file',
    ],
  },
  {
    id: 'FITNESS_LIFESTYLE',
    Icon: Dumbbell,
    sampleBlocks: [
      '08:00–08:30 · Chuẩn bị bữa ăn đủ Protein & Macro',
      '17:30–18:30 · Tập Ngực + Vai & Cardio 20 phút',
      '21:00–21:20 · Giãn cơ phục hồi & Giữ streak',
    ],
  },
];

export function InteractiveProfessionShowcase() {
  const [selected, setSelected] = useState<Exclude<Profession, 'CUSTOM'>>('IT_DEV');
  const [doneDemoTitles, setDoneDemoTitles] = useState<Record<string, boolean>>({});

  const activeDemo =
    DEMO_PROFESSIONS.find((item) => item.id === selected) ?? DEMO_PROFESSIONS[0];
  const meta = PROFESSION_OPTIONS[selected];

  const toggleDemoTask = (title: string) => {
    setDoneDemoTitles((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  return (
    <section id="interactive-showcase" className="scroll-mt-20 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="editorial-label">Trải nghiệm tương tác trực tiếp</span>
          <h2 className="font-display mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Một Workspace — Biến hóa theo ngành của bạn
          </h2>
        </div>

        <div className="ceramic-surface flex flex-wrap items-center gap-1 rounded-3xl p-1.5 sm:flex-nowrap sm:rounded-full sm:p-1">
          {DEMO_PROFESSIONS.map(({ id, Icon }) => {
            const active = selected === id;
            const opt = PROFESSION_OPTIONS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelected(id)}
                className={`relative flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-[38px] sm:flex-initial ${
                  active
                    ? 'text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="landing-demo-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--accent-primary)] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.6} />
                <span className="relative z-10">{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <BentoCard hoverable={false} className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <SpotlightBadge tone="accent" dot>
              AI Persona · {meta.shortLabel}
            </SpotlightBadge>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              {meta.keywords}
            </span>
          </div>

          <p className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 p-3.5 text-sm leading-relaxed text-[var(--text-primary)]">
            &ldquo;{meta.greeting}&rdquo;
          </p>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span>AI Gợi ý Time-blocking theo giờ làm việc</span>
            </div>
            <div className="space-y-1.5">
              {activeDemo.sampleBlocks.map((block) => (
                <div
                  key={block}
                  className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                >
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.6} />
                  <span className="font-mono-num min-w-0 truncate">{block}</span>
                </div>
              ))}
            </div>
          </div>
        </BentoCard>

        <BentoCard hoverable={false} className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                Mẫu Công Việc Chuyên Biệt ({meta.shortLabel})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Bấm vào từng dòng để thử cảm giác hoàn thành việc
              </p>
            </div>
            <SpotlightBadge tone="neutral">Demo sống</SpotlightBadge>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80">
            {meta.quickTemplates.map((tpl) => {
              const checked = Boolean(doneDemoTitles[tpl.title]);
              return (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => toggleDemoTask(tpl.title)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--surface-elevated)]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        checked
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-strong)] bg-white/70'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={2.2} />}
                    </span>
                    <span
                      className={`truncate text-sm font-medium ${
                        checked
                          ? 'text-[var(--text-muted)] line-through'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {tpl.title}
                    </span>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-full border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                    {tpl.dueTime ?? '09:00'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {meta.promptChips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]"
              >
                {chip}
              </span>
            ))}
          </div>
        </BentoCard>
      </div>
    </section>
  );
}
