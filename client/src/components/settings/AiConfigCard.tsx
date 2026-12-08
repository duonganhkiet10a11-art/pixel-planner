import { useEffect, useState, type FormEvent } from 'react';
import { Bot, Dumbbell, Eye, EyeOff, KeyRound, Laptop, Save } from 'lucide-react';
import type { AIVibe, UserSetting } from '../../types/models';
import { apiFetch } from '../../lib/api';
import { BentoCard, ShimmerButton, SpotlightBadge } from '../ui';

interface AiConfigCardProps {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}

export function AiConfigCard({ settings, onUpdate }: AiConfigCardProps) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{
    configured: boolean;
    maskedKey: string | null;
  }>({ configured: false, maskedKey: null });
  const [savingKey, setSavingKey] = useState(false);
  const [keyMsg, setKeyMsg] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch('/api/settings/api-key-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setKeyStatus(data);
      })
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
      const data = (await res.json()) as {
        configured: boolean;
        maskedKey: string | null;
      };
      setKeyStatus(data);
      setApiKey('');
      setKeyMsg(
        data.configured
          ? 'Đã lưu GEMINI_API_KEY an toàn vào .env!'
          : 'Đã xóa API key (dùng chế độ offline).'
      );
    } catch (err) {
      setKeyMsg(err instanceof Error ? err.message : 'Lỗi cập nhật key.');
    } finally {
      setSavingKey(false);
    }
  };

  const vibes: {
    id: AIVibe;
    label: string;
    desc: string;
    Icon: typeof Laptop;
  }[] = [
    {
      id: 'IT_CODER',
      label: 'Điềm tĩnh · Súc tích',
      desc: 'Rõ ràng, đi thẳng vào trọng tâm theo đúng chuyên môn ngành',
      Icon: Laptop,
    },
    {
      id: 'GYMER_BRO',
      label: 'Nhiệt huyết · Truyền lửa',
      desc: 'Năng lượng cao, thúc đẩy kỷ luật hoàn thành từng mốc việc',
      Icon: Dumbbell,
    },
  ];

  return (
    <BentoCard hoverable={false} className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Bot className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Cấu Hình Bạn Đồng Hành AI
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Kết nối Gemini 2.5 Flash &amp; lịch gửi thông báo sáng/tối
            </p>
          </div>
        </div>
        <SpotlightBadge
          tone={keyStatus.configured ? 'success' : 'warning'}
          dot
          className="shrink-0 whitespace-nowrap"
        >
          {keyStatus.configured ? 'Gemini Live' : 'Offline'}
        </SpotlightBadge>
      </div>

      {/* GEMINI_API_KEY Editor */}
      <form onSubmit={(e) => void handleSaveKey(e)} className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
            <KeyRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            GEMINI_API_KEY
          </span>
          {keyStatus.maskedKey && (
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              Hiện tại: {keyStatus.maskedKey}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Nhập API Key mới..."
              className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-3.5 pr-12 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none sm:min-h-0 sm:pr-10"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label="Hiện hoặc ẩn API Key"
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] sm:right-2 sm:h-7 sm:w-7"
            >
              {showKey ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <ShimmerButton
            type="submit"
            disabled={savingKey}
            className="px-4 py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu Key
          </ShimmerButton>
        </div>

        {keyMsg && (
          <p className="text-xs font-medium text-[var(--accent-primary)]">
            {keyMsg}
          </p>
        )}
      </form>

      {/* Default AI Vibe */}
      <div className="space-y-3">
        <div className="editorial-label">
          Vibe AI Mặc Định
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {vibes.map(({ id, label, desc, Icon }) => {
            const active = settings.aiVibe === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => void onUpdate({ aiVibe: id })}
                className={`rounded-2xl border p-4 text-left transition-all sm:p-5 ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'ceramic-surface hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Icon
                    className="h-4 w-4 text-[var(--accent-primary)]"
                    strokeWidth={1.6}
                  />
                  <span>{label}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Morning & Evening Brief Times */}
      <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            Giờ khởi động sáng
          </label>
          <input
            type="time"
            value={settings.morningBriefTime}
            onChange={(e) =>
              void onUpdate({ morningBriefTime: e.target.value })
            }
            className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] sm:min-h-0"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            Giờ tổng kết tối
          </label>
          <input
            type="time"
            value={settings.eveningReviewTime}
            onChange={(e) =>
              void onUpdate({ eveningReviewTime: e.target.value })
            }
            className="font-mono-num min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-primary)] sm:min-h-0"
          />
        </div>
      </div>
    </BentoCard>
  );
}
