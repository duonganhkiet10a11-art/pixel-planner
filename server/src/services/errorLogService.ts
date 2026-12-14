import crypto from 'node:crypto';
import { prisma } from '../lib/prisma';

export type ErrorLogSource = 'CLIENT' | 'SERVER' | 'SECURITY';
export type ErrorLogLevel = 'ERROR' | 'WARN';

export interface RecordSystemErrorParams {
  source: ErrorLogSource;
  level?: ErrorLogLevel;
  message: string;
  stackTrace?: string | null;
  route?: string | null;
  userId?: string | null;
  userEmail?: string | null;
}

export function computeErrorFingerprint(source: ErrorLogSource, message: string): string {
  const normalized = `${source}:${message.trim().slice(0, 220)}`;
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex').slice(0, 24);
}

async function forwardToSentryDsnIfConfigured(params: RecordSystemErrorParams): Promise<void> {
  const rawDsn = String(process.env.SENTRY_DSN || '').trim();
  if (!rawDsn) return;
  try {
    const parsed = new URL(rawDsn);
    const projectId = parsed.pathname.replace(/^\/+/, '');
    const publicKey = parsed.username;
    if (!projectId || !publicKey) return;
    const endpoint = `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`;
    const eventId = crypto.randomUUID().replace(/-/g, '');
    const header = JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn: rawDsn });
    const itemHeader = JSON.stringify({ type: 'event' });
    const payload = JSON.stringify({
      event_id: eventId,
      level: params.level === 'WARN' ? 'warning' : 'error',
      platform: 'node',
      logger: `pixel-planner.${params.source.toLowerCase()}`,
      message: params.message.slice(0, 500),
      tags: { source: params.source, route: params.route || 'unknown' },
      user: params.userId ? { id: params.userId, email: params.userEmail || undefined } : undefined,
      extra: { stackTrace: params.stackTrace?.slice(0, 2000) },
    });
    await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=pixel-ops/1.0`,
      },
      body: `${header}\n${itemHeader}\n${payload}\n`,
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Non-blocking Sentry forwarder
  }
}

export async function recordSystemError(params: RecordSystemErrorParams) {
  const cleanMsg = (params.message || 'Unknown system error').trim().slice(0, 500);
  const fingerprint = computeErrorFingerprint(params.source, cleanMsg);
  const now = new Date();
  const level: ErrorLogLevel = params.level === 'WARN' ? 'WARN' : 'ERROR';

  const row = await prisma.systemErrorLog.upsert({
    where: { fingerprint },
    update: {
      level,
      occurrenceCount: { increment: 1 },
      resolved: false,
      lastSeenAt: now,
      ...(params.stackTrace ? { stackTrace: params.stackTrace.slice(0, 3000) } : {}),
      ...(params.route ? { route: params.route.slice(0, 200) } : {}),
      ...(params.userId ? { userId: params.userId } : {}),
      ...(params.userEmail ? { userEmail: params.userEmail.slice(0, 160) } : {}),
    },
    create: {
      fingerprint,
      source: params.source,
      level,
      message: cleanMsg,
      stackTrace: params.stackTrace ? params.stackTrace.slice(0, 3000) : null,
      route: params.route ? params.route.slice(0, 200) : null,
      userId: params.userId ?? null,
      userEmail: params.userEmail ? params.userEmail.slice(0, 160) : null,
      occurrenceCount: 1,
      resolved: false,
      lastSeenAt: now,
    },
  });

  if (params.source === 'SERVER' || params.source === 'SECURITY') {
    void forwardToSentryDsnIfConfigured(params);
  }

  return row;
}
