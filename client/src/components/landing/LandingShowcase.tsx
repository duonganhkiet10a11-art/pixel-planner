import { ArrowDown, ArrowRight, Layers, LogIn, Sparkles } from 'lucide-react';
import { PASTEL_THEMES } from '../../styles/themes';
import type { PastelTheme } from '../../types/models';
import { BentoCard, ShimmerButton, SpotlightBadge } from '../ui';
import { CrossDevicePwaSection } from './CrossDevicePwaSection';
import { InteractiveProfessionShowcase } from './InteractiveProfessionShowcase';

interface LandingShowcaseProps {
  canReturnToWorkspace: boolean;
  activeTheme: PastelTheme;
  onSelectTheme: (theme: PastelTheme) => void;
  onOpenAuth: () => void;
  onEnterWorkspace: () => void;
}

const TECH_STACK = [
  'React 19',
  'TypeScript',
  'Tailwind v4',
  'Firebase Auth & Firestore',
  'Gemini 2.5 Flash',
  'Express + Prisma SQLite',
  'Socket.io + PWA',
];

export function LandingShowcase({
  canReturnToWorkspace,
  activeTheme,
  onSelectTheme,
  onOpenAuth,
  onEnterWorkspace,
}: LandingShowcaseProps) {
  const scrollToDemo = () => {
    document
      .getElementById('interactive-showcase')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh w-full">
      {/* Slim Landing Topbar */}
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            </div>
            <span className="font-display whitespace-nowrap text-sm font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-base">
              Pixel Planner
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="ceramic-surface hidden items-center gap-1 rounded-full px-2 py-1 sm:flex">
              {(Object.keys(PASTEL_THEMES) as PastelTheme[]).map((key) => {
                const theme = PASTEL_THEMES[key];
                const selected = activeTheme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`Xem thử màu ${theme.label}`}
                    onClick={() => onSelectTheme(key)}
                    className="flex h-6 w-6 items-center justify-center rounded-full"
                  >
                    <span
                      style={{ backgroundColor: theme.swatches[2] }}
                      className={`block h-3.5 w-3.5 rounded-full border border-white/60 transition-transform ${
                        selected
                          ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-1'
                          : 'opacity-75 hover:scale-105'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {canReturnToWorkspace ? (
              <ShimmerButton
                type="button"
                onClick={onEnterWorkspace}
                className="min-h-[38px] px-4 py-1.5 text-xs font-semibold"
              >
                <span>Quay lại Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </ShimmerButton>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="ceramic-surface inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)]"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-10 px-4 py-8 sm:space-y-12 sm:px-6 sm:py-12 lg:px-8">
        {/* 1. Hero Section */}
        <BentoCard
          hoverable={false}
          className="relative overflow-hidden p-6 sm:p-10 lg:p-12"
        >
          <div className="mx-auto max-w-3xl space-y-5 text-center">
            <div className="flex justify-center">
              <SpotlightBadge tone="accent" dot>
                Warm Minimalist Bento · Trợ lý AI Đa Ngành Nghề
              </SpotlightBadge>
            </div>

            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-5xl">
              Sắp xếp ngày làm việc thông minh theo đúng{' '}
              <span className="text-[var(--accent-primary)]">nhịp ngành nghề</span>{' '}
              của bạn
            </h1>

            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Pixel Planner kết hợp giao diện tinh gọn chuẩn Things 3 với trợ lý AI hiểu rõ thuật
              ngữ chuyên môn — tự động phân tích độ ưu tiên, chia khung giờ Time-blocking và đồng bộ
              tức thì giữa PC &amp; iPhone PWA.
            </p>

            <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
              <ShimmerButton
                type="button"
                onClick={canReturnToWorkspace ? onEnterWorkspace : onOpenAuth}
                className="min-h-[46px] w-full px-6 text-sm font-semibold sm:w-auto"
              >
                <span>Bắt đầu trải nghiệm miễn phí</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </ShimmerButton>

              <button
                type="button"
                onClick={scrollToDemo}
                className="ceramic-surface inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] sm:w-auto"
              >
                <ArrowDown className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
                <span>Xem demo tương tác</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-4 sm:grid-cols-3">
              {[
                { title: '6 Vai Trò Chuyên Biệt', sub: 'IT Dev · BA/PM · Sinh viên · Creative · Fitness' },
                { title: 'AI Time-Blocking 1 Chạm', sub: 'Tự xếp lịch theo giờ bắt đầu – kết thúc' },
                { title: 'Offline & Cloud Sync', sub: 'Firestore realtime + SQLite fallback cục bộ' },
              ].map((stat) => (
                <div
                  key={stat.title}
                  className="ceramic-surface rounded-2xl px-4 py-3 text-left"
                >
                  <div className="text-xs font-bold text-[var(--text-primary)]">{stat.title}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{stat.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </BentoCard>

        {/* 2. Interactive Bento Showcase */}
        <InteractiveProfessionShowcase />

        {/* 3. Cross-Device & PWA Highlight */}
        <CrossDevicePwaSection
          onStartNow={canReturnToWorkspace ? onEnterWorkspace : onOpenAuth}
        />

        {/* 4. Portfolio Footer */}
        <footer className="ceramic-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span>Pixel Planner Atelier · Crafted by Duong Anh Kiet</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Full-stack personal time studio tối ưu cho hiệu suất sâu và trải nghiệm di động.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TECH_STACK.map((tech) => (
              <span
                key={tech}
                className="font-mono-num rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]"
              >
                {tech}
              </span>
            ))}
          </div>
        </footer>
      </main>
    </div>
  );
}
