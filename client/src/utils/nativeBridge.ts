import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';

const FOCUS_NOTIF_ID = 7701;

/** Initializes native mobile status bar and desktop tray listeners safely without affecting web browsers. */
export async function initNativeBridge(onTrayAction?: (action: string) => void): Promise<void> {
  if (typeof window !== 'undefined' && (window as unknown as { pixelDesktop?: { onTrayAction?: (cb: (a: string) => void) => () => void } }).pixelDesktop?.onTrayAction && onTrayAction) {
    (window as unknown as { pixelDesktop: { onTrayAction: (cb: (a: string) => void) => () => void } }).pixelDesktop.onTrayAction(onTrayAction);
  }

  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#FAF8F5' });
  } catch {
    /* ignore on unsupported OS */
  }
}

export async function scheduleFocusCompleteNotification(taskTitle: string, minutes: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return;
    }
    await LocalNotifications.cancel({ notifications: [{ id: FOCUS_NOTIF_ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: FOCUS_NOTIF_ID,
          title: 'Hoàn thành phiên Deep Work Focus',
          body: `Tuyệt vời! Bạn vừa hoàn tất ${minutes} phút tập trung cho "${taskTitle}".`,
          schedule: { at: new Date(Date.now() + Math.max(10, minutes * 60) * 1000) },
        },
      ],
    });
  } catch {
    /* ignore on web */
  }
}

export async function cancelFocusNotification(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: FOCUS_NOTIF_ID }] });
  } catch {
    /* ignore */
  }
}
