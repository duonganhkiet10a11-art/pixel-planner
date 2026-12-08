import { Request, Response, NextFunction } from 'express';

const PRIVATE_IP_REGEX =
  /^(127\.0\.0\.1|localhost|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})$/;

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (PRIVATE_IP_REGEX.test(host)) return true;
    if (
      host === 'pixel-planner-153.web.app' ||
      host === 'pixel-planner-153.firebaseapp.com'
    ) {
      return true;
    }
    if (host.endsWith('.ts.net') || host.endsWith('.onrender.com')) return true;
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

export function requireAccessPin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const configuredPin = process.env.APP_ACCESS_PIN?.trim();
  if (!configuredPin) {
    next();
    return;
  }

  const headerPin = req.headers['x-app-pin'];
  const provided = Array.isArray(headerPin) ? headerPin[0] : headerPin;
  if (provided === configuredPin) {
    next();
    return;
  }

  res.status(401).json({
    error: 'Unauthorized: invalid or missing x-app-pin header',
  });
}
