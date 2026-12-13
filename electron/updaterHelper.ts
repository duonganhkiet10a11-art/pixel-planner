import type { ElectronWindowBasic } from './trayHelper';

interface AutoUpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on: (event: string, listener: (info?: { version?: string }) => void) => void;
  checkForUpdatesAndNotify: () => Promise<unknown>;
  quitAndInstall: () => void;
}

let downloadedUpdateReady = false;
let activeUpdater: AutoUpdaterLike | null = null;
let beforeInstallHook: (() => void) | null = null;

export function isDownloadedUpdateReady(): boolean {
  return downloadedUpdateReady;
}

export function triggerDownloadedInstall(): boolean {
  if (!downloadedUpdateReady || !activeUpdater) return false;
  beforeInstallHook?.();
  activeUpdater.quitAndInstall();
  return true;
}

/** Wires electron-updater to GitHub Releases with background download and install-on-quit. */
export function initDesktopAutoUpdater(
  isPackaged: boolean,
  getOfflineLock: () => boolean,
  getWin: () => ElectronWindowBasic | null,
  ipcMain: { handle: (channel: string, listener: () => unknown) => void },
  onBeforeInstall: () => void
): void {
  beforeInstallHook = onBeforeInstall;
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
      getWin()?.webContents.send('pixel:update-status', { status: 'available', version: info?.version });
    });

    autoUpdater.on('update-downloaded', (info) => {
      downloadedUpdateReady = true;
      getWin()?.webContents.send('pixel:update-status', { status: 'downloaded', version: info?.version });
    });

    ipcMain.handle('app-update:install', () => {
      if (triggerDownloadedInstall()) return { ok: true };
      return { ok: false };
    });

    if (!getOfflineLock()) {
      void autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }
  } catch {
    ipcMain.handle('app-update:install', () => ({ ok: false }));
  }
}
