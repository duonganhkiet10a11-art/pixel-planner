import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { recordSystemError } from '../services/errorLogService';

/** Resolves strict Zero-Trust admin email allowlist from env or SMTP owner fallback. */
export function getAdminAllowlist(): string[] {
  const raw = String(process.env.ADMIN_EMAILS || '').trim();
  const candidates = raw
    ? raw.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean)
    : [];

  if (candidates.length > 0) {
    return Array.from(new Set(candidates));
  }

  const smtpOwner = String(process.env.SMTP_USER || '').trim().toLowerCase();
  return smtpOwner ? [smtpOwner] : [];
}

export function isEmailInAdminAllowlist(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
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

    const jwtEmail = req.verifiedEmail ? req.verifiedEmail.trim().toLowerCase() : null;
    const dbEmail = dbUser?.email ? dbUser.email.trim().toLowerCase() : null;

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
