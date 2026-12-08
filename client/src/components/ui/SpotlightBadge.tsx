import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';

export interface SpotlightBadgeProps {
  children: ReactNode;
  tone?: 'accent' | 'neutral' | 'success' | 'warning';
  dot?: boolean;
  className?: string;
}

const TONE_MAP = {
  accent:
    'bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--border-hairline)]',
  neutral:
    'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]',
  success:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  warning:
    'bg-amber-500/12 text-amber-700 border-amber-500/25',
};

export function SpotlightBadge({
  children,
  tone = 'accent',
  dot = false,
  className = '',
}: SpotlightBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-sm ${TONE_MAP[tone]} ${className}`}
    >
      {dot && (
        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-85" />
      )}
      {children}
    </span>
  );
}

export interface BlurTextProps {
  text: string;
  className?: string;
  delay?: number;
  splitBy?: 'words' | 'chars';
}

export function BlurText({
  text,
  className = '',
  delay = 0,
  splitBy = 'words',
}: BlurTextProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const tokens = splitBy === 'chars' ? text.split('') : text.split(' ');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const spans = el.querySelectorAll('[data-blur-token]');
    const ctx = gsap.context(() => {
      gsap.fromTo(
        spans,
        {
          opacity: 0,
          y: 10,
          filter: 'blur(8px)',
        },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.55,
          stagger: splitBy === 'chars' ? 0.02 : 0.045,
          delay,
          ease: 'power3.out',
        }
      );
    }, el);
    return () => ctx.revert();
  }, [text, delay, splitBy]);

  return (
    <span ref={containerRef} className={`inline-flex flex-wrap ${className}`}>
      {tokens.map((token, idx) => (
        <span
          key={`${token}-${idx}`}
          data-blur-token
          className="inline-block will-change-transform"
        >
          {token}
          {splitBy === 'words' && idx < tokens.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </span>
  );
}

export const SplitText = BlurText;
