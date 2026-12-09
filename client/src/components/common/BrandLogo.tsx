type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-7 w-7 rounded-xl',
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-10 w-10 rounded-xl',
};

/** Brand mark image sourced from /icons/logo.png with soft rounded corners. */
export function BrandLogo({ size = 'sm', className = '' }: { size?: BrandLogoSize; className?: string }) {
  return (
    <img
      src="/icons/logo.png?v=3"
      alt="Pixel Planner"
      className={`${SIZE_CLASSES[size]} shrink-0 object-cover shadow-xs ring-1 ring-black/5 ${className}`.trim()}
    />
  );
}
