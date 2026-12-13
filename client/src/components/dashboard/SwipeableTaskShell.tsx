import { type ReactNode } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { Check, Play, Trash2 } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';

interface SwipeableTaskShellProps {
  isCompleted: boolean;
  onSwipeFocus: () => void;
  onSwipeDelete: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * 60fps Mobile horizontal swipe wrapper (Swipe Right -> Focus/Complete, Swipe Left -> Delete)
 * with dragDirectionLock so vertical page scroll never conflicts.
 */
export function SwipeableTaskShell({
  isCompleted,
  onSwipeFocus,
  onSwipeDelete,
  children,
  className = '',
}: SwipeableTaskShellProps) {
  const { t } = useTranslation();
  const x = useMotionValue(0);
  const rightBgOpacity = useTransform(x, [10, 72], [0, 1]);
  const leftBgOpacity = useTransform(x, [-72, -10], [1, 0]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Revealed Left Background (Swipe Right -> Focus / Complete) */}
      <motion.div
        style={{ opacity: rightBgOpacity }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex w-full items-center justify-start bg-amber-500/90 px-4 text-xs font-bold text-zinc-950"
      >
        <span className="inline-flex items-center gap-1.5">
          {isCompleted ? <Check className="h-4 w-4" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          <span>{isCompleted ? t.workspace.schedule.swipeComplete : t.workspace.schedule.swipeFocus}</span>
        </span>
      </motion.div>

      {/* Revealed Right Background (Swipe Left -> Delete) */}
      <motion.div
        style={{ opacity: leftBgOpacity }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 flex w-full items-center justify-end bg-rose-600/95 px-4 text-xs font-bold text-white"
      >
        <span className="inline-flex items-center gap-1.5">
          <Trash2 className="h-4 w-4" />
          <span>{t.workspace.schedule.swipeDelete}</span>
        </span>
      </motion.div>

      <motion.div
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -120, right: 120 }}
        dragElastic={0.22}
        dragSnapToOrigin
        onDragEnd={(_e, info) => {
          if (info.offset.x >= 72 || info.velocity.x >= 420) {
            onSwipeFocus();
          } else if (info.offset.x <= -84 || info.velocity.x <= -420) {
            onSwipeDelete();
          }
        }}
        className="relative z-10 touch-pan-y"
      >
        {children}
      </motion.div>
    </div>
  );
}
