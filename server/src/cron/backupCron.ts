import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { prisma, getVietnamToday } from '../lib/prisma';

const TIMEZONE = 'Asia/Ho_Chi_Minh';
const MAX_BACKUPS = 14;

export function getBackupsDir(): string {
  return path.resolve(process.cwd(), 'backups');
}

export function getDatabasePath(): string {
  return path.resolve(process.cwd(), 'prisma', 'dev.db');
}

export function listDatabaseBackups(): {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}[] {
  const dir = getBackupsDir();
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((f) => /^backup-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort((a, b) => b.localeCompare(a))
    .map((filename) => {
      const stat = fs.statSync(path.join(dir, filename));
      return {
        filename,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      };
    });
}

export async function runDatabaseBackup(): Promise<{
  filename: string;
  sizeBytes: number;
  pruned: number;
} | null> {
  const dbPath = getDatabasePath();
  if (!fs.existsSync(dbPath)) {
    console.warn('[backupCron] Database file not found:', dbPath);
    return null;
  }

  const dir = getBackupsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const today = getVietnamToday();
  const filename = `backup-${today}.db`;
  const destPath = path.join(dir, filename);

  // VACUUM INTO fails if target file exists; remove old same-day file first
  if (fs.existsSync(destPath)) {
    fs.unlinkSync(destPath);
  }

  const escapedPath = destPath.replace(/'/g, "''");
  await prisma.$executeRawUnsafe(`VACUUM INTO '${escapedPath}';`);
  const sizeBytes = fs.statSync(destPath).size;

  const allBackups = fs
    .readdirSync(dir)
    .filter((f) => /^backup-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort((a, b) => b.localeCompare(a));

  let pruned = 0;
  if (allBackups.length > MAX_BACKUPS) {
    for (const oldFile of allBackups.slice(MAX_BACKUPS)) {
      fs.unlinkSync(path.join(dir, oldFile));
      pruned += 1;
    }
  }

  console.log(`[backupCron] VACUUM INTO ${filename} (${sizeBytes} bytes), pruned ${pruned}`);
  return { filename, sizeBytes, pruned };
}

export function startBackupCron(): void {
  // Run daily at 00:00 Vietnam time
  cron.schedule(
    '0 0 * * *',
    () => {
      void runDatabaseBackup().catch((err) => {
        console.error('[backupCron] Backup failed:', err);
      });
    },
    { timezone: TIMEZONE }
  );
  console.log(`[backupCron] Daily 00:00 SQLite backup active (${TIMEZONE})`);
}
