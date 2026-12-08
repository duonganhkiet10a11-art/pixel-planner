import { Check, Volume2, VolumeX } from 'lucide-react';
import { PASTEL_THEMES } from '../styles/themes';
import type { AIVibe, PastelTheme, UserSetting } from '../types/models';
import { soundManager } from '../utils/soundManager';
import { BottomSheetModal } from './ui';

interface SettingsModalProps {
  open: boolean;
  settings: UserSetting;
  onClose: () => void;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onUpdate,
}: SettingsModalProps) {
  const vibes: { id: AIVibe; title: string; desc: string }[] = [
    {
      id: 'IT_CODER',
      title: 'Điềm tĩnh · Súc tích',
      desc: 'Trợ lý chuyên môn rõ ràng, thực tế, tôn trọng ngữ cảnh ngành',
    },
    {
      id: 'GYMER_BRO',
      title: 'Nhiệt huyết · Truyền lửa',
      desc: 'Trợ lý năng lượng cao, khích lệ kỷ luật từng chặng',
    },
  ];

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Không Gian Cá Nhân Hóa"
      subtitle="Đồng bộ tức thì qua Socket.io trên mọi thiết bị"
    >
      <div className="space-y-6">
        {/* Pastel Themes */}
        <div>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Bảng màu Pastel cao cấp
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(PASTEL_THEMES) as PastelTheme[]).map((key) => {
              const theme = PASTEL_THEMES[key];
              const active = settings.theme === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => void onUpdate({ theme: key })}
                  className={`flex items-center justify-between rounded-2xl border p-3 text-left transition-all ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-1.5">
                      {theme.swatches.map((hex) => (
                        <span
                          key={hex}
                          style={{ backgroundColor: hex }}
                          className="h-5 w-5 rounded-full border border-black/10 shadow-xs"
                        />
                      ))}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {theme.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {theme.subtitle}
                      </div>
                    </div>
                  </div>
                  {active && (
                    <Check className="h-4 w-4 text-[var(--accent-primary)]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* AI Vibe */}
        <div>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Nhân cách bạn đồng hành AI
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {vibes.map((item) => {
              const active = settings.aiVibe === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void onUpdate({ aiVibe: item.id })}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Minimalist SFX Control (No BGM) */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {settings.sfxEnabled ? (
                <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
              )}
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Âm thanh phản hồi (SFX tối giản)
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Gõ phím nhẹ & hoàn thành task (không nhạc nền)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !settings.sfxEnabled;
                soundManager.configure({ enabled: next });
                if (next) soundManager.playKeyTap();
                void onUpdate({ sfxEnabled: next });
              }}
              className={`h-7 w-12 rounded-full p-1 transition-colors ${
                settings.sfxEnabled
                  ? 'bg-[var(--accent-primary)]'
                  : 'bg-[var(--border-strong)]'
              }`}
              aria-label="Bật tắt âm thanh SFX"
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.sfxEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {settings.sfxEnabled && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-[11px] text-[var(--text-muted)]">Âm lượng</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => {
                  const vol = Number(e.target.value);
                  soundManager.configure({ volume: vol });
                  void onUpdate({ sfxVolume: vol });
                }}
                className="flex-1 accent-[var(--accent-primary)]"
              />
              <span className="font-mono-num w-10 text-right text-xs text-[var(--text-secondary)]">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
}
