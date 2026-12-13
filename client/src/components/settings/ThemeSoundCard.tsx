import { Check, CheckCircle2, Palette, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { getStudioCopy } from '../../i18n/studioCopy';
import { applyThemeToDocument, PASTEL_THEMES } from '../../styles/themes';
import type { PastelTheme, UserSetting } from '../../types/models';
import { soundManager } from '../../utils/soundManager';
import { BentoCard } from '../ui';

interface ThemeSoundCardProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

const PANTONE_SWATCHES: Record<
  PastelTheme,
  { code: string; name: string; note: string }
> = {
  PASTEL_CREAM: { code: '01 · CERAMIC', name: 'Kem Sứ', note: 'Porcelain Peach' },
  PASTEL_MATCHA: { code: '02 · BOTANICAL', name: 'Matcha', note: 'Sage Oat' },
  PASTEL_SAKURA: { code: '03 · SILK', name: 'Hoa Anh Đào', note: 'Rose Quartz' },
  PASTEL_SKY: { code: '04 · GLACIER', name: 'Xanh Trời', note: 'Mist Mint' },
  PASTEL_LAVENDER: { code: '05 · SANDSTONE', name: 'Đá Cát', note: 'Warm Amber' },
  OBSIDIAN_DARK: { code: '06 · OBSIDIAN', name: 'Obsidian', note: 'Night Ember' },
};

export function ThemeSoundCard({ settings, onUpdate }: ThemeSoundCardProps) {
  const { lang, t } = useTranslation();
  const sCopy = getStudioCopy(lang).settings;
  return (
    <BentoCard hoverable={false} className="space-y-6">
      <div className="flex items-center gap-3">
        <Palette className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
        <div>
          <div className="editorial-label">Atelier Palette &amp; Acoustics</div>
          <h2 className="font-display mt-0.5 text-base font-bold text-[var(--text-primary)] sm:text-lg">
            {sCopy.paletteHeader}
          </h2>
        </div>
      </div>

      {/* Pantone Designer Color Swatch Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        {(Object.keys(PASTEL_THEMES) as PastelTheme[]).map((key) => {
          const def = PASTEL_THEMES[key];
          const meta = PANTONE_SWATCHES[key];
          const active = settings.theme === key;
          return (
            <button
              key={key}
              type="button"
              data-attr={`theme-swatch-${key}`}
              onClick={() => {
                applyThemeToDocument(key, true);
                void onUpdate({ theme: key });
              }}
              className={`group overflow-hidden rounded-2xl border bg-[var(--bg-surface)] text-left transition-all duration-200 ${
                active
                  ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/35 shadow-sm'
                  : 'border-[var(--border-hairline)] hover:-translate-y-0.5 hover:border-[var(--border-strong)]'
              }`}
            >
              {/* Upper Pantone Pigment Chip */}
              <div
                className="relative h-14 w-full"
                style={{
                  background: `linear-gradient(135deg, ${def.swatches[1]} 0%, ${def.swatches[2]} 100%)`,
                }}
              >
                <span
                  style={{ backgroundColor: def.swatches[0] }}
                  className="absolute bottom-2 left-2.5 h-3 w-7 rounded-full border border-white/60 shadow-2xs"
                />
                {active && (
                  <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[var(--accent-primary)] shadow-xs">
                    <Check className="h-3 w-3" strokeWidth={2} />
                  </span>
                )}
              </div>

              {/* Lower White Studio Label */}
              <div className="bg-[var(--bg-surface)] px-3 py-2.5">
                <div className="font-mono-num text-[9px] font-semibold tracking-[0.12em] text-[var(--text-muted)]">
                  {meta.code}
                </div>
                <div className="mt-0.5 text-xs font-bold text-[var(--text-primary)]">
                  {key === 'OBSIDIAN_DARK' ? t.common.themes.dark : key === 'PASTEL_CREAM' ? t.common.themes.light : meta.name}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                  {def.swatches[2]}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Minimalist SFX Control */}
      <div className="space-y-5 border-t border-[var(--border-hairline)] pt-4 sm:ceramic-surface sm:rounded-2xl sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {settings.sfxEnabled ? (
              <Volume2
                className="h-4 w-4 text-[var(--accent-primary)]"
                strokeWidth={1.6}
              />
            ) : (
              <VolumeX
                className="h-4 w-4 text-[var(--text-muted)]"
                strokeWidth={1.6}
              />
            )}
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {sCopy.sfxTitle}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {sCopy.sfxDesc}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !settings.sfxEnabled;
              soundManager.configure({ enabled: next });
              if (next) soundManager.playTaskDone({ force: true });
              void onUpdate({ sfxEnabled: next });
            }}
            className={`h-11 w-16 shrink-0 rounded-full p-2 transition-colors sm:h-9 sm:w-14 sm:p-1.5 ${
              settings.sfxEnabled
                ? 'bg-[var(--accent-primary)]'
                : 'bg-[var(--border-strong)]'
            }`}
            aria-label={sCopy.sfxTitle}
          >
            <span
              className={`block h-7 w-7 rounded-full bg-white shadow transition-transform sm:h-6 sm:w-6 ${
                settings.sfxEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[var(--text-muted)]">{sCopy.sfxVolume}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            disabled={!settings.sfxEnabled}
            value={settings.sfxVolume}
            onChange={(e) => {
              const vol = Number(e.target.value);
              soundManager.configure({ volume: vol });
              void onUpdate({ sfxVolume: vol });
            }}
            className="min-h-[44px] flex-1 accent-[var(--accent-primary)] disabled:opacity-40 sm:min-h-0"
          />
          <span className="font-mono-num w-10 text-right text-xs font-semibold text-[var(--text-secondary)]">
            {Math.round(settings.sfxVolume * 100)}%
          </span>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => soundManager.playTaskDone({ force: true })}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] sm:min-h-0"
          >
            <CheckCircle2
              className="h-3.5 w-3.5 text-[var(--accent-primary)]"
              strokeWidth={1.6}
            />
            {sCopy.sfxTest}
          </button>
        </div>
      </div>
    </BentoCard>
  );
}
