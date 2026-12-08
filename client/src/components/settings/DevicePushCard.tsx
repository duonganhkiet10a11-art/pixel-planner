import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Bell, Check, Copy, Rocket, Smartphone, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  getCurrentPushSubscription,
  isPushSupported,
  sendTestPushNotification,
  subscribeToPush,
  unsubscribeFromPush,
} from '../../utils/pushManager';
import { BentoCard, ShimmerButton } from '../ui';

interface SubscribedDevice {
  id: string;
  deviceType: string;
  endpointPreview: string;
  createdAt: string;
}

function formatDeviceLabel(rawType: string): string {
  const map: Record<string, string> = {
    iOS_PWA: 'iPhone PWA',
    iOS_Safari: 'iPhone Safari',
    Desktop: 'Desktop Browser',
    Android: 'Android Browser',
    web: 'Trình duyệt Web',
  };
  return map[rawType] ?? rawType;
}

function formatSubscribedDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt);
}

export function DevicePushCard() {
  const [qrUrl, setQrUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const [copied, setCopied] = useState(false);
  const [devices, setDevices] = useState<SubscribedDevice[]>([]);
  const [subscribedHere, setSubscribedHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Ensure QR defaults to live origin (e.g. Tailscale HTTPS or LAN IP)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setQrUrl(window.location.origin);
    }
  }, []);

  const loadDevices = useCallback(async () => {
    const res = await apiFetch('/api/push/subscriptions');
    if (res.ok) {
      setDevices((await res.json()) as SubscribedDevice[]);
    }
  }, []);

  useEffect(() => {
    void loadDevices();
    void getCurrentPushSubscription().then((sub) => {
      setSubscribedHere(Boolean(sub));
    });
  }, [loadDevices]);

  const handleCopyUrl = async () => {
    const target = qrUrl.trim() || window.location.origin;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFeedback('Không thể sao chép tự động, vui lòng copy trực tiếp từ ô URL.');
    }
  };

  const handleToggleThisDevice = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (subscribedHere) {
        await unsubscribeFromPush();
        setSubscribedHere(false);
        setFeedback('Đã tắt thông báo trên thiết bị này.');
      } else {
        await subscribeToPush();
        setSubscribedHere(true);
        setFeedback('Đã đăng ký nhận thông báo trên thiết bị này!');
      }
      await loadDevices();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Thao tác thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await sendTestPushNotification();
      setFeedback('Đã gửi thông báo khích lệ thử nghiệm tới các thiết bị!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Không thể gửi thử.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDevice = async (id: string) => {
    await apiFetch(`/api/push/subscriptions/${id}`, { method: 'DELETE' });
    await loadDevices();
  };

  const resolvedQrValue =
    qrUrl.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  return (
    <BentoCard hoverable={false} className="space-y-5">
      <div className="flex items-center gap-2.5">
        <Smartphone
          className="h-5 w-5 text-[var(--accent-primary)]"
          strokeWidth={1.6}
        />
        <div>
          <div className="editorial-label">Multi-Device Sync &amp; Push</div>
          <h2 className="font-display mt-0.5 text-lg font-bold text-[var(--text-primary)]">
            Kết Nối Thiết Bị &amp; Test Thông Báo
          </h2>
        </div>
      </div>

      {/* QR Code + Editable Origin URL + Quick Copy */}
      <div className="ceramic-surface flex flex-col items-center gap-4 rounded-2xl p-4 sm:flex-row">
        <div className="shrink-0 rounded-2xl bg-white p-3 shadow-sm">
          <QRCodeSVG value={resolvedQrValue} size={112} />
        </div>
        <div className="min-w-0 w-full space-y-2">
          <label className="editorial-label block">
            Đường dẫn mở trên iPhone
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={qrUrl}
              onChange={(e) => setQrUrl(e.target.value)}
              className="font-mono-num min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none sm:min-h-[36px]"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              aria-label="Sao chép đường dẫn"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] sm:min-h-[36px]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.8} />
                  <span>Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Tự động nhận diện địa chỉ hiện tại (Tailscale HTTPS hoặc IP LAN). Bạn có thể chỉnh sửa trực tiếp nếu muốn trỏ sang domain khác.
          </p>
        </div>
      </div>

      {/* Subscribed Devices List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="editorial-label">
            Thiết bị nhận thông báo ({devices.length})
          </span>
          {isPushSupported() && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleThisDevice()}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline sm:min-h-0"
            >
              <Bell className="h-3.5 w-3.5" strokeWidth={1.6} />
              {subscribedHere ? 'Tắt thiết bị này' : 'Bật trên thiết bị này'}
            </button>
          )}
        </div>

        {typeof window !== 'undefined' &&
          /iPhone|iPad|iPod/i.test(window.navigator.userAgent) &&
          !(window.navigator as Navigator & { standalone?: boolean }).standalone && (
            <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Đang mở trên Safari iPhone: Hãy bấm{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                Chia sẻ -&gt; Thêm vào MH chính
              </span>{' '}
              rồi mở App từ màn hình chính để bật thông báo đẩy iOS.
            </p>
          )}

        {devices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] p-4 text-center text-xs text-[var(--text-muted)]">
            Chưa có thiết bị nào đăng ký nhận thông báo đẩy.
          </div>
        ) : (
          <div
            data-lenis-prevent
            className="max-h-44 space-y-2 overflow-y-auto pr-1"
          >
            {devices.map((dev) => (
              <div
                key={dev.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1 truncate">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {formatDeviceLabel(dev.deviceType)}
                  </span>
                  <span className="font-mono-num ml-2 text-[11px] text-[var(--text-muted)]">
                    · {formatSubscribedDate(dev.createdAt)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemoveDevice(dev.id)}
                  aria-label="Xóa thiết bị"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500 sm:h-7 sm:w-7"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Test Push Button */}
      <div className="space-y-2">
        <ShimmerButton
          type="button"
          disabled={busy}
          onClick={() => void handleSendTest()}
          className="w-full py-2.5 text-xs"
        >
          <Rocket className="h-4 w-4" strokeWidth={1.6} />
          Gửi thử thông báo khích lệ ngay
        </ShimmerButton>

        {feedback && (
          <p className="text-center text-xs font-medium text-[var(--accent-primary)]">
            {feedback}
          </p>
        )}
      </div>
    </BentoCard>
  );
}
