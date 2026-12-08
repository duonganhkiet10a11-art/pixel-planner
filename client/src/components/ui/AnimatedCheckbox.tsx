import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export interface AnimatedCheckboxProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label?: string;
}

export function AnimatedCheckbox({
  checked,
  onChange,
  disabled = false,
  label = 'Toggle task',
}: AnimatedCheckboxProps) {
  const boxRef = useRef<HTMLButtonElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    const path = pathRef.current;
    const box = boxRef.current;
    if (!path || !box) return;

    const length = path.getTotalLength();
    path.style.strokeDasharray = `${length}`;

    if (firstRender.current) {
      firstRender.current = false;
      path.style.strokeDashoffset = checked ? '0' : `${length}`;
      return;
    }

    if (checked) {
      gsap.fromTo(
        box,
        { scale: 0.85 },
        { scale: 1, duration: 0.42, ease: 'back.out(2.2)' }
      );
      gsap.fromTo(
        path,
        { strokeDashoffset: length },
        { strokeDashoffset: 0, duration: 0.34, delay: 0.04, ease: 'power2.out' }
      );
    } else {
      gsap.to(path, {
        strokeDashoffset: length,
        duration: 0.2,
        ease: 'power2.in',
      });
    }
  }, [checked]);

  return (
    <button
      ref={boxRef}
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] sm:h-6 sm:w-6"
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-xl border transition-colors duration-200 ${
          checked
            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-[0_4px_12px_-3px_var(--accent-primary)]'
            : 'border-[var(--border-strong)] bg-[var(--surface-elevated)] group-hover:border-[var(--accent-primary)]'
        }`}
      >
        <svg
          viewBox="0 0 16 16"
          className="h-3.5 w-3.5"
          fill="none"
          aria-hidden="true"
        >
          <path
            ref={pathRef}
            d="M3.2 8.4 L6.5 11.6 L12.8 4.6"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </button>
  );
}
