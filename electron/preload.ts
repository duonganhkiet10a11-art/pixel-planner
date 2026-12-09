// eslint-disable-next-line @typescript-eslint/no-require-imports
const { contextBridge, ipcRenderer } = require('electron') as {
  contextBridge: { exposeInMainWorld: (key: string, api: Record<string, unknown>) => void };
  ipcRenderer: {
    invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
    on: (channel: string, listener: (_e: unknown, ...args: unknown[]) => void) => void;
    removeListener: (channel: string, listener: (_e: unknown, ...args: unknown[]) => void) => void;
  };
};

/** Strictly minimal Zero-Trust bridge: zero Node.js primitives exposed to renderer. */
contextBridge.exposeInMainWorld('pixelDesktop', {
  isDesktop: true,
  getOfflineLock: () => ipcRenderer.invoke('offline-lock:get'),
  setOfflineLock: (enabled: boolean) => ipcRenderer.invoke('offline-lock:set', Boolean(enabled)),
  onTrayAction: (cb: (action: string) => void) => {
    const handler = (_e: unknown, action: unknown) => cb(String(action));
    ipcRenderer.on('pixel:tray-action', handler);
    return () => ipcRenderer.removeListener('pixel:tray-action', handler);
  },
});
