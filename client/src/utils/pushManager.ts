import { apiFetch } from '../lib/api';
import { detectElectronEnv } from '../hooks/useAppVersionCheck';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectDeviceType(): string {
  const ua = navigator.userAgent;
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  if (isIOS) return isStandalone ? 'iPhone PWA' : 'iPhone Safari';
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/Edg\//i.test(ua)) return 'Desktop Edge';
  if (/Chrome\//i.test(ua)) return 'Desktop Chrome';
  if (/Firefox\//i.test(ua)) return 'Desktop Firefox';
  if (/Safari\//i.test(ua)) return 'Desktop Safari';
  return 'Desktop';
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  if (detectElectronEnv()) {
    // Never pin or run Service Workers inside Electron (.exe); purge any stale SW/CacheStorage in %APPDATA%.
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => false)));
      }
    } catch { /* ignore cleanup failure */ }
    return null;
  }
  try {
    const swUrl = import.meta.env.DEV ? '/dev-sw.js?dev-sw' : '/sw.js';
    const reg = await navigator.serviceWorker.register(swUrl, {
      type: import.meta.env.DEV ? 'module' : 'classic',
    });
    void reg.update().catch(() => {});
    return reg;
  } catch (err) {
    console.warn('[sw] Registration skipped:', err);
    return null;
  }
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
    ]);
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function showLocalBrowserNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1000)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png?v=4',
          badge: '/icons/icon-192.png?v=4',
          tag: 'pixel-planner-nudge',
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icons/icon-192.png?v=4' });
  } catch {
    // Ignore restricted Notification constructor on iOS Safari outside standalone
  }
}

export async function subscribeToPush(): Promise<PushSubscription> {
  if (!isPushSupported()) {
    throw new Error('Trình duyệt không hỗ trợ Push Notification.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Bạn chưa cấp quyền hiển thị thông báo.');
  }

  const reg =
    (await registerServiceWorker()) ?? (await navigator.serviceWorker.ready);

  const keyRes = await apiFetch('/api/push/vapid-public-key');
  if (!keyRes.ok) throw new Error('Không lấy được VAPID public key.');
  const { publicKey } = (await keyRes.json()) as { publicKey: string };

  const subscription = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  });

  const json = subscription.toJSON();
  const res = await apiFetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: subscription.endpoint,
      keys: {
        p256dh: json.keys?.p256dh ?? '',
        auth: json.keys?.auth ?? '',
      },
      deviceType: detectDeviceType(),
    }),
  });

  if (!res.ok) throw new Error('Không thể lưu đăng ký thông báo lên server.');
  return subscription;
}

export async function unsubscribeFromPush(): Promise<void> {
  const sub = await getCurrentPushSubscription();
  if (!sub) return;
  await apiFetch('/api/push/unsubscribe', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });
  await sub.unsubscribe();
}

export async function sendTestPushNotification(): Promise<{ sent?: number; title?: string; body?: string }> {
  const res = await apiFetch('/api/push/test', { method: 'POST' });
  if (!res.ok) throw new Error('Gửi thông báo thử thất bại.');
  const data = (await res.json().catch(() => ({}))) as { sent?: number; title?: string; body?: string };
  if (data.title && data.body) {
    void showLocalBrowserNotification(data.title, data.body);
  }
  return data;
}
