import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import type { AIVibe } from '../types/models';
import { SpotlightBadge } from './ui/SpotlightBadge';
import { CompanionVectorScene } from './companion/CompanionVectors';

export type CompanionState =
  | 'IDLE'
  | 'USER_TYPING'
  | 'AI_THINKING'
  | 'CELEBRATING';

export interface AiCompanionStageProps {
  vibe: AIVibe;
  companionName?: string;
  professionLabel?: string;
  welcomeGreeting?: string;
  isUserTyping?: boolean;
  isAiThinking?: boolean;
  celebrateTrigger?: number;
  statusNote?: string;
}

const STATE_LABELS: Record<CompanionState, string> = {
  IDLE: 'Sẵn sàng đồng hành',
  USER_TYPING: 'Đang lắng nghe bạn gõ...',
  AI_THINKING: 'Đang tổng hợp gợi ý...',
  CELEBRATING: 'Tuyệt vời! Hoàn thành xuất sắc',
};

const CONFETTI_OFFSETS = [
  { x: -64, y: -56, color: '#F29F80' },
  { x: -34, y: -74, color: '#8CC4A2' },
  { x: 0, y: -82, color: '#E88AA5' },
  { x: 36, y: -72, color: '#78B5E2' },
  { x: 66, y: -54, color: '#A592E2' },
  { x: -48, y: -32, color: '#F6CA7E' },
  { x: 50, y: -34, color: '#86D2C5' },
];

export function AiCompanionStage({
  vibe,
  companionName,
  professionLabel,
  welcomeGreeting,
  isUserTyping = false,
  isAiThinking = false,
  celebrateTrigger = 0,
  statusNote,
}: AiCompanionStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [isCelebrating, setIsCelebrating] = useState(false);

  // Trigger 3s celebration window whenever celebrateTrigger increments
  useEffect(() => {
    if (!celebrateTrigger) return;
    setIsCelebrating(true);
    const timer = window.setTimeout(() => {
      setIsCelebrating(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [celebrateTrigger]);

  const activeState: CompanionState = useMemo(() => {
    if (isCelebrating) return 'CELEBRATING';
    if (isAiThinking) return 'AI_THINKING';
    if (isUserTyping) return 'USER_TYPING';
    return 'IDLE';
  }, [isCelebrating, isAiThinking, isUserTyping]);

  // GSAP Timeline orchestrating the 4 companion states
  useEffect(() => {
    const root = stageRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const body = root.querySelector('[data-character-body]');
      const head = root.querySelector('[data-character-head]');
      const leftHand = root.querySelector('[data-hand-left]');
      const rightHand = root.querySelector('[data-hand-right]');
      const screenGlow = root.querySelector('[data-screen-glow]');
      const halo = root.querySelector('[data-halo]');
      const typingSparks = root.querySelectorAll('[data-typing-spark]');
      const thinkingDots = root.querySelectorAll('[data-thinking-dot]');
      const confetti = root.querySelectorAll('[data-confetti]');

      // Reset transient elements
      gsap.set([typingSparks, confetti], { opacity: 0, x: 0, y: 0, scale: 0.6 });
      gsap.set(thinkingDots, { opacity: 0.25, scale: 0.85, y: 0 });

      if (activeState === 'IDLE') {
        const tl = gsap.timeline({ repeat: -1, yoyo: true });
        tl.to(body, { y: -3, duration: 2.2, ease: 'sine.inOut' }, 0)
          .to(head, { rotation: 1.5, duration: 2.6, ease: 'sine.inOut' }, 0)
          .to(screenGlow, { opacity: 0.45, duration: 2.0, ease: 'sine.inOut' }, 0);
      } else if (activeState === 'USER_TYPING') {
        const tl = gsap.timeline({ repeat: -1 });
        tl.to(leftHand, { y: -6, x: 2, duration: 0.14, ease: 'power1.inOut' }, 0)
          .to(leftHand, { y: 0, x: 0, duration: 0.14, ease: 'power1.inOut' }, 0.14)
          .to(rightHand, { y: -6, x: -2, duration: 0.14, ease: 'power1.inOut' }, 0.1)
          .to(rightHand, { y: 0, x: 0, duration: 0.14, ease: 'power1.inOut' }, 0.24);

        gsap.to(body, {
          y: -1.5,
          duration: 0.35,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });

        typingSparks.forEach((spark, idx) => {
          gsap.fromTo(
            spark,
            { opacity: 0, y: 12, x: (idx - 1) * 14, scale: 0.6 },
            {
              opacity: 0.9,
              y: -34,
              scale: 1.1,
              duration: 1.1,
              repeat: -1,
              delay: idx * 0.28,
              ease: 'power1.out',
            }
          );
        });
      } else if (activeState === 'AI_THINKING') {
        const tl = gsap.timeline({ repeat: -1 });
        tl.to(leftHand, { y: -7, duration: 0.09, ease: 'power1.inOut' }, 0)
          .to(leftHand, { y: 0, duration: 0.09, ease: 'power1.inOut' }, 0.09)
          .to(rightHand, { y: -7, duration: 0.09, ease: 'power1.inOut' }, 0.06)
          .to(rightHand, { y: 0, duration: 0.09, ease: 'power1.inOut' }, 0.15);

        gsap.to(screenGlow, {
          opacity: 0.9,
          scale: 1.06,
          duration: 0.45,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });

        gsap.to(thinkingDots, {
          y: -5,
          opacity: 1,
          scale: 1.15,
          duration: 0.35,
          stagger: { each: 0.12, repeat: -1, yoyo: true },
          ease: 'power2.inOut',
        });
      } else if (activeState === 'CELEBRATING') {
        gsap.fromTo(
          halo,
          { scale: 0.85, opacity: 0.4 },
          {
            scale: 1.25,
            opacity: 0.9,
            duration: 0.8,
            repeat: 3,
            yoyo: true,
            ease: 'sine.inOut',
          }
        );

        gsap.to(body, {
          y: -8,
          duration: 0.4,
          repeat: 5,
          yoyo: true,
          ease: 'power2.out',
        });

        gsap.to([leftHand, rightHand], {
          y: -18,
          duration: 0.45,
          repeat: 5,
          yoyo: true,
          ease: 'back.out(1.7)',
        });

        confetti.forEach((piece, idx) => {
          const target = CONFETTI_OFFSETS[idx % CONFETTI_OFFSETS.length];
          gsap.fromTo(
            piece,
            { opacity: 1, x: 0, y: 0, scale: 0.5, rotation: 0 },
            {
              opacity: 0,
              x: target.x,
              y: target.y,
              scale: 1.15,
              rotation: idx % 2 === 0 ? 140 : -140,
              duration: 1.4,
              repeat: 1,
              delay: idx * 0.08,
              ease: 'power2.out',
            }
          );
        });
      }
    }, root);

    return () => ctx.revert();
  }, [activeState, vibe]);

  return (
    <div
      ref={stageRef}
      className="relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 p-3.5"
    >
      <div className="flex w-full items-center justify-between gap-2">
        <SpotlightBadge
          tone={activeState === 'CELEBRATING' ? 'success' : 'accent'}
          dot
          className="shrink-0 whitespace-nowrap"
        >
          {companionName || 'Claude'}
          {professionLabel ? ` · ${professionLabel}` : ''}
        </SpotlightBadge>

        <span className="truncate text-[11px] font-medium text-[var(--text-muted)]">
          {statusNote ?? STATE_LABELS[activeState]}
        </span>
      </div>

      <div className="relative my-1.5 h-32 w-full max-w-[260px] sm:h-36">
        <CompanionVectorScene vibe={vibe} />

        {/* Subtle Pastel Typing Sparks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center gap-4"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              data-typing-spark
              className="h-2 w-2 rounded-full bg-[var(--accent-primary)] opacity-0 shadow-[0_0_8px_var(--accent-primary)]"
            />
          ))}
        </div>

        {/* Thinking Waveform Dots */}
        {activeState === 'AI_THINKING' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-4 flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 shadow-sm"
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                data-thinking-dot
                className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]"
              />
            ))}
          </div>
        )}

        {/* Celebration Pastel Confetti */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          {CONFETTI_OFFSETS.map((item, idx) => (
            <span
              key={idx}
              data-confetti
              style={{ backgroundColor: item.color }}
              className="absolute h-2.5 w-2.5 rounded-full opacity-0"
            />
          ))}
        </div>
      </div>

      {welcomeGreeting && activeState === 'IDLE' && (
        <p className="mt-0.5 text-center text-[11px] leading-snug text-[var(--text-secondary)]">
          {welcomeGreeting}
        </p>
      )}
    </div>
  );
}
