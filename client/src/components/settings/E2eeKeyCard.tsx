import { useEffect, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { hasCustomE2eeKey, PBKDF2_ITERATIONS, setCustomE2eePassphrase } from '../../lib/e2eeSyncCrypto';
import { BentoCard, LuxuryButton } from '../ui';
import { E2EE_MIN_LENGTH, HintLine, e2eeHint } from '../../lib/validation';

export function E2eeKeyCard({ userId, onKeyUpdated }: { userId: string; onKeyUpdated?: () => void }) {
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [hasCustom, setHasCustom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void hasCustomE2eeKey(userId).then(setHasCustom);
  }, [userId]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const clean = passphrase.trim();
    if (clean.length < E2EE_MIN_LENGTH) {
      setNotice('Vui lòng nhập Khóa Mã Hóa tối thiểu 6 ký tự.');
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await setCustomE2eePassphrase(clean, userId);
      setHasCustom(true);
      setPassphrase('');
      setNotice('Đã kích hoạt Khóa Mã Hóa Cá Nhân (PBKDF2 310.000 vòng · AES-256-GCM).');
      onKeyUpdated?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BentoCard hoverable={false} className="space-y-4 !border-[var(--border-hairline)] !bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.7} />
          <div>
            <h2 className="font-display text-base font-bold text-[var(--text-primary)] sm:text-lg">
              Khóa Mã Hóa Cá Nhân (Zero-Knowledge E2EE)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              AES-256-GCM · PBKDF2-SHA256 ({PBKDF2_ITERATIONS.toLocaleString('vi-VN')} vòng) — Dữ liệu được mã hóa trước khi rời thiết bị
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-primary)]">
          <Check className="h-3.5 w-3.5" />
          {hasCustom ? 'Khóa PIN cá nhân đang bật' : 'Device Master Key tự động'}
        </span>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full min-w-0 sm:flex-1">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type={showPass ? 'text' : 'password'}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder={hasCustom ? 'Nhập mật khẩu/PIN mới để đổi khóa E2EE...' : 'Đặt mật khẩu/PIN khôi phục E2EE (tối thiểu 6 ký tự)...'}
            data-attr="e2ee-passphrase-input"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-9 pr-12 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? 'Ẩn khóa mã hóa' : 'Hiện khóa mã hóa'}
            className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <LuxuryButton
          type="submit"
          variant="primary"
          size="md"
          loading={saving}
          disabled={passphrase.trim().length < E2EE_MIN_LENGTH}
          data-attr="e2ee-save-key-btn"
          className="min-h-[42px] w-full sm:w-auto"
        >
          {hasCustom ? 'Đổi Khóa Mã Hóa' : 'Đặt Khóa Mã Hóa'}
        </LuxuryButton>
      </form>
      <HintLine text={e2eeHint(passphrase)} />

      {notice && (
        <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary)]">
          {notice}
        </div>
      )}
    </BentoCard>
  );
}
