import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Bell, Check, Copy, CreditCard, Download, Laptop, LogOut, Receipt, RotateCcw, ShieldAlert, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { deleteUser } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch, canAccessProtectedApi } from '../../lib/api';
import type { AccountSecurityStatus } from '../../types/models';
import { BentoCard, BottomSheetModal, LuxuryButton } from '../ui';
import { TotpCodeInput } from './TotpCodeInput';
import { toVietnameseError } from '../../lib/apiErrors';
import { HintLine, isValidTwoFactorInput, twoFactorHint } from '../../lib/validation';

export function SecurityAccountTab({ onSyncAll, onAccountDeleted }: { onSyncAll: () => Promise<void>; onAccountDeleted: () => void }) {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState<AccountSecurityStatus | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [delete2faCode, setDelete2faCode] = useState('');
  const [releaseEmailsOptIn, setReleaseEmailsOptIn] = useState(true);
  const loadStatus = useCallback(async () => {
    if (!canAccessProtectedApi()) return;
    const r = await apiFetch('/api/account/status');
    if (r.ok) setStatus((await r.json()) as AccountSecurityStatus);
    const prefRes = await apiFetch('/api/auth/email-preferences').catch(() => null);
    if (prefRes?.ok) {
      const p = (await prefRes.json().catch(() => ({}))) as { releaseEmailsOptIn?: boolean };
      if (typeof p.releaseEmailsOptIn === 'boolean') setReleaseEmailsOptIn(p.releaseEmailsOptIn);
    }
  }, []);
  useEffect(() => { void loadStatus(); }, [loadStatus]);

  const handleToggleReleaseEmail = async () => {
    const next = !releaseEmailsOptIn;
    setReleaseEmailsOptIn(next);
    if (!user) {
      setMsg(next ? 'Đã bật nhận thông báo cập nhật (áp dụng khi đăng nhập Email).' : 'Đã tắt nhận email cập nhật.');
      return;
    }
    try {
      const res = await apiFetch('/api/auth/email-preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ releaseEmailsOptIn: next }),
      });
      if (res.ok) {
        setMsg(next ? 'Đã bật nhận Email tóm tắt cập nhật phiên bản mới.' : 'Đã tắt nhận Email thông báo cập nhật phiên bản.');
      }
    } catch {
      setReleaseEmailsOptIn(!next);
    }
  };

  const handleStartSetup = async () => {
    setBusy(true); setErrMsg(null); setMsg(null);
    try {
      const res = await apiFetch('/api/account/2fa/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label: user?.email || 'Pixel Planner Workspace' }) });
      const data = (await res.json()) as { qrSvg?: string; manualKey?: string };
      if (!res.ok || !data.qrSvg) throw new Error('Không khởi tạo được QR 2FA.');
      setQrSvg(data.qrSvg); setManualKey(data.manualKey || null); setBackupCodes(null);
    } catch (e) { setErrMsg(e instanceof Error ? toVietnameseError(e) : 'Lỗi thiết lập 2FA.'); } finally { setBusy(false); }
  };

  const handleEnable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrMsg(null); setMsg(null);
    try {
      const res = await apiFetch('/api/account/2fa/enable', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      const data = (await res.json()) as { enabled?: boolean; backupCodes?: string[]; error?: string };
      if (!res.ok) throw new Error(toVietnameseError(data, 'Mã 6 số chưa đúng.'));
      setBackupCodes(data.backupCodes ?? []); setQrSvg(null); setManualKey(null); setTotpCode('');
      setMsg('Đã bật bảo mật 2 lớp (2FA)! Hãy lưu lại 8 mã dự phòng bên dưới.');
      await loadStatus();
    } catch (e) { setErrMsg(e instanceof Error ? toVietnameseError(e) : 'Không kích hoạt được 2FA.'); } finally { setBusy(false); }
  };

  const handleDisable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrMsg(null); setMsg(null);
    try {
      const res = await apiFetch('/api/account/2fa/disable', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: disableCode.trim() }),
      });
      const data = (await res.json()) as { disabled?: boolean; error?: string };
      if (!res.ok) throw new Error(toVietnameseError(data, 'Mã xác thực không đúng.'));
      setDisableCode(''); setBackupCodes(null); setMsg('Đã tắt bảo mật 2 lớp (2FA).');
      await loadStatus();
    } catch (e) { setErrMsg(e instanceof Error ? toVietnameseError(e) : 'Không tắt được 2FA.'); } finally { setBusy(false); }
  };

  const handleDownloadBackupTxt = () => {
    if (!backupCodes?.length) return;
    const url = URL.createObjectURL(new Blob([`PIXEL PLANNER - MA DU PHONG 2FA\n\n${backupCodes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'pixel-planner-2fa-backup-codes.txt';
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const handleRevokeOthers = async () => {
    setBusy(true); setErrMsg(null);
    try {
      const res = await apiFetch('/api/account/sessions/revoke-others', { method: 'POST' });
      if (res.ok) { setStatus((await res.json()) as AccountSecurityStatus); setMsg('Đã đăng xuất khỏi tất cả thiết bị khác.'); }
    } finally { setBusy(false); }
  };

  const handleResetWorkspace = async () => {
    setBusy(true); setErrMsg(null);
    try {
      const res = await apiFetch('/api/account/reset-workspace', { method: 'POST' });
      if (!res.ok) throw new Error('Không thể đặt lại dữ liệu.');
      await onSyncAll(); setResetConfirmOpen(false); setMsg('Đã xóa sạch Tasks và Lịch sử Chat, giữ nguyên tài khoản.');
    } catch (e) { setErrMsg(e instanceof Error ? toVietnameseError(e) : 'Lỗi đặt lại dữ liệu.'); } finally { setBusy(false); }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrMsg(null);
    try {
      const res = await apiFetch('/api/account/delete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmText: deletePhrase.trim(), code: delete2faCode.trim() || undefined }),
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok) throw new Error(toVietnameseError(data, 'Không thể xóa tài khoản.'));
      if (user && db) {
        for (const colName of ['tasks', 'importantDates', 'settings'] as const) {
          const snap = await getDocs(collection(db, 'users', user.uid, colName)).catch(() => null);
          if (snap) await Promise.all(snap.docs.map((d) => deleteDoc(doc(db!, 'users', user.uid, colName, d.id)).catch(() => {})));
        }
        await deleteUser(user).catch(async () => { await logout(); });
      }
      window.localStorage.removeItem('pp_guest_entered_v1'); window.sessionStorage.clear();
      setDeleteModalOpen(false); onAccountDeleted();
    } catch (e) { setErrMsg(e instanceof Error ? toVietnameseError(e) : 'Xóa tài khoản thất bại.'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      {msg && <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--accent-primary)]">{msg}</div>}
      {errMsg && <div className="danger-zone-surface rounded-2xl border px-4 py-2.5 text-xs font-medium">{errMsg}</div>}

      {/* 2FA TOTP Card */}
      <BentoCard hoverable={false} className="space-y-4 !border-[var(--border-hairline)] !bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.7} />
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">Bảo mật 2 lớp (2FA TOTP)</h2>
              <p className="text-xs text-[var(--text-muted)]">Quét mã QR bằng Google Authenticator, Authy hoặc Apple Passwords</p>
            </div>
          </div>
          <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${status?.twoFactorEnabled ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'}`}>
            {status?.twoFactorEnabled ? `Đang bật 2FA · ${status.remainingBackupCodes} mã dự phòng` : 'Chưa bật 2FA'}
          </span>
        </div>

        {!status?.twoFactorEnabled && !qrSvg && (
          <LuxuryButton variant="primary" size="md" loading={busy} data-attr="2fa-start-setup" onClick={() => void handleStartSetup()} leftIcon={<ShieldCheck className="h-4 w-4" />}>
            Kích hoạt bảo mật 2 lớp (QR)
          </LuxuryButton>
        )}

        {qrSvg && (
          <form onSubmit={(e) => void handleEnable2fa(e)} className="grid grid-cols-1 gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 md:grid-cols-[240px_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
              <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`} alt="Mã QR 2FA Pixel Planner" className="h-44 w-44 rounded-xl bg-white p-1" />
              {manualKey && (
                <div className="w-full space-y-1 text-left">
                  <div className="text-[10px] text-[var(--text-muted)]">Khóa thủ công:</div>
                  <button
                    type="button"
                    onClick={() => { void navigator.clipboard?.writeText(manualKey); setCopiedKey(true); window.setTimeout(() => setCopiedKey(false), 1800); }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-left text-[11px] hover:border-[var(--accent-primary)]"
                  >
                    <span className="font-mono-num truncate font-semibold text-[var(--text-primary)]">{manualKey}</span>
                    {copiedKey ? <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" /> : <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />}
                  </button>
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--text-primary)]">Nhập mã xác thực 6 số</div>
                <TotpCodeInput value={totpCode} onChange={setTotpCode} />
                <HintLine text={totpCode.length === 6 ? null : twoFactorHint(totpCode)} />
              </div>
              <LuxuryButton type="submit" variant="primary" size="md" loading={busy} disabled={!/^\d{6}$/.test(totpCode)} data-attr="2fa-confirm-enable">
                Xác nhận &amp; Bật 2FA
              </LuxuryButton>
            </div>
          </form>
        )}

        {backupCodes && backupCodes.length > 0 && (
          <div className="grid grid-cols-1 gap-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 md:grid-cols-[220px_minmax(0,1fr)]" data-attr="2fa-backup-codes-box">
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-[var(--accent-primary)]">2FA TOTP đã kích hoạt</div>
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">Lưu 8 mã khôi phục ở nơi an toàn. Mỗi mã chỉ dùng một lần khi mất điện thoại.</p>
              </div>
              <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary)]">
                <Check className="h-3 w-3" /> Đã bảo vệ
              </span>
            </div>
            <div className="space-y-3">
              <div className="text-xs font-bold text-[var(--text-primary)]">Mã khôi phục (8 mã dự phòng):</div>
              <div className="font-mono-num grid grid-cols-2 gap-2">
                {backupCodes.map((c, i) => (
                  <div key={c} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span className="mr-1.5 text-[var(--text-muted)]">{i + 1}.</span>{c}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <LuxuryButton variant="secondary" size="sm" onClick={() => { void navigator.clipboard?.writeText(backupCodes.join('\n')); setCopiedCodes(true); window.setTimeout(() => setCopiedCodes(false), 1800); }} leftIcon={copiedCodes ? <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" /> : <Copy className="h-3.5 w-3.5" />}>
                  {copiedCodes ? 'Đã chép' : 'Sao chép'}
                </LuxuryButton>
                <LuxuryButton variant="primary" size="sm" onClick={handleDownloadBackupTxt} leftIcon={<Download className="h-3.5 w-3.5" />}>Tải .txt</LuxuryButton>
              </div>
            </div>
          </div>
        )}

        {status?.twoFactorEnabled && (
          <form onSubmit={(e) => void handleDisable2fa(e)} className="flex w-full flex-col gap-2 border-t border-[var(--border-hairline)] pt-3 sm:flex-row sm:flex-wrap sm:items-center">
            <input type="text" maxLength={12} value={disableCode} onChange={(e) => setDisableCode(e.target.value)} placeholder="Mã 6 số / dự phòng để tắt" className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs sm:w-48" />
            <HintLine text={disableCode ? twoFactorHint(disableCode) : 'Nhập mã 6 chữ số hoặc mã dự phòng để tắt 2FA.'} />
            <LuxuryButton type="submit" variant="danger" size="md" loading={busy} disabled={!isValidTwoFactorInput(disableCode)} data-attr="2fa-disable-btn" className="min-h-[42px] w-full sm:w-auto">Tắt 2FA</LuxuryButton>
          </form>
        )}
      </BentoCard>

      {/* Active Sessions */}
      <BentoCard hoverable={false} className="space-y-4 !border-[var(--border-hairline)] !bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Laptop className="h-5 w-5 text-[var(--text-primary)]" strokeWidth={1.6} />
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">Phiên đăng nhập hoạt động</h2>
              <p className="text-xs text-[var(--text-muted)]">Các thiết bị hiện đang đăng nhập vào tài khoản của bạn · v{status?.sessionVersion ?? 1}</p>
            </div>
          </div>
          <LuxuryButton variant="secondary" size="sm" loading={busy} data-attr="revoke-other-sessions" onClick={() => void handleRevokeOthers()} leftIcon={<LogOut className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}>
            Đăng xuất tất cả thiết bị khác
          </LuxuryButton>
        </div>
        <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60">
          {(status?.sessions ?? []).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
              <div className="flex min-w-0 items-center gap-3">
                {/iphone|ipad|android|mobile/i.test(s.browserInfo) ? <Smartphone className="h-4 w-4 shrink-0 text-[var(--text-primary)]" /> : <Laptop className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />}
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--text-primary)]">{s.browserInfo}</div>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)]">Hoạt động: {new Date(s.lastSeenAt).toLocaleString('vi-VN')}</div>
                </div>
              </div>
              {s.isCurrent && (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" /> Đang hoạt động
                </span>
              )}
            </div>
          ))}
        </div>
      </BentoCard>

      <BentoCard hoverable={false} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Bell className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.8} />
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">Email thông báo cập nhật phiên bản</h3>
            <p className="text-xs text-[var(--text-muted)]">Nhận bản tin tóm tắt khi Pixel Planner phát hành tính năng mới.</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={releaseEmailsOptIn}
          data-attr="security-release-email-toggle"
          onClick={() => void handleToggleReleaseEmail()}
          className={`inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
            releaseEmailsOptIn ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]'
          }`}
        >
          <span className={`h-5 w-5 rounded-full bg-white shadow-2xs transition-transform ${releaseEmailsOptIn ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </BentoCard>

      {/* Membership & Billing History Entry */}
      <BentoCard hoverable={false} className="flex flex-wrap items-center justify-between gap-3 !border-[var(--border-hairline)] !bg-[var(--bg-surface)]">
        <div className="flex items-center gap-2.5">
          <CreditCard className="h-5 w-5 text-[#C85A28]" strokeWidth={1.75} />
          <div>
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">Gói thành viên & Hóa đơn</h2>
            <p className="text-xs text-[var(--text-muted)]">Quản lý chu kỳ tháng/năm, ưu đãi sinh viên và hóa đơn điện tử</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LuxuryButton
            variant="secondary"
            size="sm"
            data-attr="settings-billing-history-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('pp:open-billing-history'))}
            leftIcon={<Receipt className="h-3.5 w-3.5 text-[#C85A28]" />}
          >
            Lịch sử thanh toán
          </LuxuryButton>
          <LuxuryButton
            variant="primary"
            size="sm"
            data-attr="settings-manage-plan-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('pp:open-upgrade-modal'))}
          >
            Quản lý gói
          </LuxuryButton>
        </div>
      </BentoCard>

      {/* Danger Zone — adaptive light/dark rose surface (no glare in Obsidian Dark) */}
      <BentoCard
        hoverable={false}
        data-attr="security-danger-zone"
        className="danger-zone-surface space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="danger-zone-title h-5 w-5" strokeWidth={1.7} />
          <div>
            <h2 className="danger-zone-title font-display text-base font-bold">Vùng nguy hiểm</h2>
            <p className="danger-zone-subtitle text-xs">Các hành động này không thể hoàn tác. Hãy cân nhắc kỹ trước khi thực hiện.</p>
          </div>
        </div>
        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          {!resetConfirmOpen ? (
            <LuxuryButton variant="danger" dangerProminent size="md" onClick={() => setResetConfirmOpen(true)} className="min-h-[42px] w-full sm:w-auto" leftIcon={<RotateCcw className="h-4 w-4" />}>Đặt lại dữ liệu công việc</LuxuryButton>
          ) : (
            <div className="danger-zone-surface flex flex-wrap items-center gap-2 rounded-xl border p-2.5">
              <span className="danger-zone-title text-xs font-semibold">Xóa toàn bộ Tasks &amp; Chat?</span>
              <LuxuryButton variant="danger" dangerProminent size="sm" loading={busy} onClick={() => void handleResetWorkspace()}>Xác nhận</LuxuryButton>
              <LuxuryButton variant="ghost" size="sm" onClick={() => setResetConfirmOpen(false)}>Hủy</LuxuryButton>
            </div>
          )}
          <LuxuryButton variant="danger" dangerProminent size="md" data-attr="open-delete-account-modal" onClick={() => setDeleteModalOpen(true)} className="min-h-[42px] w-full sm:w-auto" leftIcon={<Trash2 className="h-4 w-4" />}>Xóa vĩnh viễn tài khoản</LuxuryButton>
        </div>
      </BentoCard>

      <BottomSheetModal open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Xóa vĩnh viễn tài khoản" subtitle="Hành động này không thể hoàn tác">
        <form onSubmit={(e) => void handleDeleteAccount(e)} className="space-y-3 text-xs">
          <div className="danger-zone-surface flex items-start gap-2 rounded-xl border p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Toàn bộ Tasks, Chat, Chỉ mục RAG, Thiết lập &amp; Tài khoản Firebase sẽ bị xóa vĩnh viễn.</span>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[var(--text-secondary)]">Gõ <code className="font-mono-num font-bold">XOA TAI KHOAN</code>{user?.email ? ` hoặc ${user.email}` : ''}:</label>
            <input type="text" required value={deletePhrase} onChange={(e) => setDeletePhrase(e.target.value)} data-attr="delete-account-confirm-input" placeholder="XOA TAI KHOAN" className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs" />
          </div>
          {status?.twoFactorEnabled && (
            <>
            <input type="text" required maxLength={12} value={delete2faCode} onChange={(e) => setDelete2faCode(e.target.value)} data-attr="delete-account-2fa-input" placeholder="Mã 2FA 6 số xác nhận" className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs" />
            <HintLine text={twoFactorHint(delete2faCode)} />
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <LuxuryButton variant="ghost" size="md" onClick={() => setDeleteModalOpen(false)}>Hủy</LuxuryButton>
            <LuxuryButton type="submit" variant="danger" dangerProminent size="md" loading={busy} disabled={deletePhrase.trim().length < 3 || Boolean(status?.twoFactorEnabled && !isValidTwoFactorInput(delete2faCode))} data-attr="confirm-delete-account-btn">Xóa vĩnh viễn</LuxuryButton>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
