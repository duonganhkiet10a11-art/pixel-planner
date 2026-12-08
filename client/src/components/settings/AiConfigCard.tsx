import { useEffect, useState, type FormEvent } from 'react';
import { Bot, Eye, EyeOff, KeyRound, MessageSquareHeart, Save } from 'lucide-react';
import type { AIProvider, UserSetting } from '../../types/models';
import { apiFetch } from '../../lib/api';
import {
  COMPANION_PERSONA_PRESETS,
  USER_ADDRESSING_PRESETS,
} from '../../utils/companionPresets';
import { BentoCard, ShimmerButton, SpotlightBadge } from '../ui';

interface AiConfigCardProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

export function AiConfigCard({ settings, onUpdate }: AiConfigCardProps) {
  const [nameDraft, setNameDraft] = useState(settings.companionName || 'Claude');
  const [personaDraft, setPersonaDraft] = useState(settings.companionPersona || 'Điềm tĩnh chuẩn Claude');
  const [localUrl, setLocalUrl] = useState(settings.localAiUrl || 'http://localhost:3002/v1');
  const [localModel, setLocalModel] = useState(settings.localAiModel || 'auto');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{ configured: boolean; maskedKey: string | null }>({ configured: false, maskedKey: null });
  const [savingKey, setSavingKey] = useState(false);
  const [keyMsg, setKeyMsg] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(settings.companionName || 'Claude');
    setPersonaDraft(settings.companionPersona || 'Điềm tĩnh chuẩn Claude');
    setLocalUrl(settings.localAiUrl || 'http://localhost:3002/v1');
    setLocalModel(settings.localAiModel || 'auto');
  }, [settings.companionName, settings.companionPersona, settings.localAiUrl, settings.localAiModel]);

  useEffect(() => {
    void apiFetch('/api/settings/api-key-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setKeyStatus(data); })
      .catch(() => {});
  }, []);

  const handleSaveKey = async (e: FormEvent) => {
    e.preventDefault();
    if (savingKey) return;
    setSavingKey(true);
    setKeyMsg(null);
    try {
      const res = await apiFetch('/api/settings/api-key', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      });
      if (!res.ok) throw new Error('Không thể lưu API key.');
      const data = (await res.json()) as { configured: boolean; maskedKey: string | null };
      setKeyStatus(data);
      setApiKey('');
      setKeyMsg(data.configured ? 'Đã lưu GEMINI_API_KEY an toàn vào .env!' : 'Đã xóa API key.');
    } catch (err) {
      setKeyMsg(err instanceof Error ? err.message : 'Lỗi cập nhật key.');
    } finally {
      setSavingKey(false);
    }
  };

  return (
    <BentoCard hoverable={false} className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Bot className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Custom AI Companion Studio
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tự thiết kế tên gọi, nhân cách, cách xưng hô &amp; nguồn AI Router
            </p>
          </div>
        </div>
        <SpotlightBadge tone={keyStatus.configured ? 'success' : 'accent'} dot className="shrink-0 whitespace-nowrap">
          {settings.aiProvider === 'freellmapi' ? 'FreeLLMAPI' : settings.aiProvider === 'ollama' ? 'Ollama' : keyStatus.configured ? 'Gemini Live' : 'Offline'}
        </SpotlightBadge>
      </div>

      {/* Custom Companion Name, Persona & Addressing */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Tên Người bạn AI</label>
            <input
              type="text"
              maxLength={40}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
              <MessageSquareHeart className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Cách xưng hô
            </label>
            <select
              value={settings.userAddressing}
              onChange={(e) => void onUpdate({ userAddressing: e.target.value })}
              className="min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {USER_ADDRESSING_PRESETS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">Tính cách &amp; phong cách giao tiếp</label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {COMPANION_PERSONA_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setPersonaDraft(p.id); void onUpdate({ companionPersona: p.id }); }}
                className={`min-h-[36px] rounded-full border px-3 text-[11px] font-medium transition-colors ${
                  personaDraft === p.id ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'ceramic-surface text-[var(--text-secondary)]'
                }`}
              >
                {p.id}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={120}
              value={personaDraft}
              onChange={(e) => setPersonaDraft(e.target.value)}
              className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
            />
            <ShimmerButton
              type="button"
              onClick={() => void onUpdate({ companionName: nameDraft.trim() || 'Claude', companionPersona: personaDraft.trim() || 'Điềm tĩnh chuẩn Claude' })}
              className="min-h-[44px] px-4 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              Lưu AI
            </ShimmerButton>
          </div>
        </div>
      </div>

      {/* AI Provider & Endpoint */}
      <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">AI Provider</label>
          <select
            value={settings.aiProvider}
            onChange={(e) => void onUpdate({ aiProvider: e.target.value as AIProvider })}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="freellmapi">FreeLLMAPI Router</option>
            <option value="gemini">Gemini Cloud</option>
            <option value="ollama">Local Ollama</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">Local AI Base URL</label>
          <input
            type="url"
            value={localUrl}
            onChange={(e) => setLocalUrl(e.target.value)}
            onBlur={() => void onUpdate({ localAiUrl: localUrl.trim() || 'http://localhost:3002/v1' })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">Local Model</label>
          <input
            type="text"
            value={localModel}
            onChange={(e) => setLocalModel(e.target.value)}
            onBlur={() => void onUpdate({ localAiModel: localModel.trim() || 'auto' })}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
        </div>
      </div>

      {/* GEMINI_API_KEY Editor */}
      <form onSubmit={(e) => void handleSaveKey(e)} className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
            <KeyRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            GEMINI_API_KEY
          </span>
          {keyStatus.maskedKey && <span className="font-mono-num text-[11px] text-[var(--text-muted)]">Hiện tại: {keyStatus.maskedKey}</span>}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Nhập API Key mới..."
              className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2 pl-3.5 pr-12 text-xs text-[var(--text-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label="Hiện hoặc ẩn API Key"
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)]"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <ShimmerButton type="submit" disabled={savingKey} className="min-h-[44px] px-4 py-2 text-xs">
            <Save className="h-3.5 w-3.5" />
            Lưu Key
          </ShimmerButton>
        </div>
        {keyMsg && <p className="text-xs font-medium text-[var(--accent-primary)]">{keyMsg}</p>}
      </form>

      {/* Morning & Evening Brief Times */}
      <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Giờ khởi động sáng</label>
          <input type="time" value={settings.morningBriefTime} onChange={(e) => void onUpdate({ morningBriefTime: e.target.value })} className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Giờ tổng kết tối</label>
          <input type="time" value={settings.eveningReviewTime} onChange={(e) => void onUpdate({ eveningReviewTime: e.target.value })} className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]" />
        </div>
      </div>
    </BentoCard>
  );
}
