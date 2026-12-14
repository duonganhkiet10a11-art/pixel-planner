import { useEffect, useState } from 'react';
import { Bell, Globe, HardDrive, Rocket, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext';
import type { Task } from '../../types/models';
import {
  getCurrentPushSubscription,
  isPushSupported,
  sendTestPushNotification,
  subscribeToPush,
} from '../../utils/pushManager';
import type { DesktopToolModalTab } from './DesktopNavRail';
import { DiskOrganizerPanel } from './DiskOrganizerPanel';
import { WebAuditorPanel } from './WebAuditorPanel';
import { LuxuryButton, ShimmerButton } from '../ui';

interface WorkspaceToolsModalProps {
  activeTab: DesktopToolModalTab;
  tasks: Task[];
  canWebScan?: boolean;
  onClose: () => void;
  onChangeTab: (tab: Exclude<DesktopToolModalTab, null>) => void;
  onSendAuditPrompt: (prompt: string) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onTriggerInAppTestNudge: (title: string, body: string) => void;
}

export function WorkspaceToolsModal({
  activeTab,
  tasks,
  canWebScan = true,
  onClose,
  onChangeTab,
  onSendAuditPrompt,
  onDeleteTask,
  onTriggerInAppTestNudge,
}: WorkspaceToolsModalProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);

  useEffect(() => {
    if (!activeTab) return;
    setStatusMsg(null);
    if (activeTab === 'notifications') {
      void getCurrentPushSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  const handleEnableDevicePush = async () => {
    if (busy) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await subscribeToPush();
      setPushSubscribed(true);
      setStatusMsg('Đã bật thông báo đẩy trên thiết bị này!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Vui lòng cấp quyền thông báo cho trình duyệt.');
    } finally {
      setBusy(false);
    }
  };

  const handleTestNotification = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await sendTestPushNotification().catch(() => null);
      const title = res?.title || 'Pixel Planner · Nhắc nhịp làm việc';
      const body = res?.body || 'Thông báo thử nghiệm đã kích hoạt thành công — giữ vững nhịp tập trung nhé!';
      onTriggerInAppTestNudge(title, body);
      setStatusMsg('Đã gửi thử thông báo In-App & Web Push thành công!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[150] flex items-end justify-center bg-black/50 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-testid="workspace-tools-modal"
        className="luxury-glass max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'disk', label: t.workspace.tools.tabDisk, Icon: HardDrive },
                { id: 'audit', label: t.workspace.tools.tabAudit, Icon: Globe },
                { id: 'notifications', label: t.workspace.tools.tabNotifications, Icon: Bell },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors ${
                  activeTab === id
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-canvas)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeTab === 'disk' && <DiskOrganizerPanel tasks={tasks} onDeleteTask={onDeleteTask} />}

        {activeTab === 'audit' && <WebAuditorPanel canWebScan={canWebScan} onSendAuditPrompt={onSendAuditPrompt} onClose={onClose} />}

        {activeTab === 'notifications' && (
          <div className="space-y-4 text-xs">
            <p className="text-[var(--text-muted)]">
              Kích hoạt thông báo nhắc giờ làm việc, nghỉ giữa ca và lời khích lệ theo nhịp sinh học (hỗ trợ cả Ca Đêm).
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <LuxuryButton
                variant="secondary"
                size="md"
                disabled={busy || !isPushSupported()}
                onClick={() => void handleEnableDevicePush()}
                data-attr="modal-enable-push-btn"
                className="flex-1"
                leftIcon={<Bell className="h-4 w-4 text-[var(--accent-primary)]" />}
              >
                {pushSubscribed ? 'Đã bật trên thiết bị' : 'Bật thông báo trên thiết bị'}
              </LuxuryButton>
              <ShimmerButton
                type="button"
                disabled={busy}
                onClick={() => void handleTestNotification()}
                data-attr="modal-test-push-btn"
                className="flex-1 py-2.5 text-xs"
              >
                <Rocket className="h-4 w-4" />
                <span>Gửi thử thông báo ngay</span>
              </ShimmerButton>
            </div>
            {statusMsg && (
              <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary)]">
                {statusMsg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
