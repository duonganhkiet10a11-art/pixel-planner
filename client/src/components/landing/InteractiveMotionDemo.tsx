import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioLines, CheckCircle2, FolderCheck, MoonStar, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';

interface InteractiveMotionDemoProps {
  activeIdx: number;
  isPlaying: boolean;
}

const AI_PROMPTS = {
  vi: 'Xếp lịch Ca Đêm 18:00–06:00 & chừa nghỉ 00:00',
  en: 'Schedule Night Shift 18:00–06:00 with 00:00 break',
  ja: '夜勤 18:00–06:00（00:00 休憩含む）を予定化して',
} as const;

/**
 * 60fps Swiss Motion Graphics / Software Explainer interactive stage (lemo-opuscar inspired).
 * Zero overlaid captions inside the stage — captions live cleanly below the frame.
 */
export function InteractiveMotionDemo({ activeIdx, isPlaying }: InteractiveMotionDemoProps) {
  const { lang } = useTranslation();
  const promptTarget = AI_PROMPTS[lang] ?? AI_PROMPTS.vi;
  const [typedLen, setTypedLen] = useState(promptTarget.length);

  useEffect(() => {
    if (activeIdx !== 0 || !isPlaying) {
      setTypedLen(promptTarget.length);
      return undefined;
    }
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((prev) => (prev < promptTarget.length ? prev + 1 : prev));
    }, 45);
    return () => window.clearInterval(id);
  }, [activeIdx, isPlaying, promptTarget]);

  const typedText = promptTarget.slice(0, typedLen);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#14110F] p-4 text-[#FAF8F5] sm:p-7">
      {/* Subtle Swiss Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #F08A5D 1px, transparent 1px), linear-gradient(to bottom, #F08A5D 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Chapter 0: Virtual Cursor Typing AI Command -> Auto Schedule Cards */}
      {activeIdx === 0 && (
        <div className="relative z-10 flex h-full flex-col justify-between gap-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-[11px] text-[#A79B90]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F08A5D]">
              <Sparkles className="h-3.5 w-3.5" /> Hermès Co-Pilot · AI Engine
            </span>
            <span className="font-mono-num">Ctrl + N · Ctrl + K</span>
          </div>

          <div className="my-auto space-y-3">
            <div className="relative flex items-center gap-2 rounded-2xl border border-[#D96B38]/45 bg-[#1E1916] px-4 py-3 shadow-lg">
              <span className="font-mono-num text-xs text-[#F5F5F4] sm:text-sm">{typedText}</span>
              <motion.span
                animate={{ opacity: [1, 0, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="inline-block h-4 w-0.5 bg-[#D96B38]"
              />
              {/* Animated Virtual Cursor */}
              <motion.div
                animate={{ x: [120, 8, 8], y: [36, 4, 4] }}
                transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute right-6 top-3 h-3 w-3 rounded-full bg-[#D96B38] shadow-[0_0_16px_4px_rgba(217,107,56,0.55)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { time: '19:00', title: 'Deep Work Architecture', tag: 'HIGH · 75m' },
                { time: '00:00', title: 'Mid-Shift Recharge', tag: 'BREAK · 30m' },
                { time: '01:30', title: 'Deploy Production Patch', tag: 'HIGH · 60m' },
              ].map((card, i) => (
                <motion.div
                  key={card.time}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 + i * 0.25, duration: 0.4 }}
                  className="rounded-2xl border border-white/10 bg-[#211D1A] p-3"
                >
                  <div className="font-mono-num text-[11px] font-bold text-[#D96B38]">{card.time}</div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-[#FAF8F5]">{card.title}</div>
                  <div className="mt-1 font-mono-num text-[10px] text-[#A79B90]">{card.tag}</div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Chapter 1: Night Shift Timeline Scrolling Across Glowing 00:00 · Next Day */}
      {activeIdx === 1 && (
        <div className="relative z-10 flex h-full flex-col justify-between gap-2">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 text-[11px] text-[#A79B90]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F08A5D]">
              <MoonStar className="h-3.5 w-3.5" /> 18:00 → 06:00 Night Shift
            </span>
            <span className="font-mono-num text-emerald-400">0ms Optimistic Sync</span>
          </div>

          <motion.div
            animate={isPlaying ? { y: [8, -14, 0] } : { y: 0 }}
            transition={{ duration: 3.6, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
            className="my-auto space-y-2"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#211D1A] px-3.5 py-2.5">
              <span className="font-mono-num text-xs font-bold text-[#A79B90]">22:30</span>
              <span className="text-xs font-semibold">Code Review &amp; Security Audit</span>
            </div>

            <motion.div
              animate={{ boxShadow: ['0 0 0 rgba(217,107,56,0)', '0 0 24px rgba(217,107,56,0.45)', '0 0 0 rgba(217,107,56,0)'] }}
              transition={{ duration: 2.2, repeat: Infinity }}
              className="flex items-center gap-2 rounded-xl border border-[#D96B38] bg-[#D96B38]/20 px-3.5 py-1.5 text-[11px] font-bold text-[#F08A5D]"
            >
              <MoonStar className="h-3.5 w-3.5" />
              <span className="font-mono-num">00:00 · Next Day</span>
              <span className="h-px flex-1 bg-[#D96B38]/50" />
              <span>Continuous</span>
            </motion.div>

            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#211D1A] px-3.5 py-2.5">
              <span className="font-mono-num text-xs font-bold text-[#D96B38]">00:00</span>
              <span className="text-xs font-semibold">Mid-shift Break · Hydrate</span>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#D96B38]/40 bg-[#2A221D] px-3.5 py-2.5">
              <span className="font-mono-num text-xs font-bold text-[#F08A5D]">01:30</span>
              <span className="text-xs font-semibold">Deploy v1.0.2 Patch</span>
            </div>
          </motion.div>
        </div>
      )}

      {/* Chapter 2: J.A.R.V.I.S. 3D Orbital Arc Reactor Rings */}
      {activeIdx === 2 && (
        <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4">
          <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
            <motion.div
              animate={isPlaying ? { rotate: 360 } : undefined}
              transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full border-2 border-dashed border-[#D96B38]/60"
            />
            <motion.div
              animate={isPlaying ? { rotate: -360 } : undefined}
              transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-4 rounded-full border border-amber-400/50"
            />
            <motion.div
              animate={isPlaying ? { scale: [1, 1.08, 1] } : undefined}
              transition={{ duration: 1.8, repeat: Infinity }}
              className="flex h-20 w-20 items-center justify-center rounded-full border border-[#D96B38] bg-[#D96B38]/20 shadow-[0_0_32px_rgba(217,107,56,0.45)]"
            >
              <AudioLines className="h-8 w-8 text-[#F08A5D]" />
            </motion.div>
          </div>

          <div className="flex items-end gap-1.5" aria-hidden="true">
            {[0.4, 0.85, 0.6, 1, 0.7, 0.9, 0.5, 0.8].map((amp, i) => (
              <motion.span
                key={i}
                animate={isPlaying ? { scaleY: [0.35, amp, 0.35] } : { scaleY: 0.4 }}
                transition={{ duration: 0.75, delay: i * 0.08, repeat: Infinity }}
                className="h-6 w-1.5 origin-bottom rounded-full bg-[#D96B38]"
              />
            ))}
          </div>
          <div className="font-mono-num text-[11px] font-semibold text-emerald-300">
            1.25x · vi-VN / en-US / ja-JP · Barge-In Ready
          </div>
        </div>
      )}

      {/* Chapter 3: Disk Organizer Scan Beam & Safe Folder Sort */}
      {activeIdx === 3 && (
        <div className="relative z-10 flex h-full flex-col justify-between gap-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 text-[11px] text-[#A79B90]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F08A5D]">
              <FolderCheck className="h-3.5 w-3.5" /> Disk Organizer · Dry-Run &amp; Undo
            </span>
            <span className="font-mono-num text-emerald-400">Zero System Access</span>
          </div>

          <div className="relative my-auto grid grid-cols-2 gap-2.5 overflow-hidden rounded-2xl border border-white/10 bg-[#1B1714] p-3">
            <motion.div
              animate={isPlaying ? { x: ['-10%', '110%'] } : { x: '45%' }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-[#D96B38]/30 to-transparent"
            />
            {[
              { file: 'Q4-Report.docx', folder: 'Documents' },
              { file: 'Revenue-2026.xlsx', folder: 'Spreadsheets' },
              { file: 'UI-Audit.png', folder: 'Images' },
              { file: 'Pixel-Setup.exe', folder: 'Installers' },
            ].map((row, idx) => (
              <motion.div
                key={row.file}
                initial={{ opacity: 0.6, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.15 }}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#25201C] px-3 py-2 text-[11px]"
              >
                <span className="truncate font-mono-num text-[#FAF8F5]">{row.file}</span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D96B38]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F08A5D]">
                  <CheckCircle2 className="h-2.5 w-2.5" /> {row.folder}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
