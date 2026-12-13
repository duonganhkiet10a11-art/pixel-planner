import { useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import gsap from 'gsap';

export interface BentoCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  hoverable?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  spotlight?: boolean;
}

const PADDING_MAP = {
  none: '',
  sm: 'p-3.5 sm:p-5',
  md: 'p-4 sm:p-6',
  lg: 'p-5 sm:p-8',
};

export function BentoCard({
  children,
  className = '',
  hoverable = true,
  padding = 'md',
  spotlight = true,
  onMouseMove,
  onMouseEnter,
  onMouseLeave,
  ...rest
}: BentoCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !hoverable) return;
    return () => {
      gsap.killTweensOf(el);
    };
  }, [hoverable]);

  const handleEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if (hoverable && cardRef.current) {
      gsap.to(cardRef.current, {
        y: -3,
        duration: 0.35,
        ease: 'power2.out',
      });
    }
    if (spotlight && glowRef.current) {
      gsap.to(glowRef.current, { opacity: 1, duration: 0.3 });
    }
    onMouseEnter?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    if (hoverable && cardRef.current) {
      gsap.to(cardRef.current, {
        y: 0,
        duration: 0.45,
        ease: 'power3.out',
      });
    }
    if (spotlight && glowRef.current) {
      gsap.to(glowRef.current, { opacity: 0, duration: 0.35 });
    }
    onMouseLeave?.(e);
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (spotlight && cardRef.current && glowRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      glowRef.current.style.background = `radial-gradient(320px circle at ${x}px ${y}px, var(--accent-soft), transparent 70%)`;
    }
    onMouseMove?.(e);
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onMouseMove={handleMove}
      className={`luxury-glass relative overflow-hidden rounded-3xl ${PADDING_MAP[padding]} ${className}`}
      {...rest}
    >
      {spotlight && (
        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
