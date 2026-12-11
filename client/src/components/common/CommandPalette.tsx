import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  hint?: string;
  keywords?: string;
  icon: ReactNode;
  run: () => void;
}

/** Strip Vietnamese diacritics so "ke hoach" matches "Kế hoạch". */
function fold(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
}

export function CommandPalette({
  open,
  commands,
  onClose,
}: {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return commands;
    return commands.filter((c) => fold(`${c.label} ${c.keywords ?? ''} ${c.hint ?? ''}`).includes(q));
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => setActive(0), [query]);

  if (!open || typeof document === 'undefined') return null;

  const runCommand = (cmd: PaletteCommand | undefined) => {
    if (!cmd) return;
    onClose();
    window.setTimeout(cmd.run, 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runCommand(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bảng lệnh nhanh"
      data-testid="command-palette"
      onClick={onClose}
      className="fixed inset-0 z-[200] flex items-start justify-center bg-black/40 px-3 pt-[12vh] backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] px-4">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Gõ lệnh: tạo việc, Deep Work, giao diện tối..."
            aria-label="Tìm lệnh"
            data-testid="command-palette-input"
            className="min-h-[52px] min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="hidden rounded border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono-num text-[10px] text-[var(--text-muted)] sm:block">Esc</kbd>
        </div>

        <ul role="listbox" className="max-h-[50dvh] overflow-y-auto overscroll-contain p-1.5">
          {results.length === 0 && (
            <li className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">Không tìm thấy lệnh phù hợp.</li>
          )}
          {results.map((cmd, idx) => (
            <li key={cmd.id} role="option" aria-selected={idx === active}>
              <button
                type="button"
                data-testid={`palette-cmd-${cmd.id}`}
                onMouseEnter={() => setActive(idx)}
                onClick={() => runCommand(cmd)}
                className={`flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors ${
                  idx === active ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[var(--accent-primary)]">
                  {cmd.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{cmd.label}</span>
                  {cmd.hint && <span className="block truncate text-[11px] text-[var(--text-muted)]">{cmd.hint}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
