// eslint-disable-next-line @typescript-eslint/no-require-imports
const { contextBridge, ipcRenderer } = require('electron') as {
  contextBridge: { exposeInMainWorld: (key: string, api: Record<string, unknown>) => void };
  ipcRenderer: {
    invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
    on: (channel: string, listener: (_e: unknown, ...args: unknown[]) => void) => void;
    removeListener: (channel: string, listener: (_e: unknown, ...args: unknown[]) => void) => void;
  };
};

/** Zero-Trust bridges exposed safely to the renderer process (never exposing raw Node primitives). */
const desktopBridge = {
  isDesktop: true,
  getOfflineLock: () => ipcRenderer.invoke('offline-lock:get'),
  setOfflineLock: (enabled: boolean) => ipcRenderer.invoke('offline-lock:set', Boolean(enabled)),
  setTitlebarTheme: (isDark: boolean) => ipcRenderer.invoke('window:set-titlebar-theme', Boolean(isDark)),
  restartToUpdate: () => ipcRenderer.invoke('app:restart-to-update'),
  restartAndClearCache: () => ipcRenderer.invoke('app:restart-to-update'),
  diskPickFolder: () => ipcRenderer.invoke('disk:pick-folder'),
  diskApplyPlan: (folderPath: string, items: unknown[]) => ipcRenderer.invoke('disk:apply-plan', folderPath, items),
  diskUndoPlan: (undoLog: unknown[]) => ipcRenderer.invoke('disk:undo-plan', undoLog),
  installUpdate: () => ipcRenderer.invoke('app-update:install'),
  onUpdateStatus: (cb: (payload: { status: string; version?: string }) => void) => {
    const handler = (_e: unknown, payload: unknown) => cb(payload as { status: string; version?: string });
    ipcRenderer.on('pixel:update-status', handler);
    return () => ipcRenderer.removeListener('pixel:update-status', handler);
  },
  onTrayAction: (cb: (action: string) => void) => {
    const handler = (_e: unknown, action: unknown) => cb(String(action));
    ipcRenderer.on('pixel:tray-action', handler);
    return () => ipcRenderer.removeListener('pixel:tray-action', handler);
  },
  hideQuickCapture: () => ipcRenderer.invoke('quick-capture:hide'),
  toggleQuickCapture: () => ipcRenderer.invoke('quick-capture:toggle'),
  notifyQuickCaptureCreated: (payload: unknown) => ipcRenderer.invoke('quick-capture:submitted', payload),
  onQuickCaptureCreated: (cb: (payload: unknown) => void) => {
    const handler = (_e: unknown, payload: unknown) => cb(payload);
    ipcRenderer.on('pixel:quick-capture-created', handler);
    return () => ipcRenderer.removeListener('pixel:quick-capture-created', handler);
  },
  onQuickCaptureOpen: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('pixel:quick-capture-open', handler);
    return () => ipcRenderer.removeListener('pixel:quick-capture-open', handler);
  },
};

contextBridge.exposeInMainWorld('pixelDesktop', desktopBridge);
contextBridge.exposeInMainWorld('electronAPI', desktopBridge);
