import { useState } from 'react';
import { CheckCircle2, FolderOpen, HardDrive, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type { Task } from '../../types/models';
import {
  buildSampleDryRunPlan,
  executeDiskOrganizePlan,
  isDiskApiSupported,
  pickAndScanDiskFolder,
  undoDiskOrganizePlan,
  type DiskDryRunPlan,
  type DiskUndoEntry,
} from '../../utils/diskOrganizer';
import { clearOfflineTasksCache } from '../../utils/offlineTaskStore';
import { LuxuryButton, ShimmerButton } from '../ui';

export function DiskOrganizerPanel({
  tasks,
  onDeleteTask,
}: {
  tasks: Task[];
  onDeleteTask: (id: string) => Promise<void>;
}) {
  const [plan, setPlan] = useState<DiskDryRunPlan | null>(null);
  const [undoLog, setUndoLog] = useState<DiskUndoEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const completedTasks = tasks.filter((t) => t.isCompleted);

  const handlePickFolder = async () => {
    setBusy(true);
    setMsg(null);
    setUndoLog(null);
    try {
      const scanned = await pickAndScanDiskFolder();
      setPlan(scanned);
      setMsg(scanned.items.length === 0 ? 'Thư mục trống hoặc đã gọn gàng.' : `Xem trước sơ đồ sắp xếp ${scanned.items.length} tệp (Dry-Run).`);
    } catch (err) {
      if ((err as Error).message !== 'CANCELLED') {
        setMsg(err instanceof Error ? err.message : 'Không thể truy cập thư mục.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSampleDryRun = () => {
    const sample = buildSampleDryRunPlan();
    setPlan(sample);
    setUndoLog(null);
    setMsg(`Đã tạo bản xem trước Dry-Run cho ${sample.items.length} tệp mẫu.`);
  };

  const handleApplyPlan = async () => {
    if (!plan || plan.items.length === 0 || busy) return;
    setBusy(true);
    try {
      const log = await executeDiskOrganizePlan(plan);
      setUndoLog(log);
      setMsg(`Đã phân loại ${log.length} tệp vào thư mục con. Bạn có thể bấm Hoàn tác (Undo) nếu muốn khôi phục.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Không thể di chuyển tệp.');
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (!plan || !undoLog || busy) return;
    setBusy(true);
    try {
      const count = await undoDiskOrganizePlan(plan, undoLog);
      setUndoLog(null);
      setMsg(`Đã hoàn tác (Undo) khôi phục ${count} tệp về vị trí ban đầu.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCleanCompleted = async () => {
    if (completedTasks.length === 0 || busy) return;
    setBusy(true);
    try {
      await Promise.all(completedTasks.map((t) => onDeleteTask(t.id)));
      setMsg(`Đã dọn sạch ${completedTasks.length} công việc đã hoàn thành.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs" data-testid="disk-organizer-panel">
      {/* Quick Workspace Hygiene */}
      <div className="grid grid-cols-2 gap-2.5">
        <LuxuryButton
          variant="secondary"
          size="sm"
          disabled={busy || completedTasks.length === 0}
          onClick={() => void handleCleanCompleted()}
          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
        >
          Dọn {completedTasks.length} việc xong
        </LuxuryButton>
        <LuxuryButton
          variant="secondary"
          size="sm"
          onClick={() => { clearOfflineTasksCache(); setMsg('Đã làm mới bộ nhớ đệm cục bộ.'); }}
          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
        >
          Xóa cache cục bộ
        </LuxuryButton>
      </div>

      {/* Folder Picker (1 folder, blocks system dirs) */}
      <div className="space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 p-3.5">
        <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--accent-primary)]">
          DISK ORGANIZER · DRY-RUN &amp; UNDO
        </div>
        <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
          <HardDrive className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>Phân loại thư mục an toàn</span>
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          Chọn đúng 1 thư mục cá nhân (Downloads, Documents, Desktop — tự động chặn thư mục hệ thống) để xem trước sơ đồ phân loại.
        </p>

        <div className="flex flex-wrap gap-2">
          {isDiskApiSupported() ? (
            <LuxuryButton
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => void handlePickFolder()}
              data-attr="disk-pick-folder-btn"
              leftIcon={<FolderOpen className="h-3.5 w-3.5" />}
            >
              Chọn 1 thư mục
            </LuxuryButton>
          ) : (
            <div className="w-full rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Trình duyệt di động chưa hỗ trợ File System Access API để ghi tệp trực tiếp. Hãy mở Pixel Planner trên PC Desktop (Electron/Chrome) hoặc bấm <strong>Xem trước thư mục mẫu</strong> bên dưới để thử sơ đồ phân loại.
            </div>
          )}
          <LuxuryButton
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={handleSampleDryRun}
            data-attr="disk-sample-dryrun-btn"
            leftIcon={<Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
          >
            Xem trước thư mục mẫu
          </LuxuryButton>
        </div>
      </div>

      {/* Dry-Run Preview Table */}
      {plan && plan.items.length > 0 && (
        <div className="space-y-2.5" data-testid="disk-dryrun-preview">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-primary)]">
            <span>Sơ đồ phân loại: {plan.folderName}</span>
            <span>{plan.items.length} tệp</span>
          </div>
          <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-2xl border border-[var(--border-hairline)] p-2">
            {plan.items.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-2.5 py-1.5">
                <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{item.name}</span>
                <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                  → {item.categoryFolder}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {!undoLog ? (
              <ShimmerButton
                type="button"
                disabled={busy}
                onClick={() => void handleApplyPlan()}
                data-attr="disk-apply-btn"
                className="flex-1 py-2 text-xs"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Thực thi sắp xếp</span>
              </ShimmerButton>
            ) : (
              <LuxuryButton
                variant="secondary"
                size="md"
                disabled={busy}
                onClick={() => void handleUndo()}
                data-attr="disk-undo-btn"
                className="flex-1"
                leftIcon={<RotateCcw className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
              >
                Hoàn tác (Undo {undoLog.length} tệp)
              </LuxuryButton>
            )}
          </div>
        </div>
      )}

      {msg && (
        <div data-testid="disk-status-msg" className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)]">
          {msg}
        </div>
      )}
    </div>
  );
}
