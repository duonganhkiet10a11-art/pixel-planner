import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from './prisma';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      verifiedUid?: string | null;
    }
  }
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

export async function verifyFirebaseIdToken(token: string): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as { alg?: string; kid?: string };
    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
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
    return valid ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function attachVerifiedAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const rawAuth = req.headers.authorization;
  if (!rawAuth) {
    req.verifiedUid = null;
    next();
    return;
  }
  const match = rawAuth.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Invalid Authorization header format' });
    return;
  }
  const uid = await verifyFirebaseIdToken(match[1].trim());
  if (!uid) {
    res.status(401).json({ error: 'Unauthorized: invalid or expired Firebase ID token' });
    return;
  }
  req.verifiedUid = uid;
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
  const session = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    select: { userId: true },
  });
  if (!session) return true;
  if (!session.userId) return true;
  return Boolean(verifiedUid && session.userId === verifiedUid);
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
