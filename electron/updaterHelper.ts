import type { ElectronWindowBasic } from './trayHelper';

interface AutoUpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on: (event: string, listener: (info?: { version?: string }) => void) => void;
  checkForUpdatesAndNotify: () => Promise<unknown>;
  quitAndInstall: (isSilent?: boolean, isForceRunAfter?: boolean) => void;
}

let downloadedUpdateReady = false;
let downloadedVersion: string | null = null;
let isInstalling = false;
let activeUpdater: AutoUpdaterLike | null = null;
let beforeInstallHook: (() => void) | null = null;
let getWindowRef: (() => ElectronWindowBasic | null) | null = null;

/** Compares two SemVer strings; returns >0 if candidate > current, 0 if equal, <0 otherwise. */
export function compareSemVer(candidate?: string | null, current?: string | null): number {
  const parse = (raw?: string | null): [number, number, number] => {
    const clean = String(raw || '').trim().replace(/^v/i, '').split(/[-+]/)[0] || '0.0.0';
    const [maj = '0', min = '0', pat = '0'] = clean.split('.');
    return [Number(maj) || 0, Number(min) || 0, Number(pat) || 0];
  };
  const a = parse(candidate);
  const b = parse(current);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

export function isDownloadedUpdateReady(): boolean {
  return downloadedUpdateReady;
}

export function isUpdateInstalling(): boolean {
  return isInstalling;
}

export function triggerDownloadedInstall(onCleanup?: () => void): boolean {
  if (isInstalling) return true;
  if (!downloadedUpdateReady || !activeUpdater) return false;
  isInstalling = true;
  getWindowRef?.()?.webContents.send('pixel:update-status', {
    status: 'installing',
    version: downloadedVersion ?? undefined,
  });
  beforeInstallHook?.();
  onCleanup?.();
  const updater = activeUpdater;
  setTimeout(() => {
    try {
      updater.quitAndInstall(false, true);
    } catch {
      isInstalling = false;
    }
  }, 150);
  return true;
}

/** Wires electron-updater to GitHub Releases with strict SemVer guard and safe quitAndInstall(false, true). */
export function initDesktopAutoUpdater(
  isPackaged: boolean,
  currentVersion: string,
  getOfflineLock: () => boolean,
  getWin: () => ElectronWindowBasic | null,
  ipcMain: { handle: (channel: string, listener: () => unknown) => void },
  onBeforeInstall: () => void,
  onCleanupBeforeRestart?: () => void
): void {
  beforeInstallHook = onBeforeInstall;
  getWindowRef = getWin;
  if (!isPackaged) {
    ipcMain.handle('app-update:install', () => ({ ok: false, reason: 'dev-mode' }));
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { autoUpdater } = require('electron-updater') as { autoUpdater: AutoUpdaterLike };
    activeUpdater = autoUpdater;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('update-available', (info) => {
      if (!info?.version || compareSemVer(info.version, currentVersion) <= 0) return;
      getWin()?.webContents.send('pixel:update-status', { status: 'available', version: info.version });
    });

    autoUpdater.on('update-downloaded', (info) => {
      if (!info?.version || compareSemVer(info.version, currentVersion) <= 0) {
        downloadedUpdateReady = false;
        downloadedVersion = null;
        return;
      }
      downloadedUpdateReady = true;
      downloadedVersion = info.version;
      getWin()?.webContents.send('pixel:update-status', { status: 'downloaded', version: info.version });
    });

    ipcMain.handle('app-update:install', () => {
      if (triggerDownloadedInstall(onCleanupBeforeRestart)) return { ok: true };
      return { ok: false };
    });

    if (!getOfflineLock()) {
      void autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }
  } catch {
    ipcMain.handle('app-update:install', () => ({ ok: false }));
  }
}
