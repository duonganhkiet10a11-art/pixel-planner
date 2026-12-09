import { useRef, useState } from 'react';
import { Download, Maximize2, Pause, Play, Sparkles } from 'lucide-react';
import { BentoCard, LuxuryButton } from '../ui';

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
        <div className="space-y-1">
          <span className="font-mono-num text-xs font-medium text-[var(--accent-primary)]">
            Xem trực tiếp luồng làm việc
          </span>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            Pixel Planner vận hành thực tế trong 16 giây
          </h2>
        </div>
        <span className="font-mono-num text-xs text-[var(--text-muted)]">
          1280×720 · MP4 H.264
        </span>
      </div>

      <BentoCard hoverable={false} spotlight={false} padding="none" className="tactile-bezel overflow-hidden p-3 sm:p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
          </div>
          <span className="font-mono-num truncate text-[11px] font-medium text-[var(--text-muted)]">
            pixel-planner-demo.mp4
          </span>
          <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isPlaying && !videoError ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'
              }`}
            />
            {isPlaying && !videoError ? 'Đang phát' : 'Tạm dừng'}
          </span>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-sm">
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
                <Sparkles className="h-6 w-6" strokeWidth={1.6} />
              </span>
              <div className="font-display text-base font-bold text-[var(--text-primary)]">
                Video giới thiệu Pixel Planner
              </div>
              <p className="max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
                Trình duyệt đang tạm chặn phát video tự động. Bạn có thể bấm thử khu Demo Tương Tác ngay bên dưới hoặc tải file MP4 về máy.
              </p>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <LuxuryButton
              variant="secondary"
              size="sm"
              disabled={videoError}
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? 'Tạm dừng video' : 'Phát video'}
              leftIcon={
                isPlaying ? (
                  <Pause className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.8} />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.8} />
                )
              }
            >
              {isPlaying ? 'Tạm dừng' : 'Phát video'}
            </LuxuryButton>

            <LuxuryButton
              variant="ghost"
              size="sm"
              disabled={videoError}
              onClick={handleFullscreen}
              aria-label="Xem toàn màn hình"
              leftIcon={<Maximize2 className="h-3.5 w-3.5" strokeWidth={1.7} />}
            >
              <span className="hidden sm:inline">Toàn màn hình</span>
            </LuxuryButton>
          </div>

          <a
            href="/media/pixel-planner-demo.mp4"
            download="pixel-planner-demo.mp4"
            className="tactile-btn tactile-btn-secondary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold sm:min-h-[36px]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.7} />
            <span>Tải video (.mp4)</span>
          </a>
        </div>
      </BentoCard>
    </section>
  );
}
