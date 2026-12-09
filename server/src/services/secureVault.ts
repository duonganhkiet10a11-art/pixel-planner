import crypto from 'node:crypto';
import os from 'node:os';

const DPAPI_PREFIX = 'dpapi:v1:';
const VAULT_PREFIX = 'vault:v1:';

interface ElectronSafeStorageLike {
  isEncryptionAvailable: () => boolean;
  encryptString: (plain: string) => Buffer;
  decryptString: (buf: Buffer) => string;
}

function getElectronSafeStorage(): ElectronSafeStorageLike | null {
  if (process.env.PIXEL_DESKTOP_MODE !== '1' && !process.versions?.electron) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const electronMod = require('electron') as { safeStorage?: ElectronSafeStorageLike };
    if (electronMod?.safeStorage?.isEncryptionAvailable()) {
      return electronMod.safeStorage;
    }
  } catch {
    // Running outside Electron main process; fall back to hardware-bound vault key
  }
  return null;
}

function getHardwareBoundKey(salt = 'pixel-planner-vault-v1'): Buffer {
  const userName = (() => {
    try { return os.userInfo().username; } catch { return 'local-user'; }
  })();
  const hostId = `${os.hostname()}:${os.platform()}:${os.arch()}:${userName}`;
  const envSecret =
    process.env.VAULT_MASTER_KEY?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.VAPID_PRIVATE_KEY?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    'pixel-planner-local-dev-secret-2026';
  return crypto.scryptSync(`${envSecret}::${hostId}`, salt, 32);
}

function getLegacyKey(): Buffer {
  const raw =
    process.env.SESSION_SECRET?.trim() ||
    process.env.VAPID_PRIVATE_KEY?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    'pixel-planner-local-dev-secret-2026';
  return crypto.scryptSync(raw, 'pixel-planner-totp-v1', 32);
}

/** Seal sensitive secret via Electron DPAPI/Keychain when available, else hardware-bound AES-256-GCM. */
export function sealSecret(plain: string): string {
  const safe = getElectronSafeStorage();
  if (safe) {
    const encryptedBuf = safe.encryptString(plain);
    return `${DPAPI_PREFIX}${encryptedBuf.toString('base64')}`;
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getHardwareBoundKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VAULT_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

/** Unseal DPAPI/Keychain, hardware-bound vault:v1, or legacy encrypted payload seamlessly. */
export function unsealSecret(payload: string): string {
  if (payload.startsWith(DPAPI_PREFIX)) {
    const safe = getElectronSafeStorage();
    if (!safe) throw new Error('OS Keychain / DPAPI is required to decrypt this secret');
    return safe.decryptString(Buffer.from(payload.slice(DPAPI_PREFIX.length), 'base64'));
  }

  const isVault = payload.startsWith(VAULT_PREFIX);
  const raw = isVault ? payload.slice(VAULT_PREFIX.length) : payload;
  const [ivHex, tagHex, encHex] = raw.split(':');
  if (!ivHex || !tagHex || !encHex) throw new Error('Invalid sealed secret format');

  const key = isVault ? getHardwareBoundKey() : getLegacyKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
}

export function getVaultStorageBackend(): 'os-keychain-dpapi' | 'hardware-bound-aes256' {
  return getElectronSafeStorage() ? 'os-keychain-dpapi' : 'hardware-bound-aes256';
}
