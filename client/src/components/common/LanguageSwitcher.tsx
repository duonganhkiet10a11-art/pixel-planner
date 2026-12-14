import { Globe } from 'lucide-react';
import { useTranslation, type AppLanguage } from '../../i18n/I18nContext';

const OPTIONS: Array<{ code: AppLanguage; label: string; aria: string }> = [
  { code: 'vi', label: 'VI', aria: 'Tiếng Việt' },
  { code: 'en', label: 'EN', aria: 'English' },
  { code: 'ja', label: 'JA', aria: '日本語' },
];

interface LanguageSwitcherProps {
  compact?: boolean;
  lightSurface?: boolean;
  onAfterChange?: (lang: AppLanguage) => void;
  className?: string;
}

/** Compact 3-language switcher pill (VI | EN | JA) usable in light landing or themed workspace headers. */
export function LanguageSwitcher({
  compact = false,
  lightSurface = false,
  onAfterChange,
  className = '',
}: LanguageSwitcherProps) {
  const { lang, setLang } = useTranslation();

  const containerCls = lightSurface
    ? 'border-[#E8E2D9] bg-[#FAF8F5] text-[#6E655F]'
    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]';

  const activeCls = lightSurface
    ? 'bg-[#D96B38] text-white shadow-2xs'
    : 'bg-[#D96B38] text-white shadow-2xs';

  const idleCls = lightSurface
    ? 'text-[#6E655F] hover:text-[#1F1B18]'
    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]';

  return (
    <div
      role="group"
      aria-label="Language switcher"
      data-testid="language-switcher"
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border p-0.5 ${containerCls} ${className}`}
    >
      <Globe className="ml-1.5 mr-0.5 h-3 w-3 shrink-0 opacity-70" strokeWidth={1.75} aria-hidden="true" />
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-label={opt.aria}
            aria-pressed={active}
            data-attr={`lang-switch-${opt.code}`}
            onClick={() => {
              setLang(opt.code);
              onAfterChange?.(opt.code);
            }}
            className={`inline-flex cursor-pointer items-center justify-center rounded-full font-semibold transition-colors ${
              compact ? 'min-h-[26px] px-2 text-[10px]' : 'min-h-[30px] px-2.5 text-[11px]'
            } ${active ? activeCls : idleCls}`}
          >
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
