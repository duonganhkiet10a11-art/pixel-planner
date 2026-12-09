import crypto from 'node:crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { prisma } from '../lib/prisma';

const ENC_SALT = 'pixel-planner-totp-v1';

function getEncryptionKey(): Buffer {
  const raw =
    process.env.SESSION_SECRET?.trim() ||
    process.env.VAPID_PRIVATE_KEY?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    'pixel-planner-local-dev-secret-2026';
  return crypto.scryptSync(raw, ENC_SALT, 32);
}

function encryptText(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptText(payload: string): string {
  const [ivHex, tagHex, encHex] = payload.split(':');
  if (!ivHex || !tagHex || !encHex) throw new Error('Invalid encrypted payload');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
}

function hashBackupCode(code: string): string {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return crypto.createHash('sha256').update(clean).digest('hex');
}

function generateBackupCodes(count = 8): string[] {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j += 1) raw += alphabet[bytes[j] % alphabet.length];
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }
  return codes;
}

function buildTotp(secretBase32: string, accountLabel: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: 'Pixel Planner',
    label: accountLabel,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

function parseUserAgentInfo(ua: string): { deviceLabel: string; browserInfo: string } {
  const isIphone = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isWindows = /Windows/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua);
  const deviceLabel = isIphone ? 'iPhone / iPad' : isAndroid ? 'Android Mobile' : isWindows ? 'Windows PC' : isMac ? 'macOS' : 'Thiết bị Web';

  const browser = /Edg\//i.test(ua)
    ? 'Microsoft Edge'
    : /Chrome\//i.test(ua)
      ? 'Google Chrome'
      : /Safari\//i.test(ua)
        ? 'Apple Safari'
        : /Firefox\//i.test(ua)
          ? 'Mozilla Firefox'
          : 'Trình duyệt khác';
  return { deviceLabel, browserInfo: `${browser} · ${deviceLabel}` };
}

export async function getOrCreateSecurity(accountKey: string) {
  return prisma.accountSecurity.upsert({
    where: { accountKey },
    update: {},
    create: { accountKey },
  });
}

export async function touchCurrentSession(
  accountKey: string,
  userAgent: string,
  deviceSessionId?: string
) {
  const sec = await getOrCreateSecurity(accountKey);
  const { deviceLabel, browserInfo } = parseUserAgentInfo(userAgent);

  if (deviceSessionId) {
    const existing = await prisma.authSessionRecord.findUnique({ where: { id: deviceSessionId } });
    if (existing && existing.accountKey === accountKey && existing.sessionVersion === sec.sessionVersion) {
      await prisma.authSessionRecord.update({
        where: { id: deviceSessionId },
        data: { deviceLabel, browserInfo, lastSeenAt: new Date() },
      });
    } else if (!existing) {
      await prisma.authSessionRecord.create({
        data: { id: deviceSessionId, accountKey, sessionVersion: sec.sessionVersion, deviceLabel, browserInfo },
      });
    }
  } else {
    const first = await prisma.authSessionRecord.findFirst({
      where: { accountKey, sessionVersion: sec.sessionVersion },
      orderBy: { lastSeenAt: 'desc' },
    });
    if (!first) {
      await prisma.authSessionRecord.create({
        data: { accountKey, sessionVersion: sec.sessionVersion, deviceLabel, browserInfo },
      });
    }
  }

  const sessions = await prisma.authSessionRecord.findMany({
    where: { accountKey, sessionVersion: sec.sessionVersion },
    orderBy: { lastSeenAt: 'desc' },
    take: 10,
  });

  let remainingBackupCodes = 0;
  try {
    const hashes = JSON.parse(sec.backupCodeHashes || '[]') as unknown[];
    remainingBackupCodes = Array.isArray(hashes) ? hashes.length : 0;
  } catch {
    remainingBackupCodes = 0;
  }

  return {
    accountKey,
    twoFactorEnabled: sec.twoFactorEnabled,
    remainingBackupCodes,
    sessionVersion: sec.sessionVersion,
    sessions: sessions.map((s) => ({
      id: s.id,
      deviceLabel: s.deviceLabel,
      browserInfo: s.browserInfo,
      sessionVersion: s.sessionVersion,
      isCurrent: Boolean(deviceSessionId && s.id === deviceSessionId),
      lastSeenAt: s.lastSeenAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
    })),
  };
}

export async function beginTwoFactorSetup(accountKey: string, accountLabel = 'Pixel Planner User') {
  const secret = new OTPAuth.Secret({ size: 20 });
  const base32 = secret.base32;
  const totp = buildTotp(base32, accountLabel);
  const uri = totp.toString();
  const qrSvg = await QRCode.toString(uri, { type: 'svg', margin: 1, width: 200 });

  await prisma.accountSecurity.upsert({
    where: { accountKey },
    update: { pendingTotpSecret: encryptText(base32) },
    create: { accountKey, pendingTotpSecret: encryptText(base32) },
  });

  return { qrSvg, manualKey: base32 };
}

export async function enableTwoFactor(accountKey: string, rawCode: string, accountLabel = 'Pixel Planner User') {
  const sec = await getOrCreateSecurity(accountKey);
  if (!sec.pendingTotpSecret) {
    throw new Error('Chưa khởi tạo thiết lập 2FA. Vui lòng tạo mã QR mới.');
  }
  const secretBase32 = decryptText(sec.pendingTotpSecret);
  const cleanCode = rawCode.replace(/\s+/g, '');
  const totp = buildTotp(secretBase32, accountLabel);
  const delta = totp.validate({ token: cleanCode, window: 1 });
  if (delta === null) {
    throw new Error('Mã xác thực 6 số chưa chính xác hoặc đã hết hạn.');
  }

  const backupCodes = generateBackupCodes(8);
  const hashes = backupCodes.map(hashBackupCode);
  await prisma.accountSecurity.update({
    where: { accountKey },
    data: {
      twoFactorEnabled: true,
      totpSecretEnc: sec.pendingTotpSecret,
      pendingTotpSecret: null,
      backupCodeHashes: JSON.stringify(hashes),
    },
  });

  return { enabled: true, backupCodes };
}

export async function verifyTwoFactorCode(accountKey: string, rawInput: string): Promise<boolean> {
  const sec = await getOrCreateSecurity(accountKey);
  if (!sec.twoFactorEnabled || !sec.totpSecretEnc) return true;

  const secretBase32 = decryptText(sec.totpSecretEnc);
  const digits = rawInput.replace(/\s+/g, '');
  if (/^\d{6}$/.test(digits)) {
    const totp = buildTotp(secretBase32, accountKey);
    if (totp.validate({ token: digits, window: 1 }) !== null) return true;
  }

  const hashes = (JSON.parse(sec.backupCodeHashes || '[]') as string[]) || [];
  const candidateHash = hashBackupCode(rawInput);
  const idx = hashes.indexOf(candidateHash);
  if (idx >= 0) {
    const remaining = hashes.filter((_, i) => i !== idx);
    await prisma.accountSecurity.update({
      where: { accountKey },
      data: { backupCodeHashes: JSON.stringify(remaining) },
    });
    return true;
  }
  return false;
}

export async function disableTwoFactor(accountKey: string, rawCode: string): Promise<void> {
  const ok = await verifyTwoFactorCode(accountKey, rawCode);
  if (!ok) throw new Error('Mã 2FA hoặc mã dự phòng không đúng.');
  await prisma.accountSecurity.update({
    where: { accountKey },
    data: { twoFactorEnabled: false, totpSecretEnc: null, pendingTotpSecret: null, backupCodeHashes: '[]' },
  });
}

export async function revokeOtherSessions(accountKey: string, userAgent: string, currentSessionId?: string) {
  const sec = await getOrCreateSecurity(accountKey);
  const nextVer = sec.sessionVersion + 1;
  const { deviceLabel, browserInfo } = parseUserAgentInfo(userAgent);

  await prisma.$transaction(async (tx) => {
    await tx.accountSecurity.update({ where: { accountKey }, data: { sessionVersion: nextVer } });
    await tx.authSessionRecord.deleteMany({ where: { accountKey } });
    await tx.authSessionRecord.create({
      data: {
        ...(currentSessionId ? { id: currentSessionId } : {}),
        accountKey,
        sessionVersion: nextVer,
        deviceLabel,
        browserInfo,
      },
    });
  });

  return touchCurrentSession(accountKey, userAgent, currentSessionId);
}

export async function resetWorkspaceData() {
  await prisma.$transaction([
    prisma.chatMessage.deleteMany({}),
    prisma.chatSession.deleteMany({}),
    prisma.task.deleteMany({}),
    prisma.agentSnapshot.deleteMany({}),
    prisma.ragChunk.deleteMany({}),
    prisma.ragDocument.deleteMany({}),
  ]);
}

export async function deleteAccountData(accountKey: string, twoFactorCode?: string) {
  const sec = await getOrCreateSecurity(accountKey);
  if (sec.twoFactorEnabled) {
    if (!twoFactorCode?.trim()) {
      throw new Error('Vui lòng nhập mã 2FA 6 số để xác nhận xóa vĩnh viễn tài khoản.');
    }
    const ok = await verifyTwoFactorCode(accountKey, twoFactorCode);
    if (!ok) throw new Error('Mã xác thực 2FA không chính xác.');
  }

  await prisma.$transaction([
    prisma.chatMessage.deleteMany({}),
    prisma.chatSession.deleteMany({}),
    prisma.task.deleteMany({}),
    prisma.agentSnapshot.deleteMany({}),
    prisma.ragChunk.deleteMany({}),
    prisma.ragDocument.deleteMany({}),
    prisma.feedbackReport.deleteMany({}),
    prisma.pushSubscription.deleteMany({}),
    prisma.authSessionRecord.deleteMany({ where: { accountKey } }),
    prisma.accountSecurity.deleteMany({ where: { accountKey } }),
    prisma.userSetting.deleteMany({ where: { id: 1 } }),
    prisma.userSetting.create({ data: { id: 1 } }),
  ]);
}
