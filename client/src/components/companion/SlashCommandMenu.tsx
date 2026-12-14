import { CalendarClock, FolderKanban, Globe, MoonStar, Sparkles, Timer } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioExtensionCopy, type SlashCommandDef } from '../../i18n/studioExtensionCopy';
import { FeatureLockTag } from '../billing/PlanTierBadge';

interface SlashCommandMenuProps {
  query: string;
  selectedIndex: number;
  canWebScan?: boolean;
  onSelect: (item: SlashCommandDef) => void;
  onHoverIndex: (index: number) => void;
  onRequestUpgradePro?: () => void;
}

const SLASH_ICONS: Record<SlashCommandDef['command'], typeof CalendarClock> = {
  '/lich': CalendarClock,
  '/cadem': MoonStar,
  '/taptrung': Timer,
  '/quetweb': Globe,
  '/donfile': FolderKanban,
  '/tomtat': Sparkles,
};

export function filterSlashCommands(query: string, commands: SlashCommandDef[]): SlashCommandDef[] {
  const clean = query.trim().toLowerCase();
  if (!clean || clean === '/') return commands;
  return commands.filter(
    (c) =>
      c.command.toLowerCase().includes(clean) ||
      c.title.toLowerCase().includes(clean) ||
      c.description.toLowerCase().includes(clean)
  );
}

/** Floating slash-command palette anchored above the AI composer input. */
export function SlashCommandMenu({
  query,
  selectedIndex,
  canWebScan = true,
  onSelect,
  onHoverIndex,
  onRequestUpgradePro,
}: SlashCommandMenuProps) {
  const { lang } = useTranslation();
  const sCopy = getStudioExtensionCopy(lang).slashMenu;
  const items = filterSlashCommands(query, sCopy.commands);
  if (items.length === 0) return null;

  const safeIndex = Math.max(0, Math.min(selectedIndex, items.length - 1));

  return (
    <div
      role="listbox"
      aria-label={sCopy.header}
      data-testid="slash-command-menu"
      className="animate-popover-origin absolute bottom-full left-0 right-0 z-40 mb-2 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 shadow-[0_18px_40px_-14px_rgba(28,25,23,0.22)]"
    >
      <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--text-muted)]">
        <span>{sCopy.header}</span>
        <span>{sCopy.hint}</span>
      </div>
      <div className="max-h-[232px] space-y-0.5 overflow-y-auto custom-scrollbar">
        {items.map((item, idx) => {
          const Icon = SLASH_ICONS[item.command];
          const active = idx === safeIndex;
          const lockedPro = item.command === '/quetweb' && !canWebScan;
          return (
            <button
              key={item.command}
              type="button"
              role="option"
              aria-selected={active}
              data-attr={`slash-cmd-${item.command.slice(1)}`}
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                if (lockedPro && onRequestUpgradePro) {
                  onRequestUpgradePro();
                  return;
                }
                onSelect(item);
              }}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                active
                  ? 'bg-[#D96B38] text-white'
                  : 'text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  active ? 'bg-white/20 text-white' : 'bg-[#D96B38]/12 text-[#D96B38]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <code className={`font-mono-num text-[11px] font-bold ${active ? 'text-white' : 'text-[#D96B38]'}`}>
                    {item.command}
                  </code>
                  <span className="truncate text-xs font-semibold">{item.title}</span>
                  {lockedPro && <FeatureLockTag requiredPlan="PRO" />}
                </span>
                <span className={`block truncate text-[11px] ${active ? 'text-white/85' : 'text-[var(--text-muted)]'}`}>
                  {item.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
