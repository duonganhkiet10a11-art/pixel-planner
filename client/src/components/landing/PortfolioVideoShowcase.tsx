import { useRef, useState } from 'react';
import { Download, Maximize2, Pause, Play, Sparkles } from 'lucide-react';
import { BentoCard, SpotlightBadge } from '../ui';

export function PortfolioVideoShowcase() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [videoError, setVideoError] = useState(false);

  const togglePlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleFullscreen = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => {});
    }
  };

  return (
    <section aria-label="Video giới thiệu Pixel Planner" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="editorial-label">Video Trình Chiếu Trung Tâm · 1280×720 HD</span>
          <h2 className="font-display mt-1 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            Xem Pixel Planner vận hành trong 16 giây
          </h2>
        </div>
        <SpotlightBadge tone="accent" dot>
          H.264 MP4 · PC &amp; iPhone Safari
        </SpotlightBadge>
      </div>

      <BentoCard hoverable={false} padding="none" className="overflow-hidden p-3 sm:p-4">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-sm">
          {!videoError ? (
            <video
              ref={videoRef}
              src="/media/pixel-planner-demo.mp4"
              poster="/media/pixel-planner-poster.png"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onError={() => setVideoError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Sparkles className="h-6 w-6 animate-pulse" strokeWidth={1.6} />
              </span>
              <div className="font-display text-base font-bold text-[var(--text-primary)]">
                Pixel Planner AI Agent Showcase
              </div>
              <p className="max-w-md text-xs text-[var(--text-muted)]">
                Trình duyệt đang tạm chặn phát video tự động — bạn có thể xem thử khu Demo Tương Tác ngay bên dưới hoặc tải video trực tiếp.
              </p>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={videoError}
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? 'Tạm dừng video' : 'Phát video'}
              className="ceramic-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-45 sm:min-h-[38px]"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5 text-[var(--accent-primary)]" /> : <Play className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
              <span>{isPlaying ? 'Tạm dừng' : 'Phát video'}</span>
            </button>

            <button
              type="button"
              disabled={videoError}
              onClick={handleFullscreen}
              aria-label="Xem toàn màn hình"
              className="ceramic-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-45 sm:min-h-[38px]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Toàn màn hình</span>
            </button>
          </div>

          <a
            href="/media/pixel-planner-demo.mp4"
            download="pixel-planner-demo.mp4"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 text-xs font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-[var(--accent-contrast)] sm:min-h-[38px]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tải video giới thiệu (.mp4)</span>
          </a>
        </div>
      </BentoCard>
    </section>
  );
}
