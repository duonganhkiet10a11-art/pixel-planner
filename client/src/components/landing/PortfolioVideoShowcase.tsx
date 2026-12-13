import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, Sparkles } from 'lucide-react';

interface ShowcaseChapter {
  id: string;
  label: string;
  title: string;
  caption: string;
  image: string;
}

const SHOWCASE_CHAPTERS: readonly ShowcaseChapter[] = [
  {
    id: '01',
    label: '01. Hermès Workspace',
    title: 'Không gian điều hành tối giản · 1-Mục-1-Trang',
    caption: 'Sân khấu tập trung kem ấm & Obsidian Dark, bộ chọn Model gọn và phím tắt Ctrl+N / Ctrl+K.',
    image: '/media/demo-ch1-workspace.png',
  },
  {
    id: '02',
    label: '02. Ca Đêm qua 00:00',
    title: 'Trục thời gian vắt qua nửa đêm · Shift Briefing',
    caption: 'Hỗ trợ Ca Ngày (06:00–23:00), Ca Đêm (18:00–06:00) liền mạch qua mốc 00:00 · Ngày kế tiếp.',
    image: '/media/demo-ch2-nightshift.png',
  },
  {
    id: '03',
    label: '03. J.A.R.V.I.S. Live HUD',
    title: 'Đàm thoại rảnh tay · Arc Reactor 3 vòng quỹ đạo',
    caption: 'Phản hồi biên độ giọng nói thực, tự ngắt 1.3s và Barge-In ngắt lời tức thì.',
    image: '/media/demo-ch3-jarvis-hud.png',
  },
  {
    id: '04',
    label: '04. Dọn ổ đĩa & Auditor',
    title: 'Brain Dump · Disk Organizer Dry-Run · AI Web Auditor',
    caption: 'Quét SEO/CORS/Security Headers, phân loại thư mục cục bộ có Undo hoàn tác.',
    image: '/media/demo-ch4-web-auditor.png',
  },
];

const CHAPTER_DURATION_MS = 4500;

export function PortfolioVideoShowcase() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isPlaying) return undefined;
    let rafId = 0;
    let start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / CHAPTER_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed >= CHAPTER_DURATION_MS) {
        start = now;
        setActiveIdx((prev) => (prev + 1) % SHOWCASE_CHAPTERS.length);
        setProgress(0);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, activeIdx]);

  const jumpTo = (idx: number) => {
    setActiveIdx((idx + SHOWCASE_CHAPTERS.length) % SHOWCASE_CHAPTERS.length);
    setProgress(0);
  };

  const handleFullscreen = () => {
    if (stageRef.current?.requestFullscreen) {
      void stageRef.current.requestFullscreen().catch(() => {});
    }
  };

  const current = SHOWCASE_CHAPTERS[activeIdx] ?? SHOWCASE_CHAPTERS[0];

  return (
    <section
      id="video-demo"
      aria-label="Demo tương tác Pixel Planner v1.0.2"
      className="mx-auto w-full max-w-5xl scroll-mt-24 px-4 sm:px-6"
    >
      <div className="mx-auto max-w-2xl space-y-2 text-center">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D96B43]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Interactive Showcase · v1.0.2</span>
        </span>
        <h2 className="font-editorial text-3xl font-semibold text-[#1F1B18] sm:text-4xl">
          Trải nghiệm J.A.R.V.I.S. Co-Pilot thực tế
        </h2>
        <p className="text-sm leading-relaxed text-[#6E655F]">
          Khám phá 4 chương nâng cấp trực quan trên phiên bản v1.0.2 với chuyển cảnh 60fps.
        </p>
      </div>

      <div
        ref={stageRef}
        className="mt-7 overflow-hidden rounded-3xl border border-[#E8E2D9] bg-[#14110F] shadow-[0_20px_50px_-14px_rgba(31,27,24,0.18)]"
      >
        <div className="relative aspect-video w-full overflow-hidden bg-[#14110F]">
          {SHOWCASE_CHAPTERS.map((chap, idx) => {
            const active = idx === activeIdx;
            return (
              <img
                key={chap.id}
                src={chap.image}
                alt={chap.title}
                loading={idx === 0 ? 'eager' : 'lazy'}
                onClick={() => setIsPlaying((v) => !v)}
                className={`absolute inset-0 h-full w-full cursor-pointer object-cover object-top transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-[1.015]'
                }`}
              />
            );
          })}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />

          {/* Live Caption + 60fps Controls */}
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 px-4 pb-3.5 pt-6 text-white sm:px-5">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-bold text-amber-400 sm:text-sm">{current.title}</div>
                <p className="line-clamp-1 text-[11px] text-white/80 sm:text-xs">{current.caption}</p>
              </div>
              <span className="font-mono-num hidden shrink-0 rounded-md border border-white/25 bg-black/40 px-2 py-0.5 text-[10px] font-semibold sm:inline-block">
                v1.0.2 · 60fps
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={isPlaying ? 'Tạm dừng trình chiếu' : 'Phát trình chiếu'}
                onClick={() => setIsPlaying((v) => !v)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
              </button>
              <button
                type="button"
                aria-label="Chương trước"
                onClick={() => jumpTo(activeIdx - 1)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Chương tiếp theo"
                onClick={() => jumpTo(activeIdx + 1)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="grid flex-1 grid-cols-4 gap-1.5">
                {SHOWCASE_CHAPTERS.map((chap, idx) => (
                  <button
                    key={chap.id}
                    type="button"
                    aria-label={`Chuyển đến ${chap.label}`}
                    onClick={() => jumpTo(idx)}
                    className="h-1.5 cursor-pointer overflow-hidden rounded-full bg-white/25"
                  >
                    <div
                      className="h-full rounded-full bg-[#D96B43]"
                      style={{
                        width: idx < activeIdx ? '100%' : idx === activeIdx ? `${progress}%` : '0%',
                      }}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label="Toàn màn hình"
                onClick={handleFullscreen}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Chapter Pills */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {SHOWCASE_CHAPTERS.map((chap, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={chap.id}
              type="button"
              data-attr={`video-chapter-${chap.id}`}
              onClick={() => jumpTo(idx)}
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
