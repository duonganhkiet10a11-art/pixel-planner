import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, GraduationCap, Mail, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import { apiFetch } from '../../lib/api';
import type { BillingSummary, PaymentReceipt } from '../../types/models';

interface StudentOfferModalProps {
  open: boolean;
  userEmail?: string | null;
  onClose: () => void;
  onSuccess: (data: { receipt: PaymentReceipt; summary: BillingSummary }) => void;
}

function isAcademicDomainEmail(raw?: string | null): boolean {
  if (!raw) return false;
  const normalized = raw.trim().toLowerCase();
  const atIdx = normalized.lastIndexOf('@');
  if (atIdx <= 0) return false;
  const domain = normalized.slice(atIdx + 1);
  return /(\.edu\.vn|\.edu|\.ac\.[a-z]{2})$/i.test(domain);
}

export function StudentOfferModal({ open, userEmail, onClose, onSuccess }: StudentOfferModalProps) {
  const { lang } = useTranslation();
  const isInstantAccount = isAcademicDomainEmail(userEmail);
  const [studentEmail, setStudentEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrMsg(null);
    setInfoMsg(null);
    setOtpCode('');
    setOtpSentTo(null);
    setStudentEmail(isAcademicDomainEmail(userEmail) && userEmail ? userEmail : '');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, userEmail]);

  if (typeof document === 'undefined') return null;

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrMsg(null);
    setInfoMsg(null);
    try {
      const res = await apiFetch('/api/billing/student-send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentEmail: studentEmail.trim(), language: lang }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; studentEmail?: string };
      if (!res.ok) {
        setErrMsg(data.error || 'Không gửi được mã OTP tới email trường học.');
        return;
      }
      setOtpSentTo(data.studentEmail || studentEmail.trim());
      setInfoMsg(`Đã gửi mã xác minh 6 chữ số tới ${data.studentEmail || studentEmail.trim()}.`);
    } catch {
      setErrMsg('Lỗi kết nối khi gửi mã OTP sinh viên.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await apiFetch('/api/billing/student-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isInstantAccount
            ? {}
            : { studentEmail: (otpSentTo || studentEmail).trim(), otpCode: otpCode.trim() }),
          language: lang,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        receipt?: PaymentReceipt;
        summary?: BillingSummary;
      };
      if (!res.ok || !data.receipt || !data.summary) {
        setErrMsg(data.error || 'Không thể kích hoạt gói Pro Sinh viên.');
        return;
      }
      onSuccess({ receipt: data.receipt, summary: data.summary });
    } catch {
      setErrMsg('Lỗi kết nối khi kích hoạt ưu đãi sinh viên.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="student-offer-modal"
          className="fixed inset-0 z-[130] flex items-end justify-center bg-black/55 p-2 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="custom-scrollbar max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] p-5 text-[#1C1917] shadow-2xl dark:border-[#2E2924] dark:bg-[#141210] dark:text-[#FAF7F2]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#C85A28]/12 text-[#C85A28]">
                  <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C85A28]">
                    Student Pass · 0đ
                  </div>
                  <h2 className="font-editorial text-lg font-bold">Miễn phí 6 tháng gói Pro</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#E6DDD0] bg-[#FFFFFF] text-[#6E655F] dark:border-[#2E2924] dark:bg-[#1C1917] dark:text-[#A89F96]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-2xl border border-[#E6DDD0] bg-[#FFFFFF] p-4 text-xs dark:border-[#2E2924] dark:bg-[#1C1917]">
              <div className="flex items-start gap-2 leading-relaxed text-[#574F49] dark:text-[#CFC6BC]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C85A28]" strokeWidth={1.75} />
                <span>
                  Kích hoạt ngay <strong>180 ngày Pro (0đ)</strong>: 120 điểm AI / 5h, không giới hạn công việc, Quét web `/quetweb` và đồng bộ đa thiết bị.
                </span>
              </div>
            </div>

            {isInstantAccount ? (
              <form onSubmit={(e) => void handleClaim(e)} className="mt-4 space-y-3">
                <div className="flex items-center gap-2 rounded-2xl border border-[#15803D]/30 bg-emerald-500/10 p-3 text-xs text-[#15803D] dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate font-semibold">Email trường học đã xác thực: {userEmail}</span>
                </div>
                {errMsg && <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600">{errMsg}</div>}
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="student-instant-claim-btn"
                  className="w-full cursor-pointer rounded-xl bg-[#C85A28] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#B24E20] disabled:opacity-60"
                >
                  {busy ? 'Đang kích hoạt...' : 'Kích hoạt Pro 6 tháng miễn phí ngay'}
                </button>
              </form>
            ) : !otpSentTo ? (
              <form onSubmit={(e) => void handleSendOtp(e)} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Email trường học (.edu.vn / .edu)</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E655F]" strokeWidth={1.75} />
                    <input
                      type="email"
                      required
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      data-testid="student-email-input"
                      placeholder="mssv@fpt.edu.vn hoặc @gm.uit.edu.vn"
                      className="w-full rounded-xl border border-[#E6DDD0] bg-[#FFFFFF] py-2.5 pl-9 pr-3 text-xs focus:border-[#C85A28] focus:outline-none dark:border-[#2E2924] dark:bg-[#1C1917]"
                    />
                  </div>
                </div>
                {errMsg && <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600">{errMsg}</div>}
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="student-send-otp-btn"
                  className="w-full cursor-pointer rounded-xl bg-[#C85A28] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#B24E20] disabled:opacity-60"
                >
                  {busy ? 'Đang gửi mã OTP...' : 'Gửi mã xác minh 6 số tới email trường'}
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleClaim(e)} className="mt-4 space-y-3">
                {infoMsg && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-[#15803D] dark:text-emerald-400">
                    {infoMsg}
                  </div>
                )}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Nhập mã OTP 6 chữ số</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    data-testid="student-otp-input"
                    placeholder="000000"
                    className="font-mono-num w-full rounded-xl border border-[#E6DDD0] bg-[#FFFFFF] px-3 py-2.5 text-center text-lg font-bold tracking-[0.35em] focus:border-[#C85A28] focus:outline-none dark:border-[#2E2924] dark:bg-[#1C1917]"
                  />
                </div>
                {errMsg && <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600">{errMsg}</div>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOtpSentTo(null)}
                    className="cursor-pointer rounded-xl border border-[#E6DDD0] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold dark:border-[#2E2924] dark:bg-[#1C1917]"
                  >
                    Đổi email
                  </button>
                  <button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    data-testid="student-verify-claim-btn"
                    className="flex-1 cursor-pointer rounded-xl bg-[#C85A28] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#B24E20] disabled:opacity-60"
                  >
                    {busy ? 'Đang kích hoạt...' : 'Xác nhận & Kích hoạt Pro 6 tháng'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
