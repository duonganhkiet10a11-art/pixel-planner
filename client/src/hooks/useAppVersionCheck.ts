import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export interface VersionManifest {
  version: string;
  buildTime: string;
  highlights?: string[];
  source?: 'web' | 'desktop' | 'capacitor';
}

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const JUST_UPDATED_KEY = 'pp_just_updated_version_v1';
const SEEN_VERSION_KEY = 'pp_seen_app_version_v1';
const REMOTE_WEB_VERSION_URL = 'https://pixel-planner-153.web.app/version.json';

function isUserIdle(): boolean {
  if (typeof document === 'undefined') return true;
  const active = document.activeElement;
  const tag = active?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (active as HTMLElement | null)?.isContentEditable === true;
  const modalOpen = Boolean(document.querySelector('[role="dialog"]'));
  return !typing && !modalOpen;
}

/** Multi-platform update watcher across Web/PWA, Capacitor mobile, and Electron desktop. */
export function useAppVersionCheck() {
  const [pendingUpdate, setPendingUpdate] = useState<VersionManifest | null>(null);
  const [justUpdatedVersion, setJustUpdatedVersion] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const v = window.sessionStorage.getItem(JUST_UPDATED_KEY);
    if (v) {
      window.sessionStorage.removeItem(JUST_UPDATED_KEY);
      return v;
    }
    try {
      const seen = window.localStorage.getItem(SEEN_VERSION_KEY);
      if (seen !== __APP_VERSION__) {
        window.localStorage.setItem(SEEN_VERSION_KEY, __APP_VERSION__);
        return __APP_VERSION__;
      }
    } catch {
      // noop
    }
    return null;
  });

  const applyUpdateNow = useCallback(() => {
    const desktopApi = (window as unknown as { pixelDesktop?: { installUpdate?: () => void } }).pixelDesktop;
    if (pendingUpdate?.source === 'desktop' && desktopApi?.installUpdate) {
      desktopApi.installUpdate();
      return;
    }
    if (pendingUpdate?.version && typeof window !== 'undefined') {
      window.sessionStorage.setItem(JUST_UPDATED_KEY, pendingUpdate.version);
    }
    window.location.reload();
  }, [pendingUpdate]);

  const checkForUpdate = useCallback(async () => {
    try {
      const targetUrl = Capacitor.isNativePlatform()
        ? `${REMOTE_WEB_VERSION_URL}?t=${Date.now()}`
        : `/version.json?t=${Date.now()}`;
      const res = await fetch(targetUrl, { cache: 'no-store' });
      if (!res.ok) return;
      const manifest = (await res.json()) as VersionManifest;
      if (!manifest?.version) return;

      const isNewer = manifest.version !== __APP_VERSION__ || (Boolean(manifest.buildTime) && manifest.buildTime !== __BUILD_TIME__);
      if (!isNewer) return;

      const source: VersionManifest['source'] = Capacitor.isNativePlatform() ? 'capacitor' : 'web';
      if (source === 'web' && isUserIdle() && navigator.onLine) {
        window.sessionStorage.setItem(JUST_UPDATED_KEY, manifest.version);
        window.location.reload();
        return;
      }
      setPendingUpdate({ ...manifest, source });
    } catch {
      /* offline or unreachable; ignore quietly */
    }
  }, []);

  useEffect(() => {
    const bootTimer = window.setTimeout(() => void checkForUpdate(), 1200);
    const timer = window.setInterval(() => void checkForUpdate(), CHECK_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    };
    const onFocus = () => void checkForUpdate();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onFocus);

    const onSwController = () => {
      if (isUserIdle()) {
        window.sessionStorage.setItem(JUST_UPDATED_KEY, __APP_VERSION__);
        window.location.reload();
      } else {
        setPendingUpdate({
          version: __APP_VERSION__,
          buildTime: new Date().toISOString(),
          highlights: ['Đã tải xong bản nâng cấp mới trong nền'],
          source: 'web',
        });
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onSwController);
    }

    const desktopApi = (window as unknown as {
      pixelDesktop?: { onUpdateStatus?: (cb: (p: { status: string; version?: string }) => void) => () => void };
    }).pixelDesktop;
    const unsubDesktop = desktopApi?.onUpdateStatus?.((payload) => {
      if (payload.status === 'downloaded') {
        setPendingUpdate({
          version: payload.version || 'mới',
          buildTime: new Date().toISOString(),
          highlights: ['Bản cập nhật mới đã sẵn sàng — Khởi động lại để áp dụng'],
          source: 'desktop',
        });
      }
    });

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onFocus);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onSwController);
      }
      unsubDesktop?.();
    };
  }, [checkForUpdate]);

  useEffect(() => {
    if (!justUpdatedVersion) return;
    const t = window.setTimeout(() => setJustUpdatedVersion(null), 7000);
    return () => window.clearTimeout(t);
  }, [justUpdatedVersion]);

  return {
    pendingUpdate,
    justUpdatedVersion,
    applyUpdateNow,
    dismissUpdate: () => setPendingUpdate(null),
    dismissUpdatedToast: () => setJustUpdatedVersion(null),
    checkNow: checkForUpdate,
  };
}
