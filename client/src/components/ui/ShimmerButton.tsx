import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import gsap from 'gsap';

export interface ShimmerButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  magnetic?: boolean;
  shimmer?: boolean;
}

export function ShimmerButton({
  children,
  className = '',
  variant = 'primary',
  magnetic = true,
  shimmer = true,
  onMouseMove,
  onMouseLeave,
  onPointerDown,
  onPointerUp,
  ...rest
}: ShimmerButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (magnetic && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const dx = (e.clientX - rect.left - rect.width / 2) * 0.16;
      const dy = (e.clientY - rect.top - rect.height / 2) * 0.16;
      gsap.to(btnRef.current, {
        x: dx,
        y: dy,
        duration: 0.3,
        ease: 'power2.out',
      });
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (magnetic && btnRef.current) {
      gsap.to(btnRef.current, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.5,
        ease: 'elastic.out(1, 0.45)',
      });
    }
    onMouseLeave?.(e);
  };

  const handleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (btnRef.current) {
      gsap.to(btnRef.current, { scale: 0.96, duration: 0.12, ease: 'power2.out' });
    }
    onPointerDown?.(e);
  };

  const handleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (btnRef.current) {
      gsap.to(btnRef.current, { scale: 1, duration: 0.25, ease: 'power2.out' });
    }
    onPointerUp?.(e);
  };

  const variantStyle =
    variant === 'primary'
      ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-[0_8px_22px_-6px_var(--accent-primary)] hover:brightness-105'
      : variant === 'secondary'
        ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
        : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]';

  return (
    <button
      ref={btnRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      className={`group relative inline-flex min-h-[44px] items-center justify-center gap-2 overflow-hidden rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] disabled:pointer-events-none disabled:border disabled:border-[var(--border-hairline)] disabled:bg-black/8 disabled:text-[var(--text-secondary)] disabled:shadow-none sm:min-h-0 ${variantStyle} ${className}`}
      {...rest}
    >
      {shimmer && variant === 'primary' && !rest.disabled && (
        <span
          aria-hidden="true"
          className="shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">
        {children}
      </span>
    </button>
  );
}

export const MagneticButton = ShimmerButton;
