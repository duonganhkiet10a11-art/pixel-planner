import type { Task, UserSetting } from '../types/models';

export const E2EE_PREFIX = 'enc:v1:';
export const PBKDF2_ITERATIONS = 310_000;
const IDB_NAME = 'pixel_planner_e2ee_vault';
const IDB_STORE = 'keys';

const memoryKeys = new Map<string, CryptoKey>();
const customPinFlags = new Map<string, boolean>();

const getSubtle = (): SubtleCrypto => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('Web Crypto API unavailable');
  return s;
};

const toBase64 = (bytes: Uint8Array): string => {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
};

const fromBase64 = (b64: string): Uint8Array => {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbKey(slot: string): Promise<CryptoKey | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(slot);
      req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbKey(slot: string, key: CryptoKey): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(key, slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deriveE2eeKey(passphrase: string, userId: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const salt = enc.encode(`pixel-planner-e2ee-v1:${userId}`);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function setCustomE2eePassphrase(passphrase: string, userId: string): Promise<CryptoKey> {
  const key = await deriveE2eeKey(passphrase, userId);
  memoryKeys.set(userId, key);
  customPinFlags.set(userId, true);
  await writeIdbKey(`custom:${userId}`, key);
  return key;
}

export async function hasCustomE2eeKey(userId: string): Promise<boolean> {
  if (customPinFlags.get(userId)) return true;
  const stored = await readIdbKey(`custom:${userId}`);
  if (stored) {
    memoryKeys.set(userId, stored);
    customPinFlags.set(userId, true);
    return true;
  }
  return false;
}

export async function getOrCreateSyncKey(userId: string): Promise<CryptoKey> {
  const cached = memoryKeys.get(userId);
  if (cached) return cached;

  const custom = await readIdbKey(`custom:${userId}`);
  if (custom) {
    memoryKeys.set(userId, custom);
    customPinFlags.set(userId, true);
    return custom;
  }

  const deviceKey = await readIdbKey(`device:${userId}`);
  if (deviceKey) {
    memoryKeys.set(userId, deviceKey);
    return deviceKey;
  }

  const subtle = getSubtle();
  const generated = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  memoryKeys.set(userId, generated);
  await writeIdbKey(`device:${userId}`, generated);
  return generated;
}

export const isEncryptedValue = (val: unknown): val is string =>
  typeof val === 'string' && val.startsWith(E2EE_PREFIX);

export async function encryptField(plain: string, key: CryptoKey): Promise<string> {
  if (!plain || isEncryptedValue(plain)) return plain;
  const subtle = getSubtle();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain));
  return `${E2EE_PREFIX}${toBase64(iv)}:${toBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptField(payload: string, key: CryptoKey): Promise<string> {
  if (!isEncryptedValue(payload)) return payload;
  const body = payload.slice(E2EE_PREFIX.length);
  const sep = body.indexOf(':');
  if (sep <= 0) return payload;
  try {
    const iv = fromBase64(body.slice(0, sep));
    const cipher = fromBase64(body.slice(sep + 1));
    const plainBuf = await getSubtle().decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipher as BufferSource
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return '[Nội dung được mã hóa — nhập đúng Khóa Mã Hóa Cá Nhân để giải mã]';
  }
}

export async function encryptTaskForCloud(task: Task, key: CryptoKey): Promise<Task> {
  return {
    ...task,
    title: await encryptField(task.title, key),
    description: task.description ? await encryptField(task.description, key) : null,
  };
}

export async function decryptTaskFromCloud(task: Task, key: CryptoKey): Promise<{ task: Task; needsUpgrade: boolean }> {
  const needsUpgrade = Boolean(task.title && !isEncryptedValue(task.title))
    || Boolean(task.description && !isEncryptedValue(task.description));
  return {
    task: {
      ...task,
      title: await decryptField(task.title, key),
      description: task.description ? await decryptField(task.description, key) : null,
    },
    needsUpgrade,
  };
}

export async function encryptSettingsForCloud(patch: Partial<UserSetting>, key: CryptoKey): Promise<Partial<UserSetting>> {
  const next = { ...patch };
  if (typeof next.dailyBriefingNote === 'string' && next.dailyBriefingNote) {
    next.dailyBriefingNote = await encryptField(next.dailyBriefingNote, key);
  }
  if (typeof next.customRoleTitle === 'string' && next.customRoleTitle) {
    next.customRoleTitle = await encryptField(next.customRoleTitle, key);
  }
  if (typeof next.displayName === 'string' && next.displayName) {
    next.displayName = await encryptField(next.displayName, key);
  }
  return next;
}

export async function decryptSettingsFromCloud(
  remote: Partial<UserSetting>,
  key: CryptoKey
): Promise<Partial<UserSetting>> {
  const next = { ...remote };
  if (typeof next.dailyBriefingNote === 'string') {
    next.dailyBriefingNote = await decryptField(next.dailyBriefingNote, key);
  }
  if (typeof next.customRoleTitle === 'string') {
    next.customRoleTitle = await decryptField(next.customRoleTitle, key);
  }
  if (typeof next.displayName === 'string') {
    next.displayName = await decryptField(next.displayName, key);
  }
  return next;
}

export async function encryptChatPayload(
  payload: { content: string; attachmentName?: string },
  key: CryptoKey
): Promise<{ content: string; attachmentName?: string }> {
  return {
    content: await encryptField(payload.content, key),
    attachmentName: payload.attachmentName ? await encryptField(payload.attachmentName, key) : undefined,
  };
}

export async function decryptChatPayload(
  payload: { content: string; attachmentName?: string },
  key: CryptoKey
): Promise<{ content: string; attachmentName?: string }> {
  return {
    content: await decryptField(payload.content, key),
    attachmentName: payload.attachmentName ? await decryptField(payload.attachmentName, key) : undefined,
  };
}
