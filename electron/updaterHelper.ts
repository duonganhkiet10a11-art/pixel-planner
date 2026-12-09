import type { ElectronWindowBasic } from './trayHelper';

interface AutoUpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on: (event: string, listener: (info?: { version?: string }) => void) => void;
  checkForUpdatesAndNotify: () => Promise<unknown>;
  quitAndInstall: () => void;
}

/** Wires electron-updater to GitHub Releases with background download and install-on-quit. */
export function initDesktopAutoUpdater(
  isPackaged: boolean,
  getOfflineLock: () => boolean,
  getWin: () => ElectronWindowBasic | null,
  ipcMain: { handle: (channel: string, listener: () => unknown) => void },
  onBeforeInstall: () => void
): void {
  if (!isPackaged) {
    ipcMain.handle('app-update:install', () => ({ ok: false, reason: 'dev-mode' }));
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { autoUpdater } = require('electron-updater') as { autoUpdater: AutoUpdaterLike };
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('update-available', (info) => {
      getWin()?.webContents.send('pixel:update-status', { status: 'available', version: info?.version });
    });

    autoUpdater.on('update-downloaded', (info) => {
      getWin()?.webContents.send('pixel:update-status', { status: 'downloaded', version: info?.version });
    });

    ipcMain.handle('app-update:install', () => {
      onBeforeInstall();
      autoUpdater.quitAndInstall();
      return { ok: true };
    });

    if (!getOfflineLock()) {
      void autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }
  } catch {
    ipcMain.handle('app-update:install', () => ({ ok: false }));
  }
}
