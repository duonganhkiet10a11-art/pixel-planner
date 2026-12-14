import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export function detectElectronEnv(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('electron') === '1') {
      window.sessionStorage.setItem('pp_electron_env', '1');
      return true;
    }
    if (window.sessionStorage.getItem('pp_electron_env') === '1') {
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return (
    Boolean((window as unknown as { electronAPI?: unknown }).electronAPI) ||
    Boolean((window as unknown as { pixelDesktop?: { isDesktop?: boolean } }).pixelDesktop?.isDesktop) ||
    /Electron/i.test(navigator.userAgent)
  );
}

export const isElectronApp = detectElectronEnv();

export interface VersionManifest {
  version: string;
  buildId?: string;
  buildTime: string;
  releaseDate?: string;
  highlights?: string[] | Record<'vi' | 'en' | 'ja', string[]>;
  source?: 'web' | 'desktop' | 'capacitor';
}

const CHECK_INTERVAL_MS = 60 * 1000;
const JUST_UPDATED_KEY = 'pp_just_updated_version';
const LEGACY_JUST_UPDATED_KEY = 'pixel_planner_just_updated';
const SEEN_VERSION_KEY = 'lastSeenAppVersion';
const REMOTE_WEB_VERSION_URL = 'https://pixel-planner-153.web.app/version.json';

interface DesktopBridgeOta {
  isDesktop?: boolean;
  installUpdate?: () => Promise<unknown>;
  restartToUpdate?: () => Promise<unknown>;
  restartAndClearCache?: () => Promise<unknown>;
  onUpdateStatus?: (cb: (p: { status: string; version?: string }) => void) => () => void;
}

/** Zero-Reinstall OTA watcher strictly scoped to Windows Electron desktop (.exe). */
export function useAppVersionCheck() {
  const [pendingUpdate, setPendingUpdate] = useState<VersionManifest | null>(null);
  const [checkStatus, setCheckStatus] = useState<'idle' | 'checking' | 'latest' | 'available'>('idle');
  const [justUpdatedVersion, setJustUpdatedVersion] = useState<string | null>(() => {
    if (!isElectronApp || typeof window === 'undefined') return null;
    try {
      const flagged = window.localStorage.getItem(JUST_UPDATED_KEY) || window.localStorage.getItem(LEGACY_JUST_UPDATED_KEY);
      if (flagged) {
        window.localStorage.removeItem(JUST_UPDATED_KEY);
        window.localStorage.removeItem(LEGACY_JUST_UPDATED_KEY);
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

    const winObj = window as unknown as {
      electronAPI?: DesktopBridgeOta;
      pixelDesktop?: DesktopBridgeOta;
    };
    const bridge = winObj.electronAPI || winObj.pixelDesktop;
    if (bridge?.restartAndClearCache) {
      await bridge.restartAndClearCache();
      return;
    }
    if (bridge?.isDesktop && bridge.restartToUpdate) {
      await bridge.restartToUpdate();
      return;
    }
    if (pendingUpdate?.source === 'desktop' && bridge?.installUpdate) {
      await bridge.installUpdate();
      return;
    }
    window.location.reload();
  }, [pendingUpdate]);

  const checkForUpdate = useCallback(async (manual = false) => {
    if (!isElectronApp) return;
    if (manual) setCheckStatus('checking');
    try {
      const isLocalOrigin =
        typeof window !== 'undefined' &&
        /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname) &&
        window.location.protocol.startsWith('http');
      const candidates = isLocalOrigin
        ? [`/version.json?t=${Date.now()}`]
        : [
            `${REMOTE_WEB_VERSION_URL}?t=${Date.now()}`,
            `/version.json?t=${Date.now()}`,
          ];
      let manifest: VersionManifest | null = null;
      for (const candidateUrl of candidates) {
        try {
          const res = await fetch(candidateUrl, { cache: 'no-store' });
          if (res.ok) {
            manifest = (await res.json()) as VersionManifest;
            if (manifest?.version) break;
          }
        } catch {
          // try relative fallback
        }
      }
      if (!manifest?.version) {
        if (manual) setCheckStatus('idle');
        return;
      }

      const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : __BUILD_TIME__;
      const incomingBuild = manifest.buildId || manifest.buildTime;
      const isNewer = manifest.version !== __APP_VERSION__ || (Boolean(incomingBuild) && incomingBuild !== currentBuildId);
      if (!isNewer) {
        if (manual) {
          setCheckStatus('latest');
          window.setTimeout(() => setCheckStatus((prev) => (prev === 'latest' ? 'idle' : prev)), 4000);
        }
        return;
      }

      setCheckStatus('available');
      setPendingUpdate({ ...manifest, source: Capacitor.isNativePlatform() ? 'capacitor' : 'desktop' });
    } catch {
      if (manual) setCheckStatus('idle');
    }
  }, []);

  useEffect(() => {
    if (!isElectronApp) return undefined;
    const bootTimer = window.setTimeout(() => void checkForUpdate(false), 1500);
    const timer = window.setInterval(() => void checkForUpdate(false), CHECK_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === 'visible') void checkForUpdate(false);
    };
    const onFocus = () => void checkForUpdate(false);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onFocus);

    const desktopApi = (window as unknown as { pixelDesktop?: DesktopBridgeOta }).pixelDesktop;
    const unsubDesktop = desktopApi?.onUpdateStatus?.((payload) => {
      if (payload.status === 'downloaded') {
        setCheckStatus('available');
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
    checkStatus,
    pendingUpdate: isElectronApp ? pendingUpdate : null,
    justUpdatedVersion: isElectronApp ? justUpdatedVersion : null,
    applyUpdateNow: () => void applyUpdateNow(),
    dismissUpdate: () => setPendingUpdate(null),
    dismissUpdatedToast: () => setJustUpdatedVersion(null),
    checkNow: () => checkForUpdate(true),
  };
}
