import fs from 'node:fs';
import path from 'node:path';
import {
  applyElectronDiskPlan,
  resolveRealPathSafe,
  scanElectronFolder,
  undoElectronDiskPlan,
  type ElectronDiskItem,
  type ElectronDiskUndoEntry,
} from './diskHelper';

const approvedFolders = new Set<string>();
const recordedUndoMoves = new Set<string>();
import { createAppTray, resolveResourcePath, type ElectronWindowBasic } from './trayHelper';
import { initDesktopAutoUpdater, triggerDownloadedInstall } from './updaterHelper';

const PRODUCTION_OTA_URL = 'https://pixel-planner-153.web.app/?view=workspace&electron=1';
const PRODUCTION_VERSION_PING_URL = 'https://pixel-planner-153.web.app/version.json';
const RENDER_BACKEND_HEALTH_URL = 'https://pixel-planner-m6uw.onrender.com/api/health';
const ALLOWED_NAVIGATION_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  '::1',
  'pixel-planner-153.web.app',
  'pixel-planner-153.firebaseapp.com',
  'accounts.google.com',
]);

interface ElectronModuleLike {
  app: {
    isPackaged: boolean;
    getPath: (name: string) => string;
    whenReady: () => Promise<void>;
    on: (event: string, listener: (...args: unknown[]) => void) => void;
    requestSingleInstanceLock: () => boolean;
    quit: () => void;
  };
  BrowserWindow: new (opts: Record<string, unknown>) => ElectronWindowBasic & {
    loadURL: (url: string) => Promise<void>;
    loadFile: (filePath: string, opts?: { query?: Record<string, string>; hash?: string }) => Promise<void>;
    setTitleBarOverlay?: (opts: { color: string; symbolColor: string; height?: number }) => void;
    on: (event: string, listener: (e: { preventDefault: () => void }) => void) => void;
    webContents: ElectronWindowBasic['webContents'] & {
      on: (event: string, handler: (...args: unknown[]) => void) => void;
      reloadIgnoringCache: () => void;
      setWindowOpenHandler: (handler: (details: { url: string }) => { action: 'deny' | 'allow' }) => void;
    };
  };
  ipcMain: { handle: (channel: string, listener: (_e: unknown, ...args: unknown[]) => unknown) => void };
  dialog: { showOpenDialog: (win: unknown, opts: Record<string, unknown>) => Promise<{ canceled: boolean; filePaths: string[] }> };
  session: {
    defaultSession: {
      clearCache: () => Promise<void>;
      clearStorageData?: (opts: { storages?: string[] }) => Promise<void>;
      webRequest: {
        onBeforeRequest: (l: (d: { url: string }, cb: (r: { cancel: boolean }) => void) => void) => void;
      };
    };
  };
  shell: { openExternal: (url: string) => Promise<void> };
  globalShortcut: { register: (accel: string, cb: () => void) => boolean; unregisterAll: () => void };
  Tray: new (icon: unknown) => { destroy: () => void; setToolTip: (t: string) => void; setContextMenu: (m: unknown) => void; on: (e: string, l: () => void) => void };
  Menu: {
    buildFromTemplate: (tpl: unknown[]) => unknown;
    setApplicationMenu: (menu: unknown | null) => void;
  };
  nativeImage: { createFromPath: (p: string) => unknown };
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const electron = require('electron') as ElectronModuleLike;

process.env.PIXEL_DESKTOP_MODE = '1';
process.env.HOST = '127.0.0.1';
process.env.PORT = process.env.PORT || '3001';

let offlineLockActive = false;
let isQuitting = false;
let mainWindow: InstanceType<ElectronModuleLike['BrowserWindow']> | null = null;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

function isAllowedOfflineRequest(rawUrl: string): boolean {
  if (rawUrl.startsWith('devtools://') || rawUrl.startsWith('file://') || rawUrl.startsWith('app://') || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase()) || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname);
  } catch {
    return false;
  }
}

function bootEmbeddedServer() {
  const userDataDir = electron.app.getPath('userData');
  const dbPath = path.join(userDataDir, 'pixel-planner.db');
  const seedDb = resolveResourcePath('server/prisma/dev.db');
  if (!fs.existsSync(dbPath) && fs.existsSync(seedDb)) {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.copyFileSync(seedDb, dbPath);
  }
  process.env.DATABASE_URL = `file:${dbPath}`;
  process.env.NODE_ENV = electron.app.isPackaged ? 'production' : (process.env.NODE_ENV || 'development');
  const serverEntry = resolveResourcePath('server/dist/index.js');
  if (fs.existsSync(serverEntry)) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require(serverEntry);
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

function isAllowedAppNavigation(rawUrl: string): boolean {
  if (isAllowedOfflineRequest(rawUrl)) return true;
  if (offlineLockActive) return false;
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_NAVIGATION_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

async function isProductionWebReachable(): Promise<boolean> {
  if (offlineLockActive || typeof fetch !== 'function') return false;
  try {
    const res = await fetch(`${PRODUCTION_VERSION_PING_URL}?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function loadBundledFallback(
  win: InstanceType<ElectronModuleLike['BrowserWindow']>,
  localFallbackUrl: string
): Promise<void> {
  const distHtml = resolveResourcePath('client/dist/index.html');
  if (fs.existsSync(distHtml)) {
    try {
      await win.loadFile(distHtml, { query: { view: 'workspace', electron: '1' } });
      return;
    } catch {
      // fall through to embedded http server if file load fails
    }
  }
  await win.loadURL(localFallbackUrl);
}

async function createMainWindow() {
  electron.Menu.setApplicationMenu(null);
  await electron.session.defaultSession.clearCache().catch(() => {});
  await electron.session.defaultSession
    .clearStorageData?.({ storages: ['serviceworkers', 'cachestorage', 'shadercache'] })
    .catch(() => {});
  const publicIcon = resolveResourcePath('client/public/icons/icon.ico');
  const distIcon = resolveResourcePath('client/dist/icons/icon.ico');
  const winIcon = fs.existsSync(publicIcon) ? publicIcon : distIcon;
  const win = new electron.BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#FAF8F5',
      symbolColor: '#1F1B18',
      height: 40,
    },
    backgroundColor: '#FAF8F5',
    icon: winIcon,
    title: 'Pixel Planner',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });

  win.webContents.on('will-navigate', (...args: unknown[]) => {
    const event = args[0] as { preventDefault: () => void };
    const targetUrl = String(args[1] || '');
    if (!isAllowedAppNavigation(targetUrl)) event.preventDefault();
  });

  const localFallbackUrl = `http://127.0.0.1:${process.env.PORT}/?view=workspace&electron=1`;
  let fellBackToLocal = false;
  win.webContents.on('did-fail-load', (...args: unknown[]) => {
    const isMainFrame = Boolean(args[4]);
    const validatedUrl = String(args[3] || '');
    if (isMainFrame && !fellBackToLocal && validatedUrl.startsWith('https://pixel-planner-153.web.app')) {
      fellBackToLocal = true;
      void loadBundledFallback(win, localFallbackUrl);
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && !offlineLockActive) void electron.shell.openExternal(parsed.toString());
    } catch { /* ignore */ }
    return { action: 'deny' };
  });

  mainWindow = win;
  const devUrl = process.env.PIXEL_RENDERER_URL || 'http://127.0.0.1:5173/?view=workspace&electron=1';
  if (!electron.app.isPackaged && process.env.NODE_ENV === 'development') {
    await win.loadURL(devUrl.includes('?') ? devUrl : `${devUrl}?view=workspace&electron=1`);
  } else if (!offlineLockActive && (await isProductionWebReachable())) {
    await win.loadURL(`${PRODUCTION_OTA_URL}&v=${Date.now()}`);
  } else {
    fellBackToLocal = true;
    await loadBundledFallback(win, localFallbackUrl);
  }
}

electron.ipcMain.handle('window:set-titlebar-theme', (_e, isDark) => {
  if (!mainWindow?.setTitleBarOverlay) return { ok: false };
  const dark = Boolean(isDark);
  mainWindow.setTitleBarOverlay({
    color: dark ? '#14110F' : '#FAF8F5',
    symbolColor: dark ? '#FAF8F5' : '#1F1B18',
    height: 40,
  });
  return { ok: true };
});

electron.ipcMain.handle('app:restart-to-update', async () => {
  await electron.session.defaultSession.clearCache().catch(() => {});
  await electron.session.defaultSession
    .clearStorageData?.({ storages: ['serviceworkers', 'cachestorage'] })
    .catch(() => {});
  if (triggerDownloadedInstall()) {
    return { ok: true, mode: 'binary' };
  }
  if (mainWindow) {
    if (electron.app.isPackaged && !offlineLockActive) {
      await mainWindow.loadURL(`${PRODUCTION_OTA_URL}&ota=${Date.now()}`);
    } else {
      mainWindow.webContents.reloadIgnoringCache();
    }
  }
  return { ok: true, mode: 'ota-reload' };
});

electron.ipcMain.handle('offline-lock:get', () => ({ offlineLockActive }));
electron.ipcMain.handle('offline-lock:set', (_e, enabled) => {
  offlineLockActive = Boolean(enabled);
  return { offlineLockActive };
});
electron.ipcMain.handle('disk:pick-folder', async () => {
  if (!mainWindow) return { canceled: true };
  const picked = await electron.dialog.showOpenDialog(mainWindow, {
    title: 'Chọn 1 thư mục cần sắp xếp (Downloads / Documents / Desktop)',
    defaultPath: electron.app.getPath('downloads'),
    properties: ['openDirectory'],
  });
  if (picked.canceled || !picked.filePaths?.[0]) return { canceled: true };
  try {
    const scanned = scanElectronFolder(picked.filePaths[0]);
    approvedFolders.add(scanned.folderPath);
    return scanned;
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Thư mục không hợp lệ.' };
  }
});
electron.ipcMain.handle('disk:apply-plan', (_e, folderPath, items) => {
  const realFolder = resolveRealPathSafe(String(folderPath || ''));
  if (!approvedFolders.has(realFolder)) {
    throw new Error('FOLDER_NOT_APPROVED: Thư mục chưa được chọn hợp lệ qua hộp thoại hệ thống.');
  }
  const undoLog = applyElectronDiskPlan(realFolder, (items ?? []) as ElectronDiskItem[]);
  for (const entry of undoLog) {
    recordedUndoMoves.add(`${entry.toPath}::${entry.fromPath}`);
  }
  return { undoLog };
});
electron.ipcMain.handle('disk:undo-plan', (_e, undoLog) => {
  const restored = undoElectronDiskPlan(
    (undoLog ?? []) as ElectronDiskUndoEntry[],
    approvedFolders,
    recordedUndoMoves
  );
  return { restored };
});

if (!electron.app.requestSingleInstanceLock()) {
  electron.app.quit();
} else {
  electron.app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  void electron.app.whenReady().then(async () => {
    bootEmbeddedServer();
    attachChromiumOfflineFirewall();
    await createMainWindow();
    createAppTray(electron, () => mainWindow, () => { isQuitting = true; });
    if (!offlineLockActive && typeof fetch === 'function') {
      void fetch(RENDER_BACKEND_HEALTH_URL, { method: 'GET', signal: AbortSignal.timeout(15000) }).catch(() => {});
    }
    initDesktopAutoUpdater(
      electron.app.isPackaged,
      () => offlineLockActive,
      () => mainWindow,
      electron.ipcMain,
      () => { isQuitting = true; }
    );
    electron.globalShortcut.register('CommandOrControl+Shift+Space', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible()) mainWindow.hide();
      else { mainWindow.show(); mainWindow.focus(); }
    });
  });
}

electron.app.on('before-quit', () => { isQuitting = true; electron.globalShortcut.unregisterAll(); });
electron.app.on('window-all-closed', () => { if (process.platform !== 'darwin' && isQuitting) electron.app.quit(); });
