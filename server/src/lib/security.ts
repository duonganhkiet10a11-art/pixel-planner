import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';

const DEV_LOOPBACK_REGEX = /^(127\.0\.0\.1|localhost|\[::1\])$/;

export function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isLocalhostOriginOrHost(host: string): boolean {
  return DEV_LOOPBACK_REGEX.test(host.toLowerCase());
}

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin || origin.startsWith('file://') || origin.startsWith('app://')) {
    return true;
  }
  if (origin === 'null') {
    return false;
  }
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (isLocalhostOriginOrHost(host)) return true;
    if (
      host === 'pixel-planner-153.web.app' ||
      host === 'pixel-planner-153.firebaseapp.com'
    ) {
      return true;
    }
    const clientOrigin = process.env.CLIENT_ORIGIN?.trim().toLowerCase();
    if (clientOrigin && (origin.toLowerCase() === clientOrigin || host === clientOrigin)) {
      return true;
    }
    const renderHost = process.env.RENDER_EXTERNAL_HOSTNAME?.trim().toLowerCase();
    if (renderHost && host === renderHost) return true;
    const extraOrigins = (process.env.CORS_ORIGINS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (extraOrigins.includes(host) || extraOrigins.includes(origin.toLowerCase())) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function hasValidAccessPin(req: Request): boolean {
  const configuredPin = process.env.APP_ACCESS_PIN?.trim();
  if (!configuredPin) return false;
  const headerPin = req.headers['x-app-pin'];
  const provided = Array.isArray(headerPin) ? headerPin[0] : headerPin;
  if (typeof provided !== 'string' || !provided) return false;
  return timingSafeStringEqual(provided, configuredPin);
}

export function requireAccessPin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const configuredPin = process.env.APP_ACCESS_PIN?.trim();
  if (!configuredPin) {
    if (req.verifiedUid || req.hostname === 'localhost' || req.hostname === '127.0.0.1') {
      next();
      return;
    }
    res.status(401).json({
      error: 'Unauthorized: authentication required on remote deployment',
    });
    return;
  }

  if (req.verifiedUid || hasValidAccessPin(req)) {
    next();
    return;
  }

  res.status(401).json({
    error: 'Unauthorized: invalid or missing x-app-pin header',
  });
}
