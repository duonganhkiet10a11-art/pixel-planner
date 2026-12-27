import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { ShimmerButton } from '../ui';

interface VerifyOtpViewProps {
  purpose: 'register' | 'reset';
  email: string;
  initialCode?: string;
  busy?: boolean;
  errorMsg?: string | null;
  infoMsg?: string | null;
  verifiedSuccess?: boolean;
  onClearError?: () => void;
  onBack: () => void;
  onVerify: (code: string, newPassword?: string) => Promise<void>;
  onResend: () => Promise<void>;
}

const OTP_LENGTH = 6;

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VerifyOtpView({
  purpose,
  email,
  initialCode,
  busy = false,
  errorMsg = null,
  infoMsg = null,
  verifiedSuccess = false,
  onClearError,
  onBack,
  onVerify,
  onResend,
}: VerifyOtpViewProps) {
  const { t, fmt } = useTranslation();
  const [digits, setDigits] = useState<string[]>(() => {
    const clean = String(initialCode ?? '').replace(/\D/g, '').slice(0, OTP_LENGTH);
    return Array.from({ length: OTP_LENGTH }, (_, i) => clean[i] ?? '');
  });
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [expiresInSec, setExpiresInSec] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(60);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setExpiresInSec((s) => (s > 0 ? s - 1 : 0));
      setResendCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const joinedCode = digits.join('');

  const applyCodeChunk = (raw: string, startIdx: number) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) return;
    onClearError?.();
    const next = [...digits];
    if (clean.length >= OTP_LENGTH) {
      const six = clean.slice(0, OTP_LENGTH);
      for (let i = 0; i < OTP_LENGTH; i += 1) next[i] = six[i] ?? '';
      setDigits(next);
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      return;
    }
    let cursor = startIdx;
    for (let i = 0; i < clean.length && cursor < OTP_LENGTH; i += 1) {
      next[cursor] = clean[i];
      cursor += 1;
    }
    setDigits(next);
    const focusTarget = Math.min(OTP_LENGTH - 1, startIdx + clean.length);
    inputRefs.current[focusTarget]?.focus();
  };

  const handleDigitChange = (idx: number, val: string) => {
    onClearError?.();
    const clean = val.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }
    applyCodeChunk(clean, idx);
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits];
        next[idx] = '';
        setDigits(next);
      } else if (idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        setDigits(next);
        inputRefs.current[idx - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < OTP_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!text) return;
    e.preventDefault();
    onClearError?.();
    applyCodeChunk(text, 0);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || joinedCode.length !== OTP_LENGTH) return;
    await onVerify(joinedCode, purpose === 'reset' ? newPassword : undefined);
  };

  const handleResendClick = async () => {
    if (busy || resendCooldown > 0) return;
    onClearError?.();
    await onResend();
    setExpiresInSec(600);
    setResendCooldown(60);
    setDigits(Array(OTP_LENGTH).fill(''));
    inputRefs.current[0]?.focus();
  };

  if (verifiedSuccess) {
    return (
      <div
        data-testid="otp-verified-success"
        className="animate-executive-view flex flex-col items-center justify-center gap-3 py-6 text-center"
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/35 shadow-[0_0_28px_-6px_rgba(16,185,129,0.45)]">
          <CheckCircle2 className="h-7 w-7" strokeWidth={1.8} />
        </span>
        <div className="space-y-1">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
            {purpose === 'reset' ? t.auth.otp.successReset : t.auth.otp.successRegister}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {t.auth.otp.successRedirect}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      data-testid="verify-otp-view"
      className="animate-executive-view space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t.auth.otp.backBtn}</span>
        </button>

        <span className="font-mono-num inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
          <span>{expiresInSec === 0 ? t.auth.otp.expired : `${t.auth.otp.expiresIn}: ${formatMmSs(expiresInSec)}`}</span>
        </span>
      </div>

      <div className="rounded-2xl border border-amber-500/25 bg-[var(--bg-canvas)]/75 p-3.5 text-center">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] ring-1 ring-amber-500/30">
          <MailCheck className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
          {purpose === 'reset' ? t.auth.otp.titleReset : t.auth.otp.titleRegister}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
          {t.auth.otp.subtitleSent} <strong className="text-[var(--text-primary)]">{email}</strong>
        </p>
      </div>

      {/* 6 Separated Large Luxury OTP Boxes */}
      <div className="grid grid-cols-6 gap-2" role="group" aria-label="Mã xác thực OTP 6 chữ số">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => { inputRefs.current[idx] = el; }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={idx === 0 ? 6 : 1}
            value={digit}
            aria-label={`Chữ số OTP thứ ${idx + 1}`}
            data-attr={`otp-digit-${idx}`}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={`font-mono-num h-12 w-full rounded-2xl border text-center text-lg font-bold text-[var(--text-primary)] transition-[border-color,box-shadow,transform] duration-150 focus:outline-none sm:h-14 sm:text-xl ${
              digit
                ? 'border-amber-500/60 bg-[var(--surface-elevated)] shadow-[0_0_0_2px_rgba(217,119,6,0.12)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] focus:border-amber-500/55 focus:shadow-[0_0_0_3px_rgba(217,119,6,0.12)]'
            }`}
          />
        ))}
      </div>

      {purpose === 'reset' && (
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t.auth.otp.newPasswordLabel}
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.6} />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t.auth.otp.newPasswordPlaceholder}
              data-attr="otp-new-password-input"
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.6} /> : <Eye className="h-4 w-4" strokeWidth={1.6} />}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-500">
          {errorMsg}
        </div>
      )}
      {infoMsg && (
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-500">
          {infoMsg}
        </div>
      )}

      <ShimmerButton
        type="submit"
        disabled={busy || joinedCode.length !== OTP_LENGTH || expiresInSec === 0 || (purpose === 'reset' && newPassword.length < 6)}
        data-attr="otp-submit-btn"
        className="min-h-[44px] w-full text-sm font-semibold"
      >
        <ShieldCheck className="h-4 w-4" />
        <span>{busy ? t.auth.twoFactor.verifying : purpose === 'reset' ? t.auth.otp.submitReset : t.auth.otp.submitVerify}</span>
      </ShimmerButton>

      <div className="flex items-center justify-end text-xs text-[var(--text-muted)]">
        <button
          type="button"
          disabled={busy || resendCooldown > 0}
          onClick={() => void handleResendClick()}
          data-attr="otp-resend-btn"
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 font-semibold text-[var(--accent-primary)] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{resendCooldown > 0 ? fmt(t.auth.otp.resendAfter, { sec: resendCooldown }) : t.auth.otp.resendNow}</span>
        </button>
      </div>
    </form>
  );
}
