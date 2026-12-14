import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { recordSystemError } from '../services/errorLogService';

const DEFAULT_OWNER_ADMIN_EMAIL = 'kiet135555@gmail.com';

function cleanAllowlistEmail(raw: string): string {
  return raw.replace(/^[\s'"]+|[\s'"]+$/g, '').trim().toLowerCase();
}

/** Resolves strict Zero-Trust admin email allowlist from env, SMTP owner fallback, and default owner email. */
export function getAdminAllowlist(): string[] {
  const raw = String(process.env.ADMIN_EMAILS || '').trim();
  const candidates = raw
    ? raw.split(',').map(cleanAllowlistEmail).filter((item) => item.includes('@'))
    : [];

  if (candidates.length > 0) {
    return Array.from(new Set(candidates));
  }

  const smtpOwner = cleanAllowlistEmail(String(process.env.SMTP_USER || ''));
  const fallback = [smtpOwner, DEFAULT_OWNER_ADMIN_EMAIL].filter((item) => item.includes('@'));
  return Array.from(new Set(fallback));
}

export function isEmailInAdminAllowlist(email?: string | null): boolean {
  if (!email) return false;
  const normalized = cleanAllowlistEmail(email);
  if (!normalized) return false;
  return getAdminAllowlist().includes(normalized);
}

/** Verifies real Firebase JWT authentication, database User record, and exact Admin Allowlist match. */
export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.verifiedUid) {
    void recordSystemError({
      source: 'SECURITY',
      level: 'WARN',
      message: `Unauthenticated admin access attempt: ${req.method} ${req.originalUrl}`,
      route: req.originalUrl,
      userId: null,
      userEmail: null,
    }).catch(() => {});
    res.status(401).json({ error: 'UNAUTHORIZED' });
    return;
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: req.verifiedUid },
      select: { id: true, email: true },
    });

    const jwtEmail = req.verifiedEmail ? cleanAllowlistEmail(req.verifiedEmail) : null;
    const dbEmail = dbUser?.email ? cleanAllowlistEmail(dbUser.email) : null;

    if (!dbUser || !dbEmail || !jwtEmail || dbEmail !== jwtEmail || !isEmailInAdminAllowlist(dbEmail)) {
      void recordSystemError({
        source: 'SECURITY',
        level: 'WARN',
        message: `Unauthorized admin access denied for ${jwtEmail || dbEmail || req.verifiedUid}`,
        route: req.originalUrl,
        userId: req.verifiedUid,
        userEmail: jwtEmail || dbEmail,
      }).catch(() => {});
      res.status(403).json({ error: 'ADMIN_ACCESS_DENIED' });
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
