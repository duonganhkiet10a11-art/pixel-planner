import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export const isElectronApp =
  typeof window !== 'undefined' &&
  (Boolean((window as unknown as { electronAPI?: unknown }).electronAPI) ||
    Boolean((window as unknown as { pixelDesktop?: { isDesktop?: boolean } }).pixelDesktop?.isDesktop) ||
    /Electron/i.test(navigator.userAgent));

export interface VersionManifest {
  version: string;
  buildId?: string;
  buildTime: string;
  releaseDate?: string;
  highlights?: string[] | Record<'vi' | 'en' | 'ja', string[]>;
  source?: 'web' | 'desktop' | 'capacitor';
}

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const JUST_UPDATED_KEY = 'pixel_planner_just_updated';
const SEEN_VERSION_KEY = 'lastSeenAppVersion';
const REMOTE_WEB_VERSION_URL = 'https://pixel-planner-153.web.app/version.json';

interface DesktopBridgeOta {
  isDesktop?: boolean;
  installUpdate?: () => Promise<unknown>;
  restartToUpdate?: () => Promise<unknown>;
  onUpdateStatus?: (cb: (p: { status: string; version?: string }) => void) => () => void;
}

/** Zero-Reinstall OTA watcher strictly scoped to Windows Electron desktop (.exe). */
export function useAppVersionCheck() {
  const [pendingUpdate, setPendingUpdate] = useState<VersionManifest | null>(null);
  const [justUpdatedVersion, setJustUpdatedVersion] = useState<string | null>(() => {
    if (!isElectronApp || typeof window === 'undefined') return null;
    try {
      const flagged = window.localStorage.getItem(JUST_UPDATED_KEY);
      if (flagged) {
        window.localStorage.removeItem(JUST_UPDATED_KEY);
        window.localStorage.setItem(SEEN_VERSION_KEY, __APP_VERSION__);
        return flagged;
      }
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

  // Automatically open WhatsNewModal on boot right after an Electron OTA update completes
  useEffect(() => {
    if (!isElectronApp || !justUpdatedVersion) return undefined;
    const openTimer = window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('pp:open-whats-new'));
    }, 650);
    const clearToastTimer = window.setTimeout(() => setJustUpdatedVersion(null), 8000);
    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(clearToastTimer);
    };
  }, [justUpdatedVersion]);

  const applyUpdateNow = useCallback(async () => {
    if (!isElectronApp) return;
    const targetVersion = pendingUpdate?.version || __APP_VERSION__;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(JUST_UPDATED_KEY, targetVersion);
      } catch { /* noop */ }

      if ('caches' in window) {
        try {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        } catch { /* noop */ }
      }
    }

    const desktopApi = (window as unknown as { pixelDesktop?: DesktopBridgeOta }).pixelDesktop;
    if (desktopApi?.isDesktop && desktopApi.restartToUpdate) {
      await desktopApi.restartToUpdate();
      return;
    }
    if (pendingUpdate?.source === 'desktop' && desktopApi?.installUpdate) {
      await desktopApi.installUpdate();
      return;
    }
    window.location.reload();
  }, [pendingUpdate]);

  const checkForUpdate = useCallback(async () => {
    if (!isElectronApp) return;
    try {
      const desktopApi = (window as unknown as { pixelDesktop?: DesktopBridgeOta }).pixelDesktop;
      const useRemote = Capacitor.isNativePlatform() || Boolean(desktopApi?.isDesktop);
      const targetUrl = useRemote
        ? `${REMOTE_WEB_VERSION_URL}?t=${Date.now()}`
        : `/version.json?t=${Date.now()}`;
      const res = await fetch(targetUrl, { cache: 'no-store' });
      if (!res.ok) return;
      const manifest = (await res.json()) as VersionManifest;
      if (!manifest?.version) return;

      const incomingBuild = manifest.buildId || manifest.buildTime;
      const isNewer = manifest.version !== __APP_VERSION__ || (Boolean(incomingBuild) && incomingBuild !== __BUILD_TIME__);
      if (!isNewer) return;

      const source: VersionManifest['source'] = desktopApi?.isDesktop
        ? 'desktop'
        : Capacitor.isNativePlatform()
          ? 'capacitor'
          : 'web';
      setPendingUpdate({ ...manifest, source });
    } catch {
      /* offline or unreachable; ignore quietly */
    }
  }, []);

  useEffect(() => {
    if (!isElectronApp) return undefined;
    const bootTimer = window.setTimeout(() => void checkForUpdate(), 1500);
    const timer = window.setInterval(() => void checkForUpdate(), CHECK_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    };
    const onFocus = () => void checkForUpdate();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onFocus);

    const desktopApi = (window as unknown as { pixelDesktop?: DesktopBridgeOta }).pixelDesktop;
    const unsubDesktop = desktopApi?.onUpdateStatus?.((payload) => {
      if (payload.status === 'downloaded') {
        setPendingUpdate({
          version: payload.version || __APP_VERSION__,
          buildTime: new Date().toISOString(),
          source: 'desktop',
        });
      }
    });

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onFocus);
      unsubDesktop?.();
    };
  }, [checkForUpdate]);

  return {
    hasUpdate: isElectronApp && Boolean(pendingUpdate),
    isElectronApp,
    pendingUpdate: isElectronApp ? pendingUpdate : null,
    justUpdatedVersion: isElectronApp ? justUpdatedVersion : null,
    applyUpdateNow: () => void applyUpdateNow(),
    dismissUpdate: () => setPendingUpdate(null),
    dismissUpdatedToast: () => setJustUpdatedVersion(null),
    checkNow: checkForUpdate,
  };
}
