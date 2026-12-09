import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  FileDown,
  Layers,
  LogIn,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { PASTEL_THEMES } from '../../styles/themes';
import type { PastelTheme, Profession } from '../../types/models';
import { ANALYTICS_EVENTS, trackEvent } from '../../utils/analytics';
import { downloadPersonalizedDocxGuide } from '../../utils/clientDocxFallback';
import { PwaInstallControl } from '../dashboard/PwaInstallControl';
import { BentoCard, LuxuryButton } from '../ui';
import { CrossDevicePwaSection } from './CrossDevicePwaSection';
import { FeatureBentoGrid } from './FeatureBentoGrid';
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
    step: '01',
    title: 'Đặt tên & tính cách AI theo ý bạn',
    desc: 'Chọn tên (Claude, An, Mây), cách xưng hô và giọng điệu đồng hành phù hợp với nhịp làm việc hằng ngày.',
  },
  {
    step: '02',
    title: 'Nhắn tiếng Việt — AI chia giờ & cho Hoàn tác',
    desc: 'Gõ một câu tự nhiên hoặc đính kèm Word/Excel, AI tự sắp vào giờ vàng, né giờ nghỉ và hoàn tác 1 chạm.',
  },
  {
    step: '03',
    title: 'Đồng bộ PC, iPhone Safari PWA & Windows',
    desc: 'Lưu phiên làm việc tức thì giữa máy tính, iPhone màn hình chính và ứng dụng Desktop chạy ngoại tuyến.',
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

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleDownloadDemoDocx = async () => {
    setDownloadingDocx(true);
    try {
      await downloadPersonalizedDocxGuide({
        companionName: demoAiName,
        profession: demoProfession,
      });
      trackEvent(ANALYTICS_EVENTS.GUIDE_DOCX_DOWNLOADED, {
        source: 'landing_hero',
        companion: demoAiName,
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
          <div className="flex min-w-0 shrink items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-xs">
              <Sparkles className="h-4 w-4" strokeWidth={1.7} />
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
                    className="flex h-7 w-7 items-center justify-center rounded-full"
                  >
                    <span
                      style={{ backgroundColor: theme.swatches[2] }}
                      className={`block h-3.5 w-3.5 rounded-full border border-white/70 transition-transform duration-150 ${
                        selected
                          ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-1'
                          : 'opacity-75 hover:scale-105'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <PwaInstallControl />

            {canReturnToWorkspace ? (
              <LuxuryButton
                variant="primary"
                size="sm"
                onClick={onEnterWorkspace}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />}
              >
                Mở Workspace
              </LuxuryButton>
            ) : (
              <LuxuryButton
                variant="secondary"
                size="sm"
                onClick={onOpenAuth}
                leftIcon={<LogIn className="h-3.5 w-3.5" strokeWidth={1.7} />}
              >
                Đăng nhập
              </LuxuryButton>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-14 px-3 py-8 sm:space-y-20 sm:px-6 sm:py-14 lg:px-8">
        <BentoCard
          hoverable={false}
          spotlight={false}
          className="relative overflow-hidden p-5 sm:p-10 lg:p-12"
        >
          <div className="mx-auto max-w-3xl space-y-6 text-center">
            <p className="font-mono-num text-xs font-medium text-[var(--accent-primary)]">
              Trợ lý quản lý lịch trình &amp; công việc cá nhân
            </p>

            <h1 className="font-display mx-auto max-w-[24ch] text-balance text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[var(--text-primary)] sm:text-5xl">
              Người bạn AI tự chia lịch trình{' '}
              <span className="text-[var(--accent-primary)]">theo nhịp sống của bạn</span>
            </h1>

            <p className="mx-auto max-w-[58ch] text-pretty text-[15px] leading-[1.65] text-[var(--text-secondary)] sm:text-base">
              Đặt tên cho người bạn AI của riêng bạn, nhắn đầu việc bằng tiếng Việt hoặc gửi file Word, Excel — hệ thống tự xếp vào khung giờ vàng, tránh giờ nghỉ và luôn cho phép Hoàn tác.
            </p>

            <div className="flex flex-col items-stretch justify-center gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <LuxuryButton
                variant="primary"
                size="lg"
                data-attr="hero-open-workspace"
                onClick={onEnterWorkspace}
                className="w-full sm:w-auto"
                rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.8} />}
              >
                {canReturnToWorkspace ? 'Mở Workspace của bạn' : 'Dùng thử Workspace ngay'}
              </LuxuryButton>

              <LuxuryButton
                variant="secondary"
                size="lg"
                loading={downloadingDocx}
                data-attr="hero-download-docx"
                onClick={() => void handleDownloadDemoDocx()}
                className="w-full sm:w-auto"
                leftIcon={<FileDown className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />}
              >
                {downloadingDocx ? 'Đang tạo .docx...' : 'Tải Cẩm nang (.docx)'}
              </LuxuryButton>

              <LuxuryButton
                variant="secondary"
                size="lg"
                data-attr="hero-scroll-pwa"
                onClick={() => scrollToSection('cross-device-pwa')}
                className="w-full sm:w-auto"
                leftIcon={<Smartphone className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />}
              >
                Cài đặt Đa Nền Tảng
              </LuxuryButton>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <LuxuryButton
                variant="ghost"
                size="sm"
                onClick={() => scrollToSection('interactive-showcase')}
                leftIcon={<ArrowDown className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
              >
                Xem thử AI chia lịch
              </LuxuryButton>
              {!canReturnToWorkspace && (
                <LuxuryButton
                  variant="ghost"
                  size="sm"
                  onClick={onOpenAuth}
                  leftIcon={<LogIn className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
                >
                  Đăng nhập &amp; Đồng bộ Cloud
                </LuxuryButton>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 pt-4 text-left sm:grid-cols-3">
              {BENEFITS.map((item) => (
                <div
                  key={item.step}
                  className="ceramic-surface flex flex-col gap-1.5 rounded-2xl p-4 sm:p-5"
                >
                  <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-primary)]">
                    {item.step}
                  </span>
                  <div className="text-[13px] font-semibold leading-snug text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <p className="text-xs leading-[1.6] text-[var(--text-muted)]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </BentoCard>

        <FeatureBentoGrid />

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

        <CrossDevicePwaSection
          onStartNow={canReturnToWorkspace ? onEnterWorkspace : onOpenAuth}
          isSignedIn={canReturnToWorkspace}
        />

        <footer className="ceramic-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.7} />
              <span>Pixel Planner · Không gian quản lý thời gian cá nhân</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Hoạt động đồng bộ trên trình duyệt PC, iPhone Safari PWA và ứng dụng Windows Desktop.
            </p>
          </div>
          <LuxuryButton
            variant="primary"
            size="md"
            onClick={onEnterWorkspace}
            className="w-full sm:w-auto"
            rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />}
          >
            {canReturnToWorkspace ? 'Mở Workspace' : 'Dùng thử ngay'}
          </LuxuryButton>
        </footer>
      </main>
    </div>
  );
}
