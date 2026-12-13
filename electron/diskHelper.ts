import fs from 'node:fs';
import path from 'node:path';

export interface ElectronDiskItem {
  name: string;
  sizeBytes: number;
  categoryFolder: string;
}

export interface ElectronDiskUndoEntry {
  fromPath: string;
  toPath: string;
  name: string;
}

const BLOCKED_SEGMENTS = new Set([
  'windows', 'system32', 'syswow64', 'program files', 'program files (x86)', 'programdata',
  'appdata', 'node_modules', '.git', 'system', 'library', 'usr', 'bin', 'etc', 'var',
]);

export function resolveRealPathSafe(targetPath: string): string {
  const abs = path.resolve(targetPath);
  try {
    return fs.realpathSync(abs);
  } catch {
    return abs;
  }
}

export function isSafeSingleSegment(name: string): boolean {
  if (!name || name.includes('\0') || name === '.' || name === '..') return false;
  if (name.includes('/') || name.includes('\\')) return false;
  return path.basename(name) === name;
}

export function isPathInsideRoot(targetPath: string, rootRealPath: string): boolean {
  const resolved = resolveRealPathSafe(targetPath);
  if (process.platform === 'win32') {
    const a = resolved.toLowerCase();
    const b = rootRealPath.toLowerCase();
    return a === b || a.startsWith(`${b}${path.sep}`);
  }
  return resolved === rootRealPath || resolved.startsWith(`${rootRealPath}${path.sep}`);
}

const EXT_GROUPS: Array<{ folder: string; exts: Set<string> }> = [
  { folder: 'Tài liệu', exts: new Set(['.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.odt']) },
  { folder: 'Bảng tính & Dữ liệu', exts: new Set(['.xlsx', '.xls', '.csv', '.json', '.xml']) },
  { folder: 'Hình ảnh', exts: new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico']) },
  { folder: 'Âm thanh & Video', exts: new Set(['.mp3', '.wav', '.m4a', '.mp4', '.mov', '.mkv', '.webm']) },
  { folder: 'Bộ cài & Nén', exts: new Set(['.exe', '.msi', '.zip', '.rar', '.7z', '.apk', '.dmg', '.mobileconfig']) },
];

export function classifyFileFolder(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  for (const grp of EXT_GROUPS) {
    if (grp.exts.has(ext)) return grp.folder;
  }
  return 'Mã nguồn & Khác';
}

export function isBlockedSystemFolder(folderPath: string): boolean {
  const raw = String(folderPath || '').trim();
  if (!raw || raw.includes('\0') || raw.startsWith('\\\\') || raw.startsWith('//')) return true;
  const resolved = resolveRealPathSafe(raw).toLowerCase();
  const parsed = path.parse(resolved);
  if (resolved === parsed.root.toLowerCase()) return true;
  const parts = resolved.split(path.sep).filter(Boolean);
  return parts.some((p) => BLOCKED_SEGMENTS.has(p.replace(/[. ]+$/g, '')));
}

export function scanElectronFolder(folderPath: string): { folderPath: string; folderName: string; items: ElectronDiskItem[] } {
  if (isBlockedSystemFolder(folderPath)) {
    throw new Error('SYSTEM_FOLDER_BLOCKED: Không được phép thao tác trên thư mục hệ thống.');
  }
  const abs = resolveRealPathSafe(folderPath);
  const entries = fs.readdirSync(abs, { withFileTypes: true });
  const items: ElectronDiskItem[] = [];
  for (const ent of entries) {
    if (!ent.isFile() || ent.isSymbolicLink() || ent.name.startsWith('.') || !isSafeSingleSegment(ent.name)) continue;
    const candidate = path.join(abs, ent.name);
    if (!isPathInsideRoot(candidate, abs)) continue;
    const stat = fs.statSync(candidate);
    items.push({ name: ent.name, sizeBytes: stat.size, categoryFolder: classifyFileFolder(ent.name) });
  }
  return { folderPath: abs, folderName: path.basename(abs), items };
}

export function applyElectronDiskPlan(folderPath: string, items: ElectronDiskItem[]): ElectronDiskUndoEntry[] {
  if (isBlockedSystemFolder(folderPath)) {
    throw new Error('SYSTEM_FOLDER_BLOCKED: Không được phép thao tác trên thư mục hệ thống.');
  }
  const abs = resolveRealPathSafe(folderPath);
  const undoLog: ElectronDiskUndoEntry[] = [];
  for (const item of items) {
    if (!isSafeSingleSegment(item.name) || !isSafeSingleSegment(item.categoryFolder)) {
      throw new Error('PATH_TRAVERSAL_BLOCKED: Tên tệp hoặc thư mục đích không hợp lệ.');
    }
    const src = path.join(abs, item.name);
    if (!fs.existsSync(src) || fs.lstatSync(src).isSymbolicLink() || !isPathInsideRoot(src, abs)) continue;
    const targetDir = path.join(abs, item.categoryFolder);
    fs.mkdirSync(targetDir, { recursive: true });
    if (!isPathInsideRoot(targetDir, abs)) {
      throw new Error('PATH_TRAVERSAL_BLOCKED: Thư mục đích vượt ra ngoài thư mục được cấp phép.');
    }
    let dest = path.join(targetDir, item.name);
    if (fs.existsSync(dest)) {
      const ext = path.extname(item.name);
      const base = path.basename(item.name, ext);
      dest = path.join(targetDir, `${base}-${Date.now()}${ext}`);
    }
    fs.renameSync(src, dest);
    undoLog.push({ fromPath: src, toPath: dest, name: item.name });
  }
  return undoLog;
}

export function undoElectronDiskPlan(
  undoLog: ElectronDiskUndoEntry[],
  approvedFolders?: Set<string>,
  allowedMoves?: Set<string>
): number {
  let restored = 0;
  for (let i = undoLog.length - 1; i >= 0; i -= 1) {
    const entry = undoLog[i];
    if (!entry?.fromPath || !entry?.toPath || isBlockedSystemFolder(entry.fromPath) || isBlockedSystemFolder(entry.toPath)) continue;
    const toReal = resolveRealPathSafe(entry.toPath);
    const fromParent = resolveRealPathSafe(path.dirname(entry.fromPath));
    if (allowedMoves && !allowedMoves.has(`${entry.toPath}::${entry.fromPath}`)) continue;
    if (approvedFolders && ![...approvedFolders].some((root) => isPathInsideRoot(toReal, root) && isPathInsideRoot(fromParent, root))) {
      continue;
    }
    if (fs.existsSync(toReal) && isSafeSingleSegment(path.basename(entry.fromPath))) {
      fs.renameSync(toReal, entry.fromPath);
      allowedMoves?.delete(`${entry.toPath}::${entry.fromPath}`);
      restored += 1;
    }
  }
  return restored;
}
