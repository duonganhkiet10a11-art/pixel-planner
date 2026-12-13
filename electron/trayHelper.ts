import fs from 'node:fs';
import path from 'node:path';

export interface ElectronWindowBasic {
  isVisible: () => boolean;
  isMinimized: () => boolean;
  restore: () => void;
  show: () => void;
  hide: () => void;
  focus: () => void;
  webContents: {
    send: (channel: string, ...args: unknown[]) => void;
  };
}

interface TrayLike {
  setToolTip: (tip: string) => void;
  setContextMenu: (menu: unknown) => void;
  on: (event: string, listener: () => void) => void;
  destroy: () => void;
}

export function resolveResourcePath(...segments: string[]): string {
  // Works both in local dev (`electron/dist`) and packaged `app.asar`
  return path.resolve(__dirname, '../../', ...segments);
}

export function createAppTray(
  electron: {
    Tray: new (icon: unknown) => TrayLike;
    Menu: { buildFromTemplate: (tpl: unknown[]) => unknown };
    nativeImage: { createFromPath: (p: string) => unknown };
    Notification?: new (opts: { title: string; body: string }) => { show: () => void };
    app: { quit: () => void };
  },
  getWin: () => ElectronWindowBasic | null,
  onQuitRequest: () => void
): TrayLike {
  const publicTrayIcon = resolveResourcePath('client/public/icons/tray-icon.png');
  const distTrayIcon = resolveResourcePath('client/dist/icons/tray-icon.png');
  const trayIconPath = fs.existsSync(publicTrayIcon) ? publicTrayIcon : distTrayIcon;
  const tray = new electron.Tray(electron.nativeImage.createFromPath(trayIconPath));
  tray.setToolTip('Pixel Planner — Luxury Time Studio');

  const showAndFocus = () => {
    const win = getWin();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  };

  const menu = electron.Menu.buildFromTemplate([
    { label: 'Mở Workspace', click: showAndFocus },
    {
      label: 'Bắt đầu Deep Work Focus',
      click: () => {
        showAndFocus();
        getWin()?.webContents.send('pixel:tray-action', 'focus');
      },
    },
    {
      label: 'Điểm tin sáng hôm nay',
      click: () => {
        showAndFocus();
        getWin()?.webContents.send('pixel:tray-action', 'morning-brief');
      },
    },
    { type: 'separator' },
    { label: 'Thu nhỏ xuống khay', click: () => getWin()?.hide() },
    {
      label: 'Thoát hoàn toàn',
      click: () => {
        onQuitRequest();
        electron.app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', showAndFocus);
  return tray;
}
