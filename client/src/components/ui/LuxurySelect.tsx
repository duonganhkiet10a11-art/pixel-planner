import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

export interface LuxurySelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
}

export interface LuxurySelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly LuxurySelectOption<T>[];
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function LuxurySelect<T extends string = string>({
  value,
  onChange,
  options,
  label,
  placeholder = 'Chọn một mục...',
  disabled = false,
  size = 'md',
  className = '',
  ariaLabel,
}: LuxurySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 240, placeAbove: false });
  const [activeIdx, setActiveIdx] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const updatePopoverPosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const minMenuW = Math.max(rect.width, 232);
    const estHeight = Math.min(options.length * 56 + 16, 300);
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < estHeight && rect.top > estHeight;
    const clampedLeft = Math.max(12, Math.min(rect.left, window.innerWidth - minMenuW - 12));
    setCoords({
      top: placeAbove ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      width: minMenuW,
      placeAbove,
    });
  };

  useEffect(() => {
    if (!open) return;
    const currentIdx = options.findIndex((o) => o.value === value);
    setActiveIdx(currentIdx >= 0 ? currentIdx : 0);
    if (isDesktop) updatePopoverPosition();

    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((idx) => (idx + 1) % Math.max(1, options.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((idx) => (idx - 1 + Math.max(1, options.length)) % Math.max(1, options.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const opt = options[activeIdx];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const onReposition = () => {
      if (isDesktop) updatePopoverPosition();
    };

    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [activeIdx, isDesktop, onChange, open, options, value]);

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      if (!open) {
        e.preventDefault();
        setOpen(true);
      }
    }
  };

  const selectOption = (nextVal: T) => {
    onChange(nextVal);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderOptions = (isSheet: boolean) => (
    <div role="listbox" id={listId} className="space-y-1">
      {options.map((opt, idx) => {
        const isSelected = opt.value === value;
        const isFocused = idx === activeIdx;
        return (
          <button
            key={opt.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            onMouseEnter={() => setActiveIdx(idx)}
            onClick={() => selectOption(opt.value)}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 text-left transition-colors ${
              isSheet ? 'min-h-[48px] py-2.5' : 'min-h-[40px] py-2'
            } ${
              isSelected
                ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : isFocused
                  ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]/80'
            }`}
          >
            {opt.icon && (
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {opt.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold">{opt.label}</span>
              {opt.description && (
                <span className="block truncate text-[11px] text-[var(--text-muted)]">
                  {opt.description}
                </span>
              )}
            </span>
            {isSelected && <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={2} />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel ?? label ?? selected?.label ?? placeholder}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
        className={`flex w-full items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-left text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
          size === 'sm'
            ? 'min-h-[44px] rounded-xl px-2.5 py-1.5 text-xs sm:min-h-[36px]'
            : 'min-h-[44px] rounded-2xl px-3 py-2 text-xs sm:text-sm'
        } ${className}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.icon && (
            <span className="shrink-0 text-[var(--accent-primary)]">{selected.icon}</span>
          )}
          <span className="truncate font-medium">
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
            open ? 'rotate-180 text-[var(--accent-primary)]' : ''
          }`}
          strokeWidth={1.8}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open &&
              (isDesktop ? (
                <motion.div
                  ref={menuRef}
                  initial={{ opacity: 0, y: coords.placeAbove ? 6 : -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: coords.placeAbove ? 4 : -4, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  style={{
                    position: 'fixed',
                    left: coords.left,
                    top: coords.top,
                    width: coords.width,
                    transform: coords.placeAbove ? 'translateY(-100%)' : undefined,
                  }}
                  data-lenis-prevent
                  className="z-[160] max-h-[300px] overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-glass-strong)] p-1.5 shadow-2xl backdrop-blur-md"
                >
                  {renderOptions(false)}
                </motion.div>
              ) : (
                <div className="fixed inset-0 z-[160] flex items-end justify-center">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 bg-black/30 backdrop-blur-xs"
                  />
                  <motion.div
                    ref={menuRef}
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ duration: 0.24, ease: EASE }}
                    data-lenis-prevent
                    className="luxury-glass relative z-10 max-h-[75dvh] w-full overflow-y-auto rounded-t-3xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl"
                  >
                    <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--border-strong)]" />
                    {(label || ariaLabel) && (
                      <div className="mb-2.5 px-1 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        {label || ariaLabel}
                      </div>
                    )}
                    {renderOptions(true)}
                  </motion.div>
                </div>
              ))}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
