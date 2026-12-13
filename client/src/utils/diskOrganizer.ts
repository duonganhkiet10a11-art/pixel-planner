export interface DiskOrganizeItem {
  name: string;
  sizeBytes: number;
  categoryFolder: string;
}

export interface DiskUndoEntry {
  name: string;
  categoryFolder: string;
  fromPath?: string;
  toPath?: string;
}

export interface DiskDryRunPlan {
  mode: 'electron' | 'fsa' | 'sandbox';
  folderName: string;
  folderPath?: string;
  dirHandle?: unknown;
  items: DiskOrganizeItem[];
}

const FORBIDDEN_FOLDER_NAMES = new Set([
  'windows', 'system32', 'syswow64', 'program files', 'program files (x86)',
  'appdata', 'programdata', 'node_modules', '.git', 'system', 'library', 'usr', 'bin', 'etc', 'var',
]);

const EXT_GROUPS: Array<{ folder: string; exts: Set<string> }> = [
  { folder: 'Tài liệu', exts: new Set(['.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.odt']) },
  { folder: 'Bảng tính & Dữ liệu', exts: new Set(['.xlsx', '.xls', '.csv', '.json', '.xml']) },
  { folder: 'Hình ảnh', exts: new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico']) },
  { folder: 'Âm thanh & Video', exts: new Set(['.mp3', '.wav', '.m4a', '.mp4', '.mov', '.mkv', '.webm']) },
  { folder: 'Bộ cài & Nén', exts: new Set(['.exe', '.msi', '.zip', '.rar', '.7z', '.apk', '.dmg', '.mobileconfig']) },
];

export function classifyFileCategory(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const ext = dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
  for (const grp of EXT_GROUPS) {
    if (grp.exts.has(ext)) return grp.folder;
  }
  return 'Mã nguồn & Khác';
}

export function isForbiddenFolderName(name: string): boolean {
  const clean = name.trim().toLowerCase();
  return !clean || FORBIDDEN_FOLDER_NAMES.has(clean);
}

interface DesktopBridgeLike {
  diskPickFolder?: () => Promise<{ canceled?: boolean; folderPath?: string; folderName?: string; items?: DiskOrganizeItem[]; error?: string }>;
  diskApplyPlan?: (folderPath: string, items: DiskOrganizeItem[]) => Promise<{ undoLog: DiskUndoEntry[] }>;
  diskUndoPlan?: (undoLog: DiskUndoEntry[]) => Promise<{ restored: number }>;
}

interface FsaDirHandle {
  name: string;
  values: () => AsyncIterable<{ kind: 'file' | 'directory'; name: string; getFile?: () => Promise<File>; move?: (dir: FsaDirHandle, name?: string) => Promise<void> }>;
  getDirectoryHandle: (name: string, opts?: { create?: boolean }) => Promise<FsaDirHandle>;
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<{ createWritable: () => Promise<{ write: (data: File) => Promise<void>; close: () => Promise<void> }> }>;
  removeEntry: (name: string) => Promise<void>;
}

export function isDiskApiSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const desktop = (window as unknown as { pixelDesktop?: DesktopBridgeLike }).pixelDesktop;
  return Boolean(desktop?.diskPickFolder || 'showDirectoryPicker' in window);
}

export async function pickAndScanDiskFolder(): Promise<DiskDryRunPlan> {
  const desktop = (window as unknown as { pixelDesktop?: DesktopBridgeLike }).pixelDesktop;
  if (desktop?.diskPickFolder) {
    const picked = await desktop.diskPickFolder();
    if (picked.error) throw new Error(picked.error);
    if (picked.canceled || !picked.folderPath) throw new Error('CANCELLED');
    return {
      mode: 'electron',
      folderName: picked.folderName || 'Selected Folder',
      folderPath: picked.folderPath,
      items: picked.items ?? [],
    };
  }

  const showPicker = (window as unknown as { showDirectoryPicker?: (opts: { mode: 'readwrite' }) => Promise<FsaDirHandle> }).showDirectoryPicker;
  if (!showPicker) {
    throw new Error('ERR_DISK_UNSUPPORTED');
  }

  try {
    const dirHandle = await showPicker({ mode: 'readwrite' });
    if (isForbiddenFolderName(dirHandle.name)) {
      throw new Error('ERR_DISK_PROTECTED');
    }

    const items: DiskOrganizeItem[] = [];
    for await (const entry of dirHandle.values()) {
      if (entry.kind !== 'file' || entry.name.startsWith('.')) continue;
      const file = entry.getFile ? await entry.getFile() : null;
      items.push({
        name: entry.name,
        sizeBytes: file?.size ?? 0,
        categoryFolder: classifyFileCategory(entry.name),
      });
      if (items.length >= 200) break;
    }

    return { mode: 'fsa', folderName: dirHandle.name, dirHandle, items };
  } catch (err) {
    const domName = err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : '';
    if (domName === 'AbortError' || (err instanceof Error && err.message === 'CANCELLED')) {
      throw new Error('CANCELLED');
    }
    if (domName === 'SecurityError') {
      throw new Error('ERR_DISK_PROTECTED');
    }
    if (domName === 'NotAllowedError') {
      throw new Error('ERR_DISK_PERMISSION');
    }
    throw err;
  }
}

export function buildSampleDryRunPlan(): DiskDryRunPlan {
  const sampleFiles = [
    { name: 'Bao-cao-Q4.docx', sizeBytes: 428_000 },
    { name: 'Bang-luong-thang-12.xlsx', sizeBytes: 184_000 },
    { name: 'ScreenShot-Dashboard.png', sizeBytes: 912_000 },
    { name: 'Pixel-Planner-Setup-1.0.2.exe', sizeBytes: 252_000_000 },
    { name: 'Notes-sprint.md', sizeBytes: 12_400 },
  ];
  return {
    mode: 'sandbox',
    folderName: 'Downloads (Mô phỏng an toàn)',
    items: sampleFiles.map((f) => ({ ...f, categoryFolder: classifyFileCategory(f.name) })),
  };
}

export async function executeDiskOrganizePlan(plan: DiskDryRunPlan): Promise<DiskUndoEntry[]> {
  if (plan.mode === 'sandbox') {
    return plan.items.map((i) => ({ name: i.name, categoryFolder: i.categoryFolder }));
  }

  if (plan.mode === 'electron' && plan.folderPath) {
    const desktop = (window as unknown as { pixelDesktop?: DesktopBridgeLike }).pixelDesktop;
    if (desktop?.diskApplyPlan) {
      const res = await desktop.diskApplyPlan(plan.folderPath, plan.items);
      return res.undoLog;
    }
  }

  const root = plan.dirHandle as FsaDirHandle | undefined;
  if (!root) throw new Error('Thiếu quyền truy cập thư mục.');

  const undoLog: DiskUndoEntry[] = [];
  for (const item of plan.items) {
    const subDir = await root.getDirectoryHandle(item.categoryFolder, { create: true });
    for await (const entry of root.values()) {
      if (entry.kind === 'file' && entry.name === item.name) {
        if (typeof entry.move === 'function') {
          await entry.move(subDir, item.name);
        } else if (entry.getFile) {
          const file = await entry.getFile();
          const targetFile = await subDir.getFileHandle(item.name, { create: true });
          const writable = await targetFile.createWritable();
          await writable.write(file);
          await writable.close();
          await root.removeEntry(item.name);
        }
        undoLog.push({ name: item.name, categoryFolder: item.categoryFolder });
        break;
      }
    }
  }
  return undoLog;
}

export async function undoDiskOrganizePlan(plan: DiskDryRunPlan, undoLog: DiskUndoEntry[]): Promise<number> {
  if (undoLog.length === 0) return 0;
  if (plan.mode === 'sandbox') return undoLog.length;

  if (plan.mode === 'electron') {
    const desktop = (window as unknown as { pixelDesktop?: DesktopBridgeLike }).pixelDesktop;
    if (desktop?.diskUndoPlan) {
      const res = await desktop.diskUndoPlan(undoLog);
      return res.restored;
    }
  }

  const root = plan.dirHandle as FsaDirHandle | undefined;
  if (!root) return 0;

  let restored = 0;
  for (const item of undoLog) {
    try {
      const subDir = await root.getDirectoryHandle(item.categoryFolder, { create: false });
      for await (const entry of subDir.values()) {
        if (entry.kind === 'file' && entry.name === item.name) {
          if (typeof entry.move === 'function') {
            await entry.move(root, item.name);
          } else if (entry.getFile) {
            const file = await entry.getFile();
            const targetFile = await root.getFileHandle(item.name, { create: true });
            const writable = await targetFile.createWritable();
            await writable.write(file);
            await writable.close();
            await subDir.removeEntry(item.name);
          }
          restored += 1;
          break;
        }
      }
    } catch { /* skip missing */ }
  }
  return restored;
}
