import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Copy, Download, KeyRound, Laptop, LogOut, RotateCcw, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { deleteUser } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { apiFetch } from '../../lib/api';
import type { AccountSecurityStatus } from '../../types/models';
import { BentoCard, BottomSheetModal, LuxuryButton } from '../ui';

export function SecurityAccountTab({ onSyncAll, onAccountDeleted }: { onSyncAll: () => Promise<void>; onAccountDeleted: () => void }) {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState<AccountSecurityStatus | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [delete2faCode, setDelete2faCode] = useState('');

  const loadStatus = useCallback(async () => {
    const res = await apiFetch('/api/account/status');
    if (res.ok) setStatus((await res.json()) as AccountSecurityStatus);
  }, []);

  useEffect(() => { void loadStatus(); }, [loadStatus]);

  const handleStartSetup = async () => {
    setBusy(true); setErrMsg(null); setMsg(null);
    try {
      const res = await apiFetch('/api/account/2fa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: user?.email || 'Pixel Planner Workspace' }),
      });
      const data = (await res.json()) as { qrSvg?: string; manualKey?: string };
      if (!res.ok || !data.qrSvg) throw new Error('Không khởi tạo được QR 2FA.');
      setQrSvg(data.qrSvg);
      setManualKey(data.manualKey || null);
      setBackupCodes(null);
    } catch (e) { setErrMsg(e instanceof Error ? e.message : 'Lỗi thiết lập 2FA.'); }
    finally { setBusy(false); }
  };

  const handleEnable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrMsg(null); setMsg(null);
    try {
      const res = await apiFetch('/api/account/2fa/enable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      const data = (await res.json()) as { enabled?: boolean; backupCodes?: string[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Mã 6 số chưa đúng.');
      setBackupCodes(data.backupCodes ?? []);
      setQrSvg(null); setManualKey(null); setTotpCode('');
      setMsg('Đã bật bảo mật 2 lớp (2FA)! Hãy lưu lại 8 mã dự phòng bên dưới.');
      await loadStatus();
    } catch (e) { setErrMsg(e instanceof Error ? e.message : 'Không kích hoạt được 2FA.'); }
    finally { setBusy(false); }
  };

  const handleDisable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrMsg(null); setMsg(null);
    try {
      const res = await apiFetch('/api/account/2fa/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: disableCode.trim() }),
      });
      const data = (await res.json()) as { disabled?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || 'Mã xác thực không đúng.');
      setDisableCode(''); setBackupCodes(null);
      setMsg('Đã tắt bảo mật 2 lớp (2FA).');
      await loadStatus();
    } catch (e) { setErrMsg(e instanceof Error ? e.message : 'Không tắt được 2FA.'); }
    finally { setBusy(false); }
  };

  const handleDownloadBackupTxt = () => {
    if (!backupCodes?.length) return;
    const blob = new Blob([`PIXEL PLANNER - MA DU PHONG 2FA\n\n${backupCodes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'pixel-planner-2fa-backup-codes.txt';
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const handleRevokeOthers = async () => {
    setBusy(true); setErrMsg(null);
    try {
      const res = await apiFetch('/api/account/sessions/revoke-others', { method: 'POST' });
      if (res.ok) {
        setStatus((await res.json()) as AccountSecurityStatus);
        setMsg('Đã đăng xuất khỏi tất cả thiết bị khác.');
      }
    } finally { setBusy(false); }
  };

  const handleResetWorkspace = async () => {
    setBusy(true); setErrMsg(null);
    try {
      const res = await apiFetch('/api/account/reset-workspace', { method: 'POST' });
      if (!res.ok) throw new Error('Không thể đặt lại dữ liệu.');
      await onSyncAll();
      setResetConfirmOpen(false);
      setMsg('Đã xóa sạch Tasks và Lịch sử Chat, giữ nguyên tài khoản.');
    } catch (e) { setErrMsg(e instanceof Error ? e.message : 'Lỗi đặt lại dữ liệu.'); }
    finally { setBusy(false); }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrMsg(null);
    try {
      const res = await apiFetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmText: deletePhrase.trim(), code: delete2faCode.trim() || undefined }),
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || 'Không thể xóa tài khoản.');

      if (user && db) {
        const cols = ['tasks', 'importantDates', 'settings'] as const;
        for (const colName of cols) {
          const snap = await getDocs(collection(db, 'users', user.uid, colName)).catch(() => null);
          if (snap) await Promise.all(snap.docs.map((d) => deleteDoc(doc(db!, 'users', user.uid, colName, d.id)).catch(() => {})));
        }
        await deleteUser(user).catch(async () => { await logout(); });
      }
      window.localStorage.removeItem('pp_guest_entered_v1');
      window.sessionStorage.clear();
      setDeleteModalOpen(false);
      onAccountDeleted();
    } catch (e) { setErrMsg(e instanceof Error ? e.message : 'Xóa tài khoản thất bại.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700">{msg}</div>}
      {errMsg && <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700">{errMsg}</div>}

      {/* 2FA TOTP */}
      <BentoCard hoverable={false} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Bảo Mật 2 Lớp (2FA TOTP)</h2>
              <p className="text-xs text-[var(--text-muted)]">Google Authenticator / Apple Passwords · Mã dự phòng sử dụng 1 lần</p>
            </div>
          </div>
          <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${status?.twoFactorEnabled ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'}`}>
            {status?.twoFactorEnabled ? `Đang bật 2FA · ${status.remainingBackupCodes} mã dự phòng` : 'Chưa bật 2FA'}
          </span>
        </div>

        {!status?.twoFactorEnabled && !qrSvg && (
          <LuxuryButton variant="primary" size="md" loading={busy} data-attr="2fa-start-setup" onClick={() => void handleStartSetup()} leftIcon={<ShieldCheck className="h-4 w-4" />}>
            Kích hoạt bảo mật 2 lớp (QR)
          </LuxuryButton>
        )}

        {qrSvg && (
          <form onSubmit={(e) => void handleEnable2fa(e)} className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-soft)] p-4">
            <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
              <div className="flex justify-center">
                <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`} alt="Mã QR 2FA Pixel Planner" className="h-44 w-44 rounded-xl border border-[var(--border-hairline)] bg-white p-2" />
              </div>
              <div className="min-w-0 space-y-2.5 text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">1. Quét mã QR bằng Google Authenticator hoặc Apple Passwords.</p>
                {manualKey && <div className="font-mono-num break-all rounded-xl border border-[var(--border-hairline)] bg-white px-3 py-2 text-[11px]">Khóa thủ công: {manualKey}</div>}
                <p>2. Nhập mã 6 số để hoàn tất kích hoạt:</p>
                <div className="flex flex-wrap gap-2">
                  <input type="text" inputMode="numeric" maxLength={8} value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="123456" data-attr="2fa-enable-code" className="font-mono-num min-h-[44px] w-36 rounded-xl border border-[var(--border-hairline)] bg-white px-3 text-center text-sm font-bold" />
                  <LuxuryButton type="submit" variant="primary" size="md" loading={busy} data-attr="2fa-confirm-enable">Xác nhận &amp; Bật 2FA</LuxuryButton>
                </div>
              </div>
            </div>
          </form>
        )}

        {backupCodes && backupCodes.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] p-4" data-attr="2fa-backup-codes-box">
            <div className="text-xs font-bold text-[var(--text-primary)]">8 Mã Dự Phòng (lưu nơi an toàn — mỗi mã chỉ dùng 1 lần):</div>
            <div className="font-mono-num grid grid-cols-2 gap-2 sm:grid-cols-4">
              {backupCodes.map((c) => <div key={c} className="rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1.5 text-center text-xs font-semibold">{c}</div>)}
            </div>
            <div className="flex flex-wrap gap-2">
              <LuxuryButton variant="secondary" size="sm" onClick={() => { void navigator.clipboard?.writeText(backupCodes.join('\n')); setCopiedCodes(true); window.setTimeout(() => setCopiedCodes(false), 1800); }} leftIcon={copiedCodes ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}>
                {copiedCodes ? 'Đã chép 8 mã' : 'Chép 8 mã'}
              </LuxuryButton>
              <LuxuryButton variant="secondary" size="sm" onClick={handleDownloadBackupTxt} leftIcon={<Download className="h-3.5 w-3.5" />}>Tải file .txt</LuxuryButton>
            </div>
          </div>
        )}

        {status?.twoFactorEnabled && (
          <form onSubmit={(e) => void handleDisable2fa(e)} className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
            <input type="text" maxLength={12} value={disableCode} onChange={(e) => setDisableCode(e.target.value)} placeholder="Mã 6 số / dự phòng để tắt" className="font-mono-num min-h-[44px] w-48 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs" />
            <LuxuryButton type="submit" variant="danger" size="md" loading={busy} data-attr="2fa-disable-btn">Tắt 2FA</LuxuryButton>
          </form>
        )}
      </BentoCard>

      {/* Active Sessions */}
      <BentoCard hoverable={false} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Laptop className="h-5 w-5 text-[var(--accent-primary)]" strokeWidth={1.6} />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Quản Lý Phiên Đăng Nhập</h2>
              <p className="text-xs text-[var(--text-muted)]">Phiên bản phiên v{status?.sessionVersion ?? 1} · {status?.sessions.length ?? 0} thiết bị hoạt động</p>
            </div>
          </div>
          <LuxuryButton variant="secondary" size="sm" loading={busy} data-attr="revoke-other-sessions" onClick={() => void handleRevokeOthers()} leftIcon={<LogOut className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}>
            Đăng xuất khỏi tất cả thiết bị khác
          </LuxuryButton>
        </div>
        <div className="space-y-2">
          {(status?.sessions ?? []).map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-soft)] px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-primary)]">{s.browserInfo}</div>
                <div className="font-mono-num text-[11px] text-[var(--text-muted)]">Hoạt động gần nhất: {new Date(s.lastSeenAt).toLocaleString('vi-VN')}</div>
              </div>
              {s.isCurrent && <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">Thiết bị này</span>}
            </div>
          ))}
        </div>
      </BentoCard>

      {/* Danger Zone (#FEF2F2 distinct danger surface) */}
      <BentoCard hoverable={false} className="space-y-4 !border-[#FECACA] !bg-[#FEF2F2]">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-5 w-5 text-rose-600" strokeWidth={1.7} />
          <div>
            <h2 className="font-display text-lg font-bold text-rose-700">Vùng Nguy Hiểm (Danger Zone)</h2>
            <p className="text-xs text-rose-700/80">Đặt lại công việc hoặc xóa vĩnh viễn toàn bộ tài khoản &amp; dữ liệu</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {!resetConfirmOpen ? (
            <LuxuryButton variant="danger" dangerProminent size="md" onClick={() => setResetConfirmOpen(true)} leftIcon={<RotateCcw className="h-4 w-4" />}>
              Đặt lại dữ liệu công việc
            </LuxuryButton>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5">
              <span className="text-xs font-semibold text-rose-700">Xóa toàn bộ Tasks &amp; Chat?</span>
              <LuxuryButton variant="danger" dangerProminent size="sm" loading={busy} onClick={() => void handleResetWorkspace()}>Xác nhận đặt lại</LuxuryButton>
              <LuxuryButton variant="ghost" size="sm" onClick={() => setResetConfirmOpen(false)}>Hủy</LuxuryButton>
            </div>
          )}
          <LuxuryButton variant="danger" dangerProminent size="md" data-attr="open-delete-account-modal" onClick={() => setDeleteModalOpen(true)} leftIcon={<Trash2 className="h-4 w-4" />}>
            Xóa vĩnh viễn tài khoản
          </LuxuryButton>
        </div>
      </BentoCard>

      <BottomSheetModal open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Xóa vĩnh viễn tài khoản" subtitle="Hành động này không thể hoàn tác">
        <form onSubmit={(e) => void handleDeleteAccount(e)} className="space-y-3 text-xs">
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Toàn bộ Tasks, Chat, Chỉ mục RAG, Thiết lập &amp; Tài khoản Firebase sẽ bị xóa vĩnh viễn.</span>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[var(--text-secondary)]">Gõ <code className="font-mono-num font-bold">XOA TAI KHOAN</code>{user?.email ? ` hoặc ${user.email}` : ''}:</label>
            <input type="text" required value={deletePhrase} onChange={(e) => setDeletePhrase(e.target.value)} data-attr="delete-account-confirm-input" placeholder="XOA TAI KHOAN" className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs" />
          </div>
          {status?.twoFactorEnabled && (
            <div>
              <label className="mb-1 block font-semibold text-[var(--text-secondary)]">Mã 2FA 6 số xác nhận:</label>
              <input type="text" required maxLength={12} value={delete2faCode} onChange={(e) => setDelete2faCode(e.target.value)} data-attr="delete-account-2fa-input" placeholder="123456" className="font-mono-num min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <LuxuryButton variant="ghost" size="md" onClick={() => setDeleteModalOpen(false)}>Hủy</LuxuryButton>
            <LuxuryButton type="submit" variant="danger" dangerProminent size="md" loading={busy} data-attr="confirm-delete-account-btn">Xóa vĩnh viễn</LuxuryButton>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
