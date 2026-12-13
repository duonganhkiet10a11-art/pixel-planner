import { useState } from 'react';
import brandLogoSrc from '../../assets/brand-logo.png';

type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-7 w-7 rounded-xl',
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-10 w-10 rounded-xl',
};

/** Original Pixel Planner brand mark (warm cream rounded card, 2 terracotta + 1 obsidian blocks + ✦ sparkle). */
export function BrandLogo({ size = 'sm', className = '' }: { size?: BrandLogoSize; className?: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        role="img"
        aria-label="Pixel Planner"
        className={`inline-flex ${SIZE_CLASSES[size]} shrink-0 items-center justify-center overflow-hidden bg-[#FAF8F5] shadow-xs ring-1 ring-black/10 dark:ring-white/15 ${className}`.trim()}
      >
        <svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#FAF8F5" />
          <path d="M16 26C16 19.373 21.373 14 28 14H29C30.657 14 32 15.343 32 17V29C32 30.657 30.657 32 29 32H19C17.343 32 16 30.657 16 29V26Z" fill="#D26234" />
          <path d="M42.5 14.5C43.2 19.8 45.2 21.8 50.5 22.5C45.2 23.2 43.2 25.2 42.5 30.5C41.8 25.2 39.8 23.2 34.5 22.5C39.8 21.8 41.8 19.8 42.5 14.5Z" fill="#1C1714" />
          <path d="M16 37C16 35.343 17.343 34 19 34H29C30.657 34 32 35.343 32 37V49C32 50.657 30.657 52 29 52H26C20.477 52 16 47.523 16 42V37Z" fill="#1C1714" />
          <path d="M34 37C34 35.343 35.343 34 37 34H47C48.657 34 50 35.343 50 37V42C50 47.523 45.523 52 40 52H37C35.343 52 34 50.657 34 49V37Z" fill="#D26234" />
        </svg>
      </span>
    );
  }

  return (
    <img
      src={brandLogoSrc}
      alt="Pixel Planner"
      onError={() => setImgFailed(true)}
      className={`${SIZE_CLASSES[size]} shrink-0 bg-[#FAF8F5] object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15 ${className}`.trim()}
    />
  );
}
