import { useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

const VIDEO_CHAPTERS = [
  { id: '01', label: '01. Cá nhân hóa', startSec: 0, endSec: 3.57 },
  { id: '02', label: '02. Đọc File & Xếp lịch', startSec: 3.57, endSec: 7.14 },
  { id: '03', label: '03. Focus & Local AI', startSec: 7.14, endSec: 10.71 },
  { id: '04', label: '04. Đa thiết bị', startSec: 10.71, endSec: 15 },
] as const;

const fmtSec = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function PortfolioVideoShowcase() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(14.63);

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

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  };

  const seekToChapter = async (startSec: number) => {
    const el = videoRef.current;
    if (!el || videoError) return;
    el.currentTime = startSec;
    setCurrentTime(startSec);
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        // autoplay policy
      }
    }
  };

  const handleFullscreen = () => {
    const el = videoRef.current;
    if (el?.requestFullscreen) void el.requestFullscreen().catch(() => {});
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <section
      id="video-demo"
      aria-label="Video giới thiệu Pixel Planner"
      className="mx-auto w-full max-w-5xl scroll-mt-24 px-4 sm:px-6"
    >
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <span className="text-xs font-semibold text-[#D96B43]">Video Demo</span>
        <h2 className="font-editorial text-3xl font-semibold text-[#1F1B18] sm:text-4xl">
          Xem Pixel Planner hoạt động thực tế
        </h2>
        <p className="text-sm leading-relaxed text-[#6E655F]">
          Một video ngắn để bạn cảm nhận rõ hơn về trải nghiệm, tính năng và cách Pixel Planner đồng hành trong công việc hằng ngày.
        </p>
      </div>

      <div className="mt-7 overflow-hidden rounded-3xl border border-[#E8E2D9] bg-white shadow-[0_20px_50px_-14px_rgba(31,27,24,0.12)]">
        <div className="relative aspect-video w-full bg-[#FAF8F5]">
          {!videoError ? (
            <>
              <video
                ref={videoRef}
                src="/media/pixel-planner-demo.mp4?v=3"
                poster="/media/pixel-planner-poster.png?v=3"
                autoPlay
                loop
                muted={isMuted}
                playsInline
                preload="auto"
                onClick={() => void togglePlay()}
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) setDuration(d);
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => setVideoError(true)}
                className="h-full w-full cursor-pointer object-cover"
              />

              <button
                type="button"
                aria-label={isPlaying ? 'Tạm dừng video' : 'Phát video'}
                onClick={() => void togglePlay()}
                className={`absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#D96B43] text-white shadow-[0_12px_28px_-6px_rgba(217,107,67,0.65)] transition-opacity ${
                  isPlaying ? 'opacity-0 hover:opacity-100 focus:opacity-100' : 'opacity-100'
                }`}
              >
                {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
              </button>

              <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-4 pb-3 pt-8 text-white">
                <button
                  type="button"
                  aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                  onClick={() => void togglePlay()}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                </button>
                <span className="font-mono-num shrink-0 text-[11px] text-white/90">
                  {fmtSec(currentTime)} / {fmtSec(duration)}
                </span>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                  <div
                    className="h-full rounded-full bg-[#D96B43] transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <button
                  type="button"
                  aria-label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                  onClick={toggleMute}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  aria-label="Toàn màn hình"
                  onClick={handleFullscreen}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <span className="font-mono-num hidden rounded-md border border-white/30 px-2 py-0.5 text-[10px] font-semibold sm:inline-block">
                  60fps
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
              <BrandLogo size="lg" className="h-12 w-12" />
              <div className="font-editorial text-lg font-semibold text-[#1F1B18]">
                Video giới thiệu Pixel Planner
              </div>
              <p className="max-w-md text-xs text-[#6E655F]">
                Trình duyệt đang tạm chặn phát video tự động. Bạn có thể tải tệp MP4 hoặc mở Workspace để trải nghiệm trực tiếp.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 4 Chapter Pills */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {VIDEO_CHAPTERS.map((chap) => {
          const active = currentTime >= chap.startSec && currentTime < chap.endSec;
          return (
            <button
              key={chap.id}
              type="button"
              disabled={videoError}
              data-attr={`video-chapter-${chap.id}`}
              onClick={() => void seekToChapter(chap.startSec)}
              className={`min-h-[44px] cursor-pointer rounded-full px-5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#D96B43] text-white shadow-[0_8px_18px_-6px_rgba(217,107,67,0.5)]'
                  : 'border border-[#E8E2D9] bg-white text-[#1F1B18] hover:border-[#D96B43]/50'
              }`}
            >
              {chap.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
