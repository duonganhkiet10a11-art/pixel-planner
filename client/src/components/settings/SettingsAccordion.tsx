import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export function SettingsAccordion({
  title,
  subtitle,
  defaultOpen = false,
  dataAttr,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  dataAttr?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55">
      <button
        type="button"
        aria-expanded={open}
        data-attr={dataAttr}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-canvas)]"
      >
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">{title}</div>
          {subtitle && <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{subtitle}</div>}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
            open ? 'rotate-180 text-[var(--accent-primary)]' : ''
          }`}
        />
      </button>
      {open && (
        <div className="space-y-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 p-4">
          {children}
        </div>
      )}
    </div>
  );
}

export function SettingsRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">{label}</div>
        {description && <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">{description}</p>}
      </div>
      <div className="w-full shrink-0 sm:w-auto sm:min-w-[210px] sm:max-w-[300px]">{children}</div>
    </div>
  );
}
