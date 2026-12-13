import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { mapFirebaseAuthError, useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/api';
import { readApiError } from '../../lib/apiErrors';
import { ShimmerButton } from '../ui';
import { TurnstileWidget } from './TurnstileWidget';
import { VerifyOtpView } from './VerifyOtpView';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onContinueAsGuest?: () => void;
}

type AuthTab = 'login' | 'register' | 'forgot';

interface PendingOtpState {
  purpose: 'register' | 'reset';
  email: string;
  fullName?: string;
  password?: string;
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

export function AuthModal({ open, onClose, onContinueAsGuest }: AuthModalProps) {
  const { isConfigured, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } =
    useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [otpState, setOtpState] = useState<PendingOtpState | null>(null);
  const [otpSuccess, setOtpSuccess] = useState(false);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setOtpState(null);
    setOtpSuccess(false);
    setErrorMsg(null);
    setInfoMsg(null);
    setTurnstileReset((v) => v + 1);
  };

  const handleGoogle = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle();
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

    if (!turnstileToken) {
      setErrorMsg('Vui lòng hoàn tất xác thực bảo mật Cloudflare Turnstile trước khi tiếp tục.');
      return;
    }

    if (tab === 'register' && fullName.trim().length < 2) {
      setErrorMsg('Vui lòng nhập họ và tên tối thiểu 2 ký tự.');
      return;
    }

    setBusy(true);
    try {
      if (tab === 'login') {
        const preRes = await apiFetch('/api/auth/login-precheck', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password, turnstileToken }),
        });
        const preData = (await preRes.json().catch(() => ({}))) as { requiresOtp?: boolean; error?: string };
        if (!preRes.ok) {
          if (preData.requiresOtp) {
            setOtpState({ purpose: 'register', email: email.trim(), password });
            setInfoMsg('Tài khoản chưa kích hoạt OTP qua Email. Vui lòng nhập mã OTP 6 số.');
            return;
          }
          setTurnstileReset((v) => v + 1);
          throw new Error(await readApiError(preRes, preData.error || 'Chưa qua bước kiểm tra bảo mật.'));
        }
        await signInWithEmail(email, password);
        onClose();
      } else if (tab === 'register') {
        const regRes = await apiFetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            password,
            turnstileToken,
          }),
        });
        const regData = (await regRes.json().catch(() => ({}))) as { email?: string; error?: string };
        if (!regRes.ok) {
          setTurnstileReset((v) => v + 1);
          throw new Error(await readApiError(regRes, regData.error || 'Không thể đăng ký với email này.'));
        }
        setOtpState({
          purpose: 'register',
          email: regData.email || email.trim(),
          fullName: fullName.trim(),
          password,
        });
        setInfoMsg('Đã gửi mã OTP 6 số tới hộp thư của bạn (hết hạn sau 10 phút).');
      } else {
        const forgotRes = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), turnstileToken }),
        });
        const forgotData = (await forgotRes.json().catch(() => ({}))) as { email?: string; error?: string };
        if (!forgotRes.ok) {
          setTurnstileReset((v) => v + 1);
          throw new Error(await readApiError(forgotRes, forgotData.error || 'Không thể gửi mã OTP khôi phục.'));
        }
        setOtpState({ purpose: 'reset', email: forgotData.email || email.trim() });
        setInfoMsg('Đã gửi mã OTP 6 số khôi phục mật khẩu tới hộp thư của bạn.');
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
    try {
      if (otpState.purpose === 'register') {
        const res = await apiFetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: otpState.email, code }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(await readApiError(res, data.error || 'Mã OTP không đúng.'));
        }
        if (isConfigured && otpState.password) {
          try {
            await signUpWithEmail(otpState.fullName || fullName, otpState.email, otpState.password);
          } catch (fbErr) {
            const fbCode = String((fbErr as { code?: string } | null)?.code || '');
            if (fbCode === 'auth/email-already-in-use') {
              await signInWithEmail(otpState.email, otpState.password);
            } else {
              throw fbErr;
            }
          }
        }
        setOtpSuccess(true);
        window.setTimeout(() => onClose(), 1100);
      } else {
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: otpState.email, code, newPassword: nextPassword || '' }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(await readApiError(res, data.error || 'Không thể đặt lại mật khẩu.'));
        }
        if (isConfigured) {
          await resetPassword(otpState.email).catch(() => {});
        }
        setOtpSuccess(true);
        window.setTimeout(() => {
          setOtpState(null);
          setOtpSuccess(false);
          setTab('login');
          setInfoMsg('Đã đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.');
        }, 1200);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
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
        body: JSON.stringify({ email: otpState.email, purpose: otpState.purpose }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(await readApiError(res, data.error || 'Không thể gửi lại mã OTP.'));
      }
      setInfoMsg('Đã gửi lại mã OTP 6 số mới tới email của bạn.');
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
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <BrandLogo size="lg" />
              <div>
                <h2 id="auth-modal-title" className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Đồng bộ Pixel Planner
                </h2>
                <p className="text-xs text-[var(--text-muted)]">Lưu &amp; đồng bộ tức thì giữa PC và iPhone qua Cloud</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại đăng nhập"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
          {!isConfigured && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700">
              Firebase chưa được cấu hình. Kiểm tra các biến VITE_FIREBASE_* trong client/.env.
            </div>
          )}

          {otpState ? (
            <VerifyOtpView
              purpose={otpState.purpose}
              email={otpState.email}
              busy={busy}
              errorMsg={errorMsg}
              infoMsg={infoMsg}
              verifiedSuccess={otpSuccess}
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
                className="ceramic-surface flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-all hover:border-[var(--border-strong)] hover:shadow-sm disabled:opacity-50"
              >
                <GoogleMark />
                <span>Tiếp tục với Google</span>
              </button>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  hoặc dùng Email
                </span>
                <span className="h-px flex-1 bg-[var(--border-hairline)]" />
              </div>

              <div className="ceramic-surface relative grid grid-cols-3 rounded-full p-1">
                {(
                  [
                    { id: 'login', label: 'Đăng nhập' },
                    { id: 'register', label: 'Đăng ký' },
                    { id: 'forgot', label: 'Quên MK' },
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
                    <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Họ tên</label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.6} />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Email thật (nhận OTP)</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" strokeWidth={1.6} />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      data-attr="auth-email-input"
                      className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                {tab !== 'forgot' && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-medium text-[var(--text-secondary)]">Mật khẩu</label>
                      {tab === 'login' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => switchTab('forgot')}
                          className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                        >
                          Quên mật khẩu?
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
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] py-2.5 pl-10 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.6} /> : <Eye className="h-4 w-4" strokeWidth={1.6} />}
                      </button>
                    </div>
                  </div>
                )}

                <TurnstileWidget onTokenChange={setTurnstileToken} resetSignal={turnstileReset} />

                {errorMsg && <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-500">{errorMsg}</div>}
                {infoMsg && <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-600 dark:text-emerald-400">{infoMsg}</div>}

                <ShimmerButton type="submit" disabled={busy || !turnstileToken} data-attr="auth-submit-btn" className="mt-1 min-h-[44px] w-full text-sm font-semibold">
                  {busy
                    ? 'Đang xử lý...'
                    : tab === 'login'
                      ? 'Đăng nhập'
                      : tab === 'register'
                        ? 'Đăng ký & Gửi mã OTP'
                        : 'Gửi mã OTP khôi phục'}
                </ShimmerButton>

                {onContinueAsGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      onContinueAsGuest();
                      onClose();
                    }}
                    className="ceramic-surface flex min-h-[40px] w-full items-center justify-center rounded-2xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  >
                    Dùng thử ngay (Chế độ Khách cục bộ)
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
