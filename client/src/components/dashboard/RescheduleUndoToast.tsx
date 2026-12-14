import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Clock, RotateCcw, X } from 'lucide-react';

export interface RescheduleToastState {
  id: string;
  variant: 'undo' | 'error';
  message: string;
  onUndo?: () => void;
}

export function RescheduleUndoToast({
  toast,
  onDismiss,
}: {
  toast: RescheduleToastState | null;
  onDismiss: () => void;
}) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.16 }}
          role="status"
          data-testid="reschedule-undo-toast"
          className={`fixed bottom-5 left-1/2 z-[145] flex w-[calc(100vw-1.5rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs shadow-2xl ${
            toast.variant === 'error'
              ? 'border-rose-500/40 bg-[#1C1917] text-white'
              : 'border-[#C85A28]/55 bg-[#1C1917] text-white'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {toast.variant === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" strokeWidth={1.75} />
            ) : (
              <Clock className="h-4 w-4 shrink-0 text-[#F08A5D]" strokeWidth={1.75} />
            )}
            <span className="truncate font-medium">{toast.message}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {toast.variant === 'undo' && toast.onUndo && (
              <button
                type="button"
                data-attr="reschedule-undo-btn"
                onClick={() => {
                  toast.onUndo?.();
                  onDismiss();
                }}
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-xl bg-[#C85A28] px-2.5 text-[11px] font-bold text-white transition-colors hover:bg-[#B24E20]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
                <span>Hoàn tác</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Đóng thông báo"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/65 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
