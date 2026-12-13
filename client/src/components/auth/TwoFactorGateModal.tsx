import { useState, type FormEvent } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../i18n/I18nContext';
import { BentoCard, LuxuryButton } from '../ui';
import { isValidTwoFactorInput } from '../../lib/validation';
import { toLocalizedError } from '../../lib/apiErrors';

export function TwoFactorGateModal() {
  const { t } = useTranslation();
  const { user, twoFactorPending, verifyLoginTwoFactor, logout } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!twoFactorPending || !user) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidTwoFactorInput(code) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verifyLoginTwoFactor(code.trim());
      setCode('');
    } catch (err) {
      setError(toLocalizedError(err, t.common.errors.ERR_2FA_INVALID));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <BentoCard hoverable={false} className="w-full max-w-md space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">{t.auth.twoFactor.title}</h2>
            <p className="text-xs text-[var(--text-muted)]">{user.email || t.auth.twoFactor.subtitle}</p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            {t.auth.twoFactor.subtitle}
          </label>
          <input
            type="text"
            autoFocus
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            data-attr="login-2fa-code-input"
            placeholder={t.auth.twoFactor.placeholder}
            className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 text-center text-base font-bold tracking-widest focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          <div className="flex items-center justify-between gap-2 pt-1">
            <LuxuryButton variant="ghost" size="sm" onClick={() => void logout()} leftIcon={<LogOut className="h-3.5 w-3.5" />}>
              {t.auth.signOut}
            </LuxuryButton>
            <LuxuryButton type="submit" variant="primary" size="md" loading={busy} disabled={!isValidTwoFactorInput(code)} data-attr="login-2fa-submit">
              {t.auth.twoFactor.verifyBtn}
            </LuxuryButton>
          </div>
        </form>
      </BentoCard>
    </div>
  );
}
