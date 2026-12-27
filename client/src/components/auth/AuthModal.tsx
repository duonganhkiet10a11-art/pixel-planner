import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { mapFirebaseAuthError, useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';
import { translateErrorCode } from '../../lib/apiErrors';
import { ShimmerButton } from '../ui';
import { TurnstileWidget } from './TurnstileWidget';
import { VerifyOtpView } from './VerifyOtpView';

interface AuthModalProps {
  open: boolean;
  authNotice?: string | null;
  onClose: () => void;
  onContinueAsGuest?: () => void;
}

type AuthTab = 'login' | 'register' | 'forgot';

interface PendingOtpState {
  purpose: 'register' | 'reset';
  email: string;
  fullName?: string;
  password?: string;
  prefillCode?: string;
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09z" />
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09c.95-2.84 3.6-4.95 6.72-4.95z" />
    </svg>
  );
}

const REMEMBER_ME_KEY = 'pp_remember_me_v1';
const REMEMBERED_EMAIL_KEY = 'pp_remembered_email_v1';

export function AuthModal({ open, authNotice = null, onClose, onContinueAsGuest }: AuthModalProps) {
  const { t, lang } = useTranslation();
  const { isConfigured, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } =
    useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [fullName, setFullName] = useState('');
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try { return window.localStorage.getItem(REMEMBER_ME_KEY) !== '0'; } catch { return true; }
  });
  const [email, setEmail] = useState<string>(() => {
    try {
      if (window.localStorage.getItem(REMEMBER_ME_KEY) === '0') return '';
      return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch { return ''; }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileBypassReason, setTurnstileBypassReason] = useState<'network_unreachable' | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [otpState, setOtpState] = useState<PendingOtpState | null>(null);
  const [otpSuccess, setOtpSuccess] = useState(false);
  const [accountExistsBanner, setAccountExistsBanner] = useState(false);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    try {
      const prefillRaw = window.sessionStorage.getItem('pp_prefill_otp_v1');
      if (prefillRaw) {
        window.sessionStorage.removeItem('pp_prefill_otp_v1');
        const parsed = JSON.parse(prefillRaw) as { purpose?: string; email?: string; code?: string };
        const cleanCode = String(parsed.code ?? '').replace(/\D/g, '');
        if (/^\d{6}$/.test(cleanCode) && parsed.email) {
          setEmail(parsed.email);
          setErrorMsg(null);
          setInfoMsg(null);
          setAccountExistsBanner(false);
          setOtpState({
            purpose: parsed.purpose === 'reset' ? 'reset' : 'register',
            email: parsed.email,
            prefillCode: cleanCode,
          });
        }
      }
      const keep = window.localStorage.getItem(REMEMBER_ME_KEY) !== '0';
      setRememberMe(keep);
      if (keep) {
        const savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
        if (savedEmail && !email) setEmail(savedEmail);
      }
    } catch { /* ignore storage access */ }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleToggleRemember = (checked: boolean) => {
    setRememberMe(checked);
    try {
      window.localStorage.setItem(REMEMBER_ME_KEY, checked ? '1' : '0');
      if (!checked) window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    } catch { /* ignore */ }
  };

  const persistLoginEmailPreference = (value: string) => {
    try {
      window.localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? '1' : '0');
      if (rememberMe && value.trim()) window.localStorage.setItem(REMEMBERED_EMAIL_KEY, value.trim());
      else window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    } catch { /* ignore */ }
  };

  if (!open || typeof document === 'undefined') return null;

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setOtpState(null);
    setOtpSuccess(false);
    setErrorMsg(null);
    setInfoMsg(null);
    setAccountExistsBanner(false);
  };

  const handleGoogle = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle(rememberMe);
      onClose();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (!turnstileToken && !turnstileBypassReason) {
      setErrorMsg(t.common.errors.ERR_TURNSTILE_REQUIRED);
      return;
    }

    if (tab === 'register' && fullName.trim().length < 2) {
      setErrorMsg(t.auth.nameMinError);
      return;
    }

    setBusy(true);
    try {
      const bypass = !turnstileToken ? turnstileBypassReason ?? undefined : undefined;
      if (tab === 'login') {
        const preRes = await apiFetch('/api/auth/login-precheck', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password, turnstileToken: turnstileToken || undefined, turnstileBypassReason: bypass }),
        });
        const preData = (await preRes.json().catch(() => ({}))) as { requiresOtp?: boolean; code?: string; error?: string };
        if (!preRes.ok) {
          if (preData.requiresOtp) {
            setOtpState({ purpose: 'register', email: email.trim(), password });
            setInfoMsg(t.auth.otpRequiredLogin);
            return;
          }
          setTurnstileReset((v) => v + 1);
          throw new Error(translateErrorCode(preData.code, preData.error) || preData.error || 'Đăng nhập thất bại.');
        }
        await signInWithEmail(email, password, rememberMe);
        persistLoginEmailPreference(email);
        onClose();
      } else if (tab === 'register') {
        const regRes = await apiFetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            password,
            language: lang,
            turnstileToken: turnstileToken || undefined,
            turnstileBypassReason: !turnstileToken ? turnstileBypassReason ?? undefined : undefined,
          }),
        });
        const regData = (await regRes.json().catch(() => ({}))) as { email?: string; code?: string; error?: string };
        if (!regRes.ok) {
          if (regRes.status === 409 || regData.code === 'ACCOUNT_EXISTS' || regData.code === 'ERR_EMAIL_EXISTS') {
            setAccountExistsBanner(true);
            setErrorMsg(
              regData.error ||
                'Tài khoản với email này đã tồn tại. Vui lòng chuyển sang Đăng nhập hoặc Quên mật khẩu.'
            );
            return;
          }
          setTurnstileReset((v) => v + 1);
          setErrorMsg(regData.error || translateErrorCode(regData.code, regData.error) || 'Không thể gửi mã OTP.');
          return;
        }
        setAccountExistsBanner(false);
        setOtpState({
          purpose: 'register',
          email: regData.email || email.trim(),
          fullName: fullName.trim(),
          password,
        });
        setInfoMsg(t.auth.otpSentInfo);
      } else {
        const forgotRes = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            language: lang,
            turnstileToken: turnstileToken || undefined,
            turnstileBypassReason: !turnstileToken ? turnstileBypassReason ?? undefined : undefined,
          }),
        });
        const forgotData = (await forgotRes.json().catch(() => ({}))) as { email?: string; code?: string; error?: string };
        if (!forgotRes.ok) {
          setTurnstileReset((v) => v + 1);
          setErrorMsg(forgotData.error || translateErrorCode(forgotData.code, forgotData.error) || 'Không thể gửi mã OTP.');
          return;
        }
        setOtpState({ purpose: 'reset', email: forgotData.email || email.trim() });
        setInfoMsg(t.auth.resetOtpSentInfo);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (code: string, nextPassword?: string) => {
    if (!otpState || busy) return;
    setBusy(true);
    setErrorMsg(null);
    const cleanCode = String(code ?? '').replace(/\D/g, '');
    const normalizedEmail = otpState.email.trim().toLowerCase();
    try {
      if (otpState.purpose === 'register') {
        const res = await apiFetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, code: cleanCode }),
        });
        const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
        if (!res.ok) {
          setErrorMsg(
            data.error ||
              translateErrorCode(data.code, data.error) ||
              'Mã OTP không đúng hoặc đã hết hạn. Vui lòng bấm Gửi lại mã OTP.'
          );
          return;
        }
        let existingFirebaseAccount = false;
        if (isConfigured && otpState.password) {
          try {
            await signUpWithEmail(otpState.fullName || fullName, normalizedEmail, otpState.password);
          } catch (fbErr) {
            const fbCode = String((fbErr as { code?: string } | null)?.code || '');
            if (fbCode === 'auth/email-already-in-use') {
              // Do NOT blindly call signInWithEmail (causes misleading auth/invalid-credential inside OTP step)
              existingFirebaseAccount = true;
            } else {
              setErrorMsg(
                fbErr instanceof Error && fbErr.message
                  ? fbErr.message
                  : 'Xác minh OTP thành công nhưng không thể tạo phiên đăng nhập. Vui lòng thử đăng nhập.'
              );
              return;
            }
          }
        }
        setOtpSuccess(true);
        if (existingFirebaseAccount) {
          window.setTimeout(() => {
            setOtpState(null);
            setOtpSuccess(false);
            setTab('login');
            setEmail(normalizedEmail);
            setInfoMsg('Email đã được xác minh và tài khoản đã tồn tại. Vui lòng đăng nhập bằng mật khẩu hiện có hoặc Google.');
          }, 1200);
          return;
        }
        window.setTimeout(() => {
          if (otpState.password) {
            onClose();
          } else {
            setOtpState(null);
            setOtpSuccess(false);
            setTab('login');
            setEmail(normalizedEmail);
            setInfoMsg('Xác minh email thành công. Vui lòng đăng nhập.');
          }
        }, 1100);
      } else {
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, code: cleanCode, newPassword: nextPassword || '' }),
        });
        const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
        if (!res.ok) {
          setErrorMsg(
            data.error ||
              translateErrorCode(data.code, data.error) ||
              'Mã OTP không đúng hoặc đã hết hạn. Vui lòng bấm Gửi lại mã OTP.'
          );
          return;
        }
        if (isConfigured) {
          await resetPassword(normalizedEmail).catch(() => {});
        }
        setOtpSuccess(true);
        window.setTimeout(() => {
          setOtpState(null);
          setOtpSuccess(false);
          setTab('login');
          setInfoMsg(t.auth.passwordUpdatedLogin);
        }, 1200);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể xác minh mã OTP lúc này. Vui lòng thử lại.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpState || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpState.email, purpose: otpState.purpose, language: lang }),
      });
      const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (!res.ok) {
        throw new Error(translateErrorCode(data.code, data.error) || data.error || 'Không thể gửi lại OTP.');
      }
      setInfoMsg(t.auth.otpSentInfo);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-4 backdrop-blur-xs sm:items-center"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="luxury-glass w-full max-w-md space-y-4 rounded-3xl p-5 shadow-2xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <BrandLogo size="lg" />
              <div className="min-w-0">
                <h2 id="auth-modal-title" className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Pixel Planner
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">{t.auth.subtitle}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <LanguageSwitcher compact />
              <button
                type="button"
                onClick={onClose}
                aria-label={t.common.close}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>
          {authNotice && (
            <div
              data-testid="auth-billing-notice"
              className="rounded-2xl border border-[#C85A28]/35 bg-[#C85A28]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]"
            >
              {authNotice}
            </div>
          )}

          {!isConfigured && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700">
              Firebase chưa được cấu hình. Kiểm tra các biến VITE_FIREBASE_* trong client/.env.
            </div>
          )}

          {otpState ? (
            <VerifyOtpView
              purpose={otpState.purpose}
              email={otpState.email}
              initialCode={otpState.prefillCode}
              busy={busy}
              errorMsg={errorMsg}
              infoMsg={infoMsg}
              verifiedSuccess={otpSuccess}
              onClearError={() => setErrorMsg(null)}
              onBack={() => {
                setOtpState(null);
                setOtpSuccess(false);
                setErrorMsg(null);
                setTurnstileReset((v) => v + 1);
              }}
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
            />
          ) : (
            <>
              <button
                type="button"
                disabled={busy || !isConfigured}
                onClick={() => void handleGoogle()}
                data-attr="auth-google-btn"
                className="ceramic-surface flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-all hover:border-[var(--border-strong)] hover:shadow-sm disabled:opacity-50"
              >
                <GoogleMark />
                <span>{t.auth.googleBtn}</span>
              </button>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  {t.auth.orDivider}
                </span>
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
              </div>

              <div className="ceramic-surface relative grid grid-cols-3 rounded-full p-1">
                {(
                  [
                    { id: 'login', label: t.auth.tabLogin },
                    { id: 'register', label: t.auth.tabRegister },
                    { id: 'forgot', label: t.auth.tabForgot },
                  ] as const
                ).map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-attr={`auth-tab-${item.id}`}
                      onClick={() => switchTab(item.id)}
                      className={`relative min-h-[38px] rounded-full px-2 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'text-[var(--accent-contrast)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-modal-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[var(--accent-primary)] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                {tab === 'register' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{t.auth.fullNamePlaceholder}</label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.6} />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t.auth.fullNamePlaceholder}
                        className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{t.auth.emailPlaceholder}</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.6} />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      data-attr="auth-email-input"
                      className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                {tab !== 'forgot' && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-[var(--text-secondary)]">{t.auth.passwordPlaceholder}</label>
                      {tab === 'login' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => switchTab('forgot')}
                          className="cursor-pointer text-[11px] font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                        >
                          {t.auth.tabForgot}?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.6} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.auth.passwordPlaceholder}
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

                {tab === 'login' && (
                  <label className="flex cursor-pointer items-center justify-between gap-2 px-1 py-0.5 select-none">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => handleToggleRemember(e.target.checked)}
                        data-attr="auth-remember-me"
                        className="h-4 w-4 cursor-pointer rounded border-[var(--border-strong)] accent-[#D96B38]"
                      />
                      <span>{t.auth.rememberMe}</span>
                    </span>
                  </label>
                )}

                <TurnstileWidget
                  onTokenChange={setTurnstileToken}
                  onBypassAvailable={setTurnstileBypassReason}
                  resetSignal={turnstileReset}
                />

                {errorMsg && (
                  <div className="space-y-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500">
                    <div>{errorMsg}</div>
                    {accountExistsBanner && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-attr="auth-exists-switch-login"
                          onClick={() => switchTab('login')}
                          className="cursor-pointer rounded-full border border-rose-500/35 bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[#D96B38] hover:text-[#D96B38]"
                        >
                          {t.auth.tabLogin}
                        </button>
                        <button
                          type="button"
                          data-attr="auth-exists-switch-forgot"
                          onClick={() => switchTab('forgot')}
                          className="cursor-pointer rounded-full border border-rose-500/35 bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[#D96B38] hover:text-[#D96B38]"
                        >
                          {t.auth.tabForgot}
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {infoMsg && <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-600 dark:text-emerald-400">{infoMsg}</div>}

                <ShimmerButton type="submit" disabled={busy || (!turnstileToken && !turnstileBypassReason)} data-attr="auth-submit-btn" className="mt-1 min-h-[44px] w-full text-sm font-semibold">
                  {busy
                    ? t.common.saving
                    : tab === 'login'
                      ? t.auth.loginSubmit
                      : tab === 'register'
                        ? t.auth.registerSubmit
                        : t.auth.forgotSubmit}
                </ShimmerButton>

                {onContinueAsGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      onContinueAsGuest();
                      onClose();
                    }}
                    className="ceramic-surface flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-2xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  >
                    {t.auth.continueGuest}
                  </button>
                )}
              </form>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
