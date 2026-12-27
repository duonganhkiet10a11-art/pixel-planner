import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from './prisma';
import { hasValidAccessPin } from './security';

export const LOCAL_GUEST_UID = 'local-guest';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      verifiedUid?: string | null;
      verifiedEmail?: string | null;
      ownerUid?: string;
    }
  }
}

export function resolveOwnerUid(req: Request): string {
  return req.verifiedUid || LOCAL_GUEST_UID;
}

export function isLocalhostRequest(req: Request): boolean {
  const host = (req.hostname || '').toLowerCase();
  const ip = (req.ip || req.socket?.remoteAddress || '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const isLocalIp = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  return process.env.RENDER !== 'true' && isLocalHost && isLocalIp;
}

const FIREBASE_PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || 'pixel-planner-153').trim();
const JWK_ENDPOINT =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedKeys: { map: Map<string, crypto.KeyObject>; expiresAt: number } | null = null;

async function getFirebasePublicKey(kid: string): Promise<crypto.KeyObject | null> {
  const now = Date.now();
  if (cachedKeys && cachedKeys.expiresAt > now) {
    return cachedKeys.map.get(kid) ?? null;
  }
  try {
    const res = await fetch(JWK_ENDPOINT, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { keys?: Array<Record<string, unknown> & { kid?: string }> };
    const nextMap = new Map<string, crypto.KeyObject>();
    for (const jwk of body.keys ?? []) {
      if (!jwk.kid) continue;
      nextMap.set(jwk.kid, crypto.createPublicKey({ key: jwk as unknown as crypto.JsonWebKey, format: 'jwk' }));
    }
    const cc = res.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
    cachedKeys = { map: nextMap, expiresAt: now + Math.max(60_000, ttlMs) };
    return nextMap.get(kid) ?? null;
  } catch {
    return null;
  }
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export async function verifyFirebaseIdTokenClaims(token: string): Promise<{ uid: string; email?: string | null } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as { alg?: string; kid?: string };
    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      exp?: number;
      iat?: number;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;

    const key = await getFirebasePublicKey(header.kid);
    if (!key) return null;
    const signedInput = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = decodeBase64Url(parts[2]);
    const valid = crypto.verify('RSA-SHA256', signedInput, key, signature);
    return valid ? { uid: payload.sub, email: typeof payload.email === 'string' ? payload.email : null } : null;
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdToken(token: string): Promise<string | null> {
  const claims = await verifyFirebaseIdTokenClaims(token);
  return claims?.uid ?? null;
}

export async function attachVerifiedAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const rawAuth = req.headers.authorization;
  if (!rawAuth) {
    req.verifiedUid = null;
    req.verifiedEmail = null;
    next();
    return;
  }
  if (req.path === '/billing/sepay-webhook' && /^Apikey\s+/i.test(rawAuth)) {
    req.verifiedUid = null;
    req.verifiedEmail = null;
    next();
    return;
  }
  const match = rawAuth.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Invalid Authorization header format' });
    return;
  }
  const claims = await verifyFirebaseIdTokenClaims(match[1].trim());
  if (!claims) {
    res.status(401).json({ error: 'Unauthorized: invalid or expired Firebase ID token' });
    return;
  }
  req.verifiedUid = claims.uid;
  req.verifiedEmail = claims.email ?? null;
  req.ownerUid = claims.uid;
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.verifiedUid) {
    res.status(401).json({ error: 'UNAUTHORIZED' });
    return;
  }
  next();
}

const SENSITIVE_PATH_PREFIXES = ['/account', '/tasks', '/user', '/analytics', '/settings', '/backup', '/push/subscriptions', '/push/subscribe', '/push/unsubscribe', '/push/test', '/ai/messages', '/ai/undo', '/ai/add-plan-tasks', '/ai/auto-schedule'];

export async function enforceTenantAndSecurity(req: Request, res: Response, next: NextFunction): Promise<void> {
  const ownerUid = resolveOwnerUid(req);
  req.ownerUid = ownerUid;
  const reqPath = req.path || '';

  if (req.verifiedUid) {
    try {
      const sec = await prisma.accountSecurity.findUnique({
        where: { accountKey: req.verifiedUid },
        select: { twoFactorEnabled: true, sessionVersion: true },
      });
      if (sec) {
        const rawSid = req.headers['x-device-session-id'];
        const sid = typeof rawSid === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(rawSid) ? rawSid : null;
        const sessionRec = sid ? await prisma.authSessionRecord.findUnique({ where: { id: sid } }) : null;

        if (sessionRec && sessionRec.accountKey === req.verifiedUid && sessionRec.sessionVersion < sec.sessionVersion) {
          res.status(401).json({ error: 'Phiên đăng nhập đã bị thu hồi từ thiết bị khác.' });
          return;
        }

        const twoFaExempt =
          reqPath === '/account/status' ||
          reqPath === '/account/2fa/verify' ||
          reqPath === '/account/delete';
        if (sec.twoFactorEnabled && !twoFaExempt) {
          const is2faVerified = Boolean(
            sessionRec &&
              sessionRec.accountKey === req.verifiedUid &&
              sessionRec.twoFactorVerifiedVersion === sec.sessionVersion
          );
          if (!is2faVerified) {
            res.status(403).json({ error: '2FA_REQUIRED: Vui lòng hoàn tất xác thực 2 lớp trước khi truy cập dữ liệu.' });
            return;
          }
        }
      }
    } catch {
      /* allow through if security lookup transiently fails */
    }
    next();
    return;
  }

  // Unauthenticated guest: allow sensitive routes ONLY on local-guest with valid x-app-pin or single-user localhost
  const isSensitive = SENSITIVE_PATH_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(`${prefix}/`));
  if (isSensitive) {
    const hasConfiguredPin = Boolean(process.env.APP_ACCESS_PIN?.trim());
    const ok = hasConfiguredPin ? hasValidAccessPin(req) : isLocalhostRequest(req);
    if (!ok) {
      res.status(401).json({ error: 'Unauthorized: authentication or x-app-pin required' });
      return;
    }
  }
  next();
}

export function rejectSpoofedUserId(req: Request, res: Response, next: NextFunction): void {
  const candidates = [
    req.query?.userId,
    (req.body as Record<string, unknown> | undefined)?.userId,
    (req.body as Record<string, unknown> | undefined)?.uid,
    req.query?.uid,
  ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);

  if (candidates.length > 0) {
    const verified = req.verifiedUid;
    if (!verified || candidates.some((c) => c.trim() !== verified)) {
      res.status(403).json({ error: 'Forbidden: userId mismatch or missing verified token' });
      return;
    }
  }
  next();
}

export async function canAccessChatSession(sessionId: string, verifiedUid?: string | null): Promise<boolean> {
  const ownerUid = verifiedUid || LOCAL_GUEST_UID;
  const session = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    select: { userId: true },
  });
  if (!session) return false;
  if (!session.userId) return ownerUid === LOCAL_GUEST_UID;
  return session.userId === ownerUid;
}

export async function guardSessionOwnership(req: Request, res: Response, next: NextFunction): Promise<void> {
  const sessionId =
    (typeof req.query?.sessionId === 'string' ? req.query.sessionId : undefined) ||
    (typeof (req.body as Record<string, unknown> | undefined)?.sessionId === 'string'
      ? String((req.body as Record<string, unknown>).sessionId)
      : undefined);

  if (sessionId) {
    const allowed = await canAccessChatSession(sessionId, req.verifiedUid);
    if (!allowed) {
      res.status(403).json({ error: 'Forbidden: you do not own this chat session' });
      return;
    }
  }
  next();
}
