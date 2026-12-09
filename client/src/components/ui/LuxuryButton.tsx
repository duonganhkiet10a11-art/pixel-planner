import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type LuxuryButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type LuxuryButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface LuxuryButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
  variant?: LuxuryButtonVariant;
  size?: LuxuryButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  /** Subtle danger tone stays muted until hover; prominent tone shows tinted danger surface at rest */
  dangerProminent?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  'data-attr'?: string;
}

const VARIANT_CLASSES: Record<LuxuryButtonVariant, string> = {
  primary: 'tactile-btn-primary',
  secondary: 'tactile-btn-secondary',
  ghost: 'tactile-btn-ghost',
  danger: 'tactile-btn-danger',
};

const SIZE_CLASSES: Record<LuxuryButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-[13px] rounded-xl gap-2',
  lg: 'min-h-[46px] sm:min-h-[44px] px-5 py-2.5 text-sm rounded-2xl gap-2',
  icon: 'min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] p-0 rounded-xl',
};

/**
 * Tactile Craft 4-tier button system:
 * 1. primary: Accent surface with top inset highlight, layered shadow, active press.
 * 2. secondary: Elevated warm surface, crisp 1px border, subtle inset rim.
 * 3. ghost: Quiet toolbar control, reveals warm surface on hover/focus.
 * 4. danger: Low-noise semantic action, highlights red only on interaction unless prominent.
 */
export const LuxuryButton = forwardRef<HTMLButtonElement, LuxuryButtonProps>(
  function LuxuryButton(
    {
      children,
      className = '',
      variant = 'secondary',
      size = 'md',
      loading = false,
      fullWidth = false,
      dangerProminent = false,
      leftIcon,
      rightIcon,
      disabled,
      type = 'button',
      ...rest
    },
    ref
  ) {
    const isDisabled = Boolean(disabled || loading);
    const hasHiddenUtility = /\bhidden\b/.test(className);
    const displayClass = hasHiddenUtility ? '' : 'inline-flex';
    const prominentDangerClass =
      variant === 'danger' && dangerProminent
        ? '!border-[var(--danger-border)] !bg-[var(--danger-bg)] !text-[var(--danger-fg)] hover:!bg-[var(--danger-fg)] hover:!text-white'
        : '';

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`tactile-btn ${displayClass} shrink-0 items-center justify-center whitespace-nowrap font-semibold leading-none select-none [font-variant-numeric:tabular-nums] active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 ${
          VARIANT_CLASSES[variant]
        } ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${prominentDangerClass} ${className}`}
        {...rest}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>
        )}
        {children !== undefined && children !== null && (
          <span className="inline-flex items-center gap-1.5">{children}</span>
        )}
        {!loading && rightIcon && (
          <span className="inline-flex shrink-0 items-center">{rightIcon}</span>
        )}
      </button>
    );
  }
);
