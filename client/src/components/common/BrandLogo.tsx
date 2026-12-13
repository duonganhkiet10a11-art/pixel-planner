import { useId } from 'react';

type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-7 w-7 rounded-xl',
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-10 w-10 rounded-xl',
};

/** Inline SVG Pixel Planner brand mark — crisp on Web, Dark Mode, and Electron without image load fragility. */
export function BrandLogo({ size = 'sm', className = '' }: { size?: BrandLogoSize; className?: string }) {
  const gradId = useId();
  return (
    <span
      role="img"
      aria-label="Pixel Planner"
      className={`inline-flex ${SIZE_CLASSES[size]} shrink-0 items-center justify-center overflow-hidden shadow-xs ring-1 ring-black/10 dark:ring-white/15 ${className}`.trim()}
    >
      <svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E67A45" />
            <stop offset="100%" stopColor="#C25425" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />
        <rect x="2" y="2" width="60" height="60" rx="14" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
        {/* Stylized 2x2 pixel calendar grid + spark node */}
        <rect x="15" y="16" width="14" height="14" rx="4" fill="#FAF8F5" />
        <rect x="35" y="16" width="14" height="14" rx="4" fill="#FFD9B8" />
        <rect x="15" y="34" width="14" height="14" rx="4" fill="#FAF8F5" fillOpacity="0.88" />
        <rect x="35" y="34" width="14" height="14" rx="4" fill="#FAF8F5" fillOpacity="0.48" />
        <circle cx="42" cy="23" r="3.2" fill="#B6491D" />
      </svg>
    </span>
  );
}
