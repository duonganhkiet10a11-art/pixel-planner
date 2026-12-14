import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Database, Download, ShieldCheck, Upload } from 'lucide-react';
import { apiFetch, apiUrl, canAccessProtectedApi } from '../../lib/api';
import { BentoCard, ShimmerButton, SpotlightBadge } from '../ui';
import { SettingsRow } from './SettingsAccordion';

interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

interface BackupRestoreCardProps {
  onRestored: () => Promise<void>;
}

export function BackupRestoreCard({ onRestored }: BackupRestoreCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const loadBackups = async () => {
    if (!canAccessProtectedApi()) return;
    const res = await apiFetch('/api/backup/list');
    if (res.ok) {
      setBackups((await res.json()) as BackupEntry[]);
    }
  };

  useEffect(() => {
    void loadBackups();
  }, []);

  const handleExport = () => {
    window.location.href = apiUrl('/api/backup/export');
    setStatus('Đang tải xuống file sao lưu .json...');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text) as unknown;
      const res = await apiFetch('/api/backup/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json),
      });
      if (!res.ok) throw new Error('File backup không hợp lệ.');
      const result = (await res.json()) as { tasks: number; chatMessages: number };
      await onRestored();
      setStatus(
        `Khôi phục thành công ${result.tasks} công việc & ${result.chatMessages} tin nhắn!`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Lỗi khôi phục dữ liệu.');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSnapshot = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await apiFetch('/api/backup/snapshot', { method: 'POST' });
      if (!res.ok) throw new Error('Không thể tạo snapshot database.');
      const data = (await res.json()) as { filename: string };
      await loadBackups();
      setStatus(`Đã sao lưu nhanh: ${data.filename}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Lỗi backup.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BentoCard hoverable={false} className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="font-display text-base font-bold text-[var(--text-primary)] sm:text-lg">
              Sao Lưu &amp; Khôi Phục Dữ Liệu
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tự động backup SQLite lúc 00:00 mỗi ngày (giữ 14 bản gần nhất)
            </p>
          </div>
        </div>
        <SpotlightBadge tone="accent" className="font-mono-num">
          {backups.length}/14 bản
        </SpotlightBadge>
      </div>

      {/* Export / Import JSON Rows */}
      <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
        <SettingsRow label="Xuất toàn bộ dữ liệu (.json)" description="Tải bản sao đầy đủ Tasks, Hội thoại và Cài đặt cá nhân">
          <ShimmerButton
            type="button"
            variant="primary"
            onClick={handleExport}
            className="min-h-[44px] w-full py-2 text-xs sm:w-auto sm:px-4"
          >
            <Download className="h-4 w-4" />
            Xuất (.json)
          </ShimmerButton>
        </SettingsRow>

        <SettingsRow label="Khôi phục từ tệp sao lưu" description="Nạp lại dữ liệu từ tệp .json đã xuất trước đó">
          <ShimmerButton
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] w-full py-2 text-xs sm:w-auto sm:px-4"
          >
            <Upload className="h-4 w-4" />
            Khôi phục (.json)
          </ShimmerButton>
        </SettingsRow>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportFile(e)}
        className="hidden"
      />

      {/* Server Auto-Backup Snapshots */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 p-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Database className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Bản sao lưu SQLite trên server
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSnapshot()}
            className="tactile-btn tactile-btn-ghost inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-semibold text-[var(--accent-primary)] sm:min-h-[34px]"
          >
            Backup ngay
          </button>
        </div>

        {backups.length === 0 ? (
          <p className="text-[11px] text-[var(--text-muted)]">
            Chưa có bản backup tự động (sẽ tự chạy lúc 00:00 mỗi ngày).
          </p>
        ) : (
          <div
            data-lenis-prevent
            className="max-h-28 space-y-1 overflow-y-auto"
          >
            {backups.map((b) => (
              <div
                key={b.filename}
                className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]"
              >
                <span className="font-mono-num">{b.filename}</span>
                <span className="font-mono-num text-[var(--text-muted)]">
                  {(b.sizeBytes / 1024).toFixed(1)} KB
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {status && (
        <p className="text-xs font-medium text-[var(--accent-primary)]">
          {status}
        </p>
      )}
    </BentoCard>
  );
}
