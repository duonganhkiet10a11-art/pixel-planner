import path from 'node:path';

interface ElectronAppLike {
  whenReady: () => Promise<void>;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  quit: () => void;
}
interface ElectronWindowLike {
  loadURL: (url: string) => Promise<void>;
  loadFile: (filePath: string) => Promise<void>;
  webContents: {
    on: (event: string, handler: (event: { preventDefault: () => void }, url: string) => void) => void;
    setWindowOpenHandler: (handler: (details: { url: string }) => { action: 'deny' | 'allow' }) => void;
  };
}
interface ElectronSessionLike {
  defaultSession: {
    webRequest: {
      onBeforeRequest: (
        listener: (details: { url: string }, callback: (res: { cancel: boolean }) => void) => void
      ) => void;
    };
  };
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const electron = require('electron') as {
  app: ElectronAppLike;
  BrowserWindow: new (opts: Record<string, unknown>) => ElectronWindowLike;
  ipcMain: { handle: (channel: string, listener: (_e: unknown, ...args: unknown[]) => unknown) => void };
  session: ElectronSessionLike;
  shell: { openExternal: (url: string) => Promise<void> };
};

process.env.PIXEL_DESKTOP_MODE = '1';

let offlineLockActive = false;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

function isAllowedOfflineRequest(rawUrl: string): boolean {
  if (rawUrl.startsWith('devtools://') || rawUrl.startsWith('file://') || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase()) || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname);
  } catch {
    return false;
  }
}

function attachChromiumOfflineFirewall() {
  electron.session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    if (offlineLockActive && !isAllowedOfflineRequest(details.url)) {
      callback({ cancel: true });
      return;
    }
    callback({ cancel: false });
  });
}

function createMainWindow() {
  const win = new electron.BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedOfflineRequest(targetUrl)) {
      event.preventDefault();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && !offlineLockActive) {
        void electron.shell.openExternal(parsed.toString());
      }
    } catch { /* ignore invalid URL */ }
    return { action: 'deny' };
  });

  const devUrl = process.env.PIXEL_RENDERER_URL || 'http://127.0.0.1:5173';
  if (process.env.NODE_ENV === 'development') {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.resolve(__dirname, '../client/dist/index.html'));
  }
}

electron.ipcMain.handle('offline-lock:get', () => ({ offlineLockActive }));
electron.ipcMain.handle('offline-lock:set', (_e, enabled) => {
  offlineLockActive = Boolean(enabled);
  return { offlineLockActive };
});

void electron.app.whenReady().then(() => {
  attachChromiumOfflineFirewall();
  createMainWindow();
});

electron.app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') electron.app.quit();
});
