import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LuxuryButton, type LuxuryButtonVariant } from './LuxuryButton';

export interface ShimmerButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: LuxuryButtonVariant;
  magnetic?: boolean;
  shimmer?: boolean;
  loading?: boolean;
}

/**
 * Compatibility wrapper bridging legacy ShimmerButton usages to the 4-tier
 * Tactile Craft LuxuryButton system without unnecessary decorative shimmer loops.
 */
export function ShimmerButton({
  children,
  className = '',
  variant = 'primary',
  magnetic: _magnetic,
  shimmer: _shimmer,
  loading = false,
  ...rest
}: ShimmerButtonProps) {
  return (
    <LuxuryButton
      variant={variant}
      size="md"
      loading={loading}
      className={className}
      {...rest}
    >
      {children}
    </LuxuryButton>
  );
}

export const MagneticButton = ShimmerButton;
