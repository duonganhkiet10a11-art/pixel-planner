import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Maximize2, Pause, Play, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { InteractiveMotionDemo } from './InteractiveMotionDemo';

const CHAPTER_DURATION_MS = 4500;

export function PortfolioVideoShowcase() {
  const { t } = useTranslation();
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<'interactive' | 'video'>('interactive');
  const [videoAvailable, setVideoAvailable] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const chapters = t.landing.demo.chapters;

  useEffect(() => {
    if (mode !== 'interactive' || !isPlaying) return undefined;
    let rafId = 0;
    let start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / CHAPTER_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed >= CHAPTER_DURATION_MS) {
        start = now;
        setActiveIdx((prev) => (prev + 1) % chapters.length);
        setProgress(0);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, isPlaying, activeIdx, chapters.length]);

  const jumpTo = (idx: number) => {
    setMode('interactive');
    setActiveIdx((idx + chapters.length) % chapters.length);
    setProgress(0);
  };

  const handleFullscreen = () => {
    if (stageRef.current?.requestFullscreen) {
      void stageRef.current.requestFullscreen().catch(() => {});
    }
  };

  const current = chapters[activeIdx] ?? chapters[0];

  return (
    <section
      id="video-demo"
      aria-label={t.landing.demo.title}
      className="mx-auto w-full max-w-5xl scroll-mt-24 px-4 sm:px-6"
    >
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D96B38]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t.landing.demo.eyebrow}</span>
        </span>
        <h2 className="font-editorial text-3xl font-semibold text-[#1F1B18] sm:text-4xl">
          {t.landing.demo.title}
        </h2>
        <p className="text-sm leading-relaxed text-[#6E655F]">
          {t.landing.demo.subtitle}
        </p>
      </div>

      <div
        ref={stageRef}
        className="mt-7 overflow-hidden rounded-3xl border border-[#E6DFD5] bg-[#14110F] shadow-[0_20px_50px_-14px_rgba(31,27,24,0.18)]"
      >
        {/* Clean 16:9 Stage with ZERO overlaid caption text */}
        <div className="relative aspect-video w-full overflow-hidden bg-[#14110F]">
          {mode === 'video' && videoAvailable ? (
            <video
              ref={videoRef}
              src="/demo/pixel-planner-v1.0.2.mp4"
              poster="/media/pixel-planner-poster.png"
              autoPlay
              loop
              muted
              playsInline
              controls
              onError={() => {
                setVideoAvailable(false);
                setMode('interactive');
              }}
              className="h-full w-full object-cover"
            />
          ) : (
            <InteractiveMotionDemo activeIdx={activeIdx} isPlaying={isPlaying} />
          )}
        </div>

        {/* Controls & Caption Bar cleanly BELOW the stage */}
        <div className="space-y-3 border-t border-white/10 bg-[#171412] px-4 py-3.5 text-[#FAF8F5] sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs font-bold text-[#F08A5D] sm:text-sm">{current.title}</div>
              <p className="text-[11px] text-[#CDC2B8] sm:text-xs">{current.caption}</p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {videoAvailable && (
                <div className="inline-flex rounded-full border border-white/15 bg-[#211D1A] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    data-attr="demo-mode-interactive"
                    onClick={() => setMode('interactive')}
                    className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
                      mode === 'interactive' ? 'bg-[#D96B38] text-white' : 'text-[#CDC2B8] hover:text-white'
                    }`}
                  >
                    {t.landing.demo.modeInteractive}
                  </button>
                  <button
                    type="button"
                    data-attr="demo-mode-video"
                    onClick={() => setMode('video')}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 transition-colors ${
                      mode === 'video' ? 'bg-[#D96B38] text-white' : 'text-[#CDC2B8] hover:text-white'
                    }`}
                  >
                    <Film className="h-3 w-3" />
                    <span>{t.landing.demo.modeVideo}</span>
                  </button>
                </div>
              )}

              {mode === 'interactive' && (
                <>
                  <button
                    type="button"
                    aria-label={isPlaying ? t.landing.demo.pause : t.landing.demo.play}
                    onClick={() => setIsPlaying((v) => !v)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
                  </button>
                  <button
                    type="button"
                    aria-label={t.landing.demo.prev}
                    onClick={() => jumpTo(activeIdx - 1)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.landing.demo.next}
                    onClick={() => jumpTo(activeIdx + 1)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                aria-label={t.landing.demo.fullscreen}
                onClick={handleFullscreen}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {chapters.map((chap, idx) => {
              const active = mode === 'interactive' && idx === activeIdx;
              return (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => jumpTo(idx)}
                  className={`relative min-h-[30px] cursor-pointer overflow-hidden rounded-full border px-3 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[#D96B38] bg-[#D96B38]/20 text-white'
                      : 'border-white/15 bg-[#211D1A] text-[#CDC2B8] hover:text-white'
                  }`}
                >
                  <span>{chap.label}</span>
                  {active && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[#D96B38]"
                      style={{ width: `${progress}%` }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
