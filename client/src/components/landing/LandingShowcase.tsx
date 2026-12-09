import { useState } from 'react';
import { ArrowDown, ArrowRight, FileDown, Layers, LogIn, Sparkles, UserCheck } from 'lucide-react';
import { PASTEL_THEMES } from '../../styles/themes';
import type { PastelTheme, Profession } from '../../types/models';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { PwaInstallControl } from '../dashboard/PwaInstallControl';
import { BentoCard, ShimmerButton, SpotlightBadge } from '../ui';
import { CrossDevicePwaSection } from './CrossDevicePwaSection';
import { InteractiveProfessionShowcase } from './InteractiveProfessionShowcase';
import { PortfolioVideoShowcase } from './PortfolioVideoShowcase';

interface LandingShowcaseProps {
  canReturnToWorkspace: boolean;
  activeTheme: PastelTheme;
  onSelectTheme: (theme: PastelTheme) => void;
  onOpenAuth: () => void;
  onEnterWorkspace: () => void;
}

const BENEFITS = [
  {
    title: '1. Tự đặt tên & tính cách AI như Claude',
    desc: 'Đặt tên AI (Claude, An, Mây...), chọn cách xưng hô và phong cách đồng hành hợp gu riêng.',
  },
  {
    title: '2. Ra lệnh tự nhiên — AI tự chia giờ & có nút Hoàn tác',
    desc: 'Nhắn một câu đời thường, AI tự tạo việc vào giờ vàng, né giờ nghỉ và cho phép Hoàn tác 1 chạm.',
  },
  {
    title: '3. Đồng bộ PC, iPhone & bản Windows .exe chạy miễn phí',
    desc: 'Lưu phiên đăng nhập bền vững giữa máy tính, iPhone Safari PWA và bản Desktop miễn phí.',
  },
] as const;

export function LandingShowcase({
  canReturnToWorkspace,
  activeTheme,
  onSelectTheme,
  onOpenAuth,
  onEnterWorkspace,
}: LandingShowcaseProps) {
  const [demoAiName, setDemoAiName] = useState('Claude');
  const [demoScenarioIdx, setDemoScenarioIdx] = useState(0);
  const [demoProfession, setDemoProfession] = useState<Profession>('HEALTHCARE');
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  const scrollToDemo = () => {
    document.getElementById('interactive-showcase')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleDownloadDemoDocx = async () => {
    setDownloadingDocx(true);
    try {
      await downloadPersonalizedDocxGuide({
        companionName: demoAiName,
        profession: demoProfession,
      });
    } finally {
      setDownloadingDocx(false);
    }
  };

  return (
    <div className="min-h-dvh w-full overflow-x-clip">
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 shrink items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            </div>
            <span className="font-display truncate text-sm font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-base">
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
                        selected ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-1' : 'opacity-75 hover:scale-105'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <PwaInstallControl />

            {canReturnToWorkspace ? (
              <ShimmerButton type="button" onClick={onEnterWorkspace} className="min-h-[44px] px-3.5 py-1.5 text-xs font-semibold sm:min-h-[40px]">
                <span>Quay lại Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </ShimmerButton>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="ceramic-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent-primary)] sm:min-h-[40px]"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-10 px-3 py-7 sm:space-y-12 sm:px-6 sm:py-12 lg:px-8">
        {/* Hero: 5-second clear value proposition */}
        <BentoCard hoverable={false} className="relative overflow-hidden p-5 sm:p-10 lg:p-12">
          <div className="mx-auto max-w-3xl space-y-5 text-center">
            <div className="flex justify-center">
              <SpotlightBadge tone="accent" dot>
                Trợ lý AI Cá nhân hóa · Warm Luxury Minimalist
              </SpotlightBadge>
            </div>

            <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-5xl">
              Người bạn AI tự sắp xếp lịch trình &amp; quản lý công việc{' '}
              <span className="text-[var(--accent-primary)]">cho riêng bạn</span>
            </h1>

            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Không cần biết thuật ngữ kỹ thuật. Chỉ cần đặt tên người bạn AI của bạn, nói việc cần làm bằng tiếng Việt tự nhiên — AI sẽ tự chia khung giờ hợp lý và luôn có nút Hoàn tác an toàn.
            </p>

            <div className="flex flex-col flex-wrap items-center justify-center gap-2.5 pt-2 sm:flex-row">
              <ShimmerButton
                type="button"
                onClick={canReturnToWorkspace ? onEnterWorkspace : onOpenAuth}
                className="min-h-[46px] w-full px-5 text-sm font-semibold sm:w-auto"
              >
                <span>{canReturnToWorkspace ? 'Quay lại Workspace' : 'Đăng nhập & Đồng bộ'}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </ShimmerButton>

              <button
                type="button"
                onClick={onEnterWorkspace}
                className="ceramic-surface inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] sm:w-auto"
              >
                <UserCheck className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
                <span>Dùng thử ngay (Chế độ Khách)</span>
              </button>

              <button
                type="button"
                disabled={downloadingDocx}
                onClick={() => void handleDownloadDemoDocx()}
                className="ceramic-surface inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-60 sm:w-auto"
              >
                <FileDown className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
                <span>{downloadingDocx ? 'Đang tạo .docx...' : `Tải Cẩm nang (${demoAiName}) (.docx)`}</span>
              </button>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={scrollToDemo}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                <span>Xem thử AI chia lịch ngay bên dưới</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
              {BENEFITS.map((item) => (
                <div key={item.title} className="ceramic-surface rounded-2xl p-4 text-left">
                  <div className="text-xs font-bold leading-snug text-[var(--text-primary)]">{item.title}</div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </BentoCard>

        <PortfolioVideoShowcase />

        <InteractiveProfessionShowcase
          aiName={demoAiName}
          scenarioIdx={demoScenarioIdx}
          onChangeAiName={setDemoAiName}
          onChangeScenario={(idx, prof) => {
            setDemoScenarioIdx(idx);
            setDemoProfession(prof);
          }}
        />

        <CrossDevicePwaSection onStartNow={canReturnToWorkspace ? onEnterWorkspace : onOpenAuth} />

        <footer className="ceramic-surface flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.6} />
              <span>Pixel Planner Atelier · Trợ lý AI Đa Ngành Nghề</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Tối ưu cho sự tập trung sâu trên PC, iPhone Safari PWA &amp; Windows Desktop.
            </p>
          </div>
          <button
            type="button"
            onClick={onEnterWorkspace}
            className="ceramic-surface inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <span>Dùng thử ngay (Chế độ Khách)</span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          </button>
        </footer>
      </main>
    </div>
  );
}
