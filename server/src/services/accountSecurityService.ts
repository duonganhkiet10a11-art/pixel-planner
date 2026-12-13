import crypto from 'node:crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { prisma } from '../lib/prisma';
import { sealSecret, unsealSecret } from './secureVault';

export class TwoFactorRateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super(`Quá nhiều lần nhập sai mã 2FA. Vui lòng thử lại sau ${Math.ceil(retryAfterSeconds / 60)} phút.`);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const MAX_2FA_FAILURES = 5;
const LOCK_WINDOW_MS = 15 * 60_000;
const attemptMap = new Map<string, { count: number; windowStart: number; lockedUntil: number }>();

export function clearTwoFactorRateLimitForTest(accountKey: string) {
  for (const k of Array.from(attemptMap.keys())) {
    if (k.startsWith(`${accountKey}:`)) attemptMap.delete(k);
  }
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
    update: { pendingTotpSecret: sealSecret(base32) },
    create: { accountKey, pendingTotpSecret: sealSecret(base32) },
  });

  return { qrSvg, manualKey: base32 };
}

export async function enableTwoFactor(
  accountKey: string,
  rawCode: string,
  accountLabel = 'Pixel Planner User',
  deviceSessionId?: string
) {
  const sec = await getOrCreateSecurity(accountKey);
  if (!sec.pendingTotpSecret) {
    throw new Error('Chưa khởi tạo thiết lập 2FA. Vui lòng tạo mã QR mới.');
  }
  const secretBase32 = unsealSecret(sec.pendingTotpSecret);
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
  if (deviceSessionId) {
    await prisma.authSessionRecord.updateMany({
      where: { id: deviceSessionId, accountKey },
      data: { twoFactorVerifiedVersion: sec.sessionVersion },
    });
  }

  return { enabled: true, backupCodes };
}

export async function verifyTwoFactorCode(
  accountKey: string,
  rawInput: string,
  clientKey = 'default',
  deviceSessionId?: string
): Promise<boolean> {
  const sec = await getOrCreateSecurity(accountKey);
  if (!sec.twoFactorEnabled || !sec.totpSecretEnc) return true;

  const rateKey = `${accountKey}:${clientKey}`;
  const now = Date.now();
  const dbLockedMs = sec.locked2faUntil ? sec.locked2faUntil.getTime() : 0;
  let rec = attemptMap.get(rateKey);
  if (dbLockedMs > now || (rec && rec.lockedUntil > now)) {
    const until = Math.max(dbLockedMs, rec?.lockedUntil || 0);
    throw new TwoFactorRateLimitError(Math.max(1, Math.ceil((until - now) / 1000)));
  }
  if (!rec || now - rec.windowStart > LOCK_WINDOW_MS) {
    rec = { count: sec.lastFailed2faAt && now - sec.lastFailed2faAt.getTime() <= LOCK_WINDOW_MS ? sec.failed2faAttempts : 0, windowStart: now, lockedUntil: 0 };
  }

  const secretBase32 = unsealSecret(sec.totpSecretEnc);
  const digits = rawInput.replace(/\s+/g, '');
  const isValidTotp = /^\d{6}$/.test(digits) && buildTotp(secretBase32, accountKey).validate({ token: digits, window: 1 }) !== null;
  const hashes = (JSON.parse(sec.backupCodeHashes || '[]') as string[]) || [];
  const backupIdx = !isValidTotp ? hashes.indexOf(hashBackupCode(rawInput)) : -1;

  if (isValidTotp || backupIdx >= 0) {
    attemptMap.delete(rateKey);
    await prisma.accountSecurity.update({
      where: { accountKey },
      data: {
        failed2faAttempts: 0,
        lastFailed2faAt: null,
        locked2faUntil: null,
        ...(backupIdx >= 0 ? { backupCodeHashes: JSON.stringify(hashes.filter((_, i) => i !== backupIdx)) } : {}),
      },
    });
    if (deviceSessionId) {
      await prisma.authSessionRecord.updateMany({
        where: { id: deviceSessionId, accountKey },
        data: { twoFactorVerifiedVersion: sec.sessionVersion },
      });
    }
    return true;
  }

  rec.count += 1;
  const lockedUntil = rec.count >= MAX_2FA_FAILURES ? now + LOCK_WINDOW_MS : 0;
  rec.lockedUntil = lockedUntil;
  attemptMap.set(rateKey, rec);
  await prisma.accountSecurity.update({
    where: { accountKey },
    data: {
      failed2faAttempts: rec.count,
      lastFailed2faAt: new Date(now),
      locked2faUntil: lockedUntil ? new Date(lockedUntil) : null,
    },
  });
  return false;
}

export async function disableTwoFactor(accountKey: string, rawCode: string, clientKey = 'default'): Promise<void> {
  const ok = await verifyTwoFactorCode(accountKey, rawCode, clientKey);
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
        twoFactorVerifiedVersion: sec.twoFactorEnabled ? nextVer : 0,
        deviceLabel,
        browserInfo,
      },
    });
  });

  return touchCurrentSession(accountKey, userAgent, currentSessionId);
}

export async function resetWorkspaceData(ownerUid = 'local-guest') {
  const sessionWhere = ownerUid === 'local-guest' ? { OR: [{ userId: ownerUid }, { userId: null }] } : { userId: ownerUid };
  const ownedSessions = await prisma.chatSession.findMany({ where: sessionWhere, select: { id: true } });
  const ownedSessionIds = ownedSessions.map((s) => s.id);
  const ownedDocs = await prisma.ragDocument.findMany({ where: { ownerUid }, select: { id: true } });
  const ownedDocIds = ownedDocs.map((d) => d.id);

  await prisma.$transaction([
    ...(ownedSessionIds.length > 0 ? [prisma.chatMessage.deleteMany({ where: { sessionId: { in: ownedSessionIds } } })] : []),
    prisma.chatSession.deleteMany({ where: sessionWhere }),
    prisma.task.deleteMany({ where: { ownerUid } }),
    prisma.agentSnapshot.deleteMany({ where: { ownerUid } }),
    ...(ownedDocIds.length > 0 ? [prisma.ragChunk.deleteMany({ where: { docId: { in: ownedDocIds } } })] : []),
    prisma.ragDocument.deleteMany({ where: { ownerUid } }),
  ]);
}

export async function deleteAccountData(accountKey: string, twoFactorCode?: string, clientKey = 'default') {
  const sec = await getOrCreateSecurity(accountKey);
  if (sec.twoFactorEnabled) {
    if (!twoFactorCode?.trim()) {
      throw new Error('Vui lòng nhập mã 2FA 6 số để xác nhận xóa vĩnh viễn tài khoản.');
    }
    const ok = await verifyTwoFactorCode(accountKey, twoFactorCode, clientKey);
    if (!ok) throw new Error('Mã xác thực 2FA không chính xác.');
  }

  const ownerUid = accountKey === 'guest' ? 'local-guest' : accountKey;
  const sessionWhere = ownerUid === 'local-guest' ? { OR: [{ userId: ownerUid }, { userId: null }] } : { userId: ownerUid };
  const ownedSessions = await prisma.chatSession.findMany({ where: sessionWhere, select: { id: true } });
  const ownedSessionIds = ownedSessions.map((s) => s.id);
  const ownedDocs = await prisma.ragDocument.findMany({ where: { ownerUid }, select: { id: true } });
  const ownedDocIds = ownedDocs.map((d) => d.id);

  await prisma.$transaction([
    ...(ownedSessionIds.length > 0 ? [prisma.chatMessage.deleteMany({ where: { sessionId: { in: ownedSessionIds } } })] : []),
    prisma.chatSession.deleteMany({ where: sessionWhere }),
    prisma.task.deleteMany({ where: { ownerUid } }),
    prisma.agentSnapshot.deleteMany({ where: { ownerUid } }),
    ...(ownedDocIds.length > 0 ? [prisma.ragChunk.deleteMany({ where: { docId: { in: ownedDocIds } } })] : []),
    prisma.ragDocument.deleteMany({ where: { ownerUid } }),
    prisma.feedbackReport.deleteMany({ where: { ownerUid } }),
    prisma.pushSubscription.deleteMany({ where: { ownerUid } }),
    prisma.authSessionRecord.deleteMany({ where: { accountKey } }),
    prisma.accountSecurity.deleteMany({ where: { accountKey } }),
    ...(ownerUid === 'local-guest'
      ? [prisma.userSetting.deleteMany({ where: { id: 1 } }), prisma.userSetting.create({ data: { id: 1 } })]
      : []),
  ]);
}
