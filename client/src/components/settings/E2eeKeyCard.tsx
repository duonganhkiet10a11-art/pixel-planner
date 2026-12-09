import { useEffect, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { hasCustomE2eeKey, PBKDF2_ITERATIONS, setCustomE2eePassphrase } from '../../lib/e2eeSyncCrypto';
import { BentoCard, LuxuryButton } from '../ui';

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
    if (clean.length < 6) {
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
    <BentoCard hoverable={false} className="space-y-4 !border-[#E8E2D9] !bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-[#D96B43]" strokeWidth={1.7} />
          <div>
            <h2 className="font-display text-base font-bold text-[#1F1B18]">
              Khóa Mã Hóa Cá Nhân (Zero-Knowledge E2EE)
            </h2>
            <p className="text-xs text-[#6E655F]">
              AES-256-GCM · PBKDF2-SHA256 ({PBKDF2_ITERATIONS.toLocaleString('vi-VN')} vòng) — Dữ liệu được mã hóa trước khi rời thiết bị
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700">
          <Check className="h-3.5 w-3.5" />
          {hasCustom ? 'Khóa PIN cá nhân đang bật' : 'Device Master Key tự động'}
        </span>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E655F]" />
          <input
            type={showPass ? 'text' : 'password'}
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder={hasCustom ? 'Nhập mật khẩu/PIN mới để đổi khóa E2EE...' : 'Đặt mật khẩu/PIN khôi phục E2EE (tối thiểu 6 ký tự)...'}
            data-attr="e2ee-passphrase-input"
            className="min-h-[44px] w-full rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] pl-9 pr-10 text-xs text-[#1F1B18] focus:border-[#D96B43] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? 'Ẩn khóa mã hóa' : 'Hiện khóa mã hóa'}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6E655F] hover:text-[#1F1B18]"
          >
            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <LuxuryButton type="submit" variant="primary" size="md" loading={saving} data-attr="e2ee-save-key-btn">
          {hasCustom ? 'Đổi Khóa Mã Hóa' : 'Đặt Khóa Mã Hóa'}
        </LuxuryButton>
      </form>

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-700">
          {notice}
        </div>
      )}
    </BentoCard>
  );
}
