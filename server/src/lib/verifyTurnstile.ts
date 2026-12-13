import type { NextFunction, Request, Response } from 'express';
import { isLocalhostRequest } from './requestAuth';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const CLOUDFLARE_TEST_SECRET_KEY = '1x0000000000000000000000000000000AA';
const BYPASS_WINDOW_MS = 15 * 60_000;
const BYPASS_MAX_REQUESTS = 3;
const bypassAttempts = new Map<string, number[]>();

function allowNetworkBypassRequest(req: Request): { allowed: boolean; retryAfterSec?: number } {
  const emailKey = String(req.body?.email || req.body?.senderEmail || req.body?.contact || '').trim().toLowerCase();
  const key = `${req.ip || 'unknown'}:${emailKey || 'anon'}`;
  const now = Date.now();
  const prev = (bypassAttempts.get(key) || []).filter((ts) => now - ts < BYPASS_WINDOW_MS);
  if (prev.length >= BYPASS_MAX_REQUESTS) {
    const oldest = prev[0] ?? now;
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((oldest + BYPASS_WINDOW_MS - now) / 1000)) };
  }
  prev.push(now);
  bypassAttempts.set(key, prev);
  if (bypassAttempts.size > 500) {
    for (const [k, list] of bypassAttempts.entries()) {
      if (list.every((ts) => now - ts >= BYPASS_WINDOW_MS)) bypassAttempts.delete(k);
    }
  }
  return { allowed: true };
}

/**
 * Verify Cloudflare Turnstile token on sensitive auth & contact routes.
 * - Accepts turnstileBypassReason === 'network_unreachable' with strict 3 req / 15m per IP+email rate limit.
 * - Missing token without valid bypass -> HTTP 403 ERR_TURNSTILE_REQUIRED.
 */
export async function requireTurnstile(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = String(req.body?.turnstileToken || req.headers['x-turnstile-token'] || '').trim();
  const bypassReason = String(req.body?.turnstileBypassReason || req.headers['x-turnstile-bypass'] || '').trim();

  if (!token) {
    if (bypassReason === 'network_unreachable') {
      const check = allowNetworkBypassRequest(req);
      if (!check.allowed) {
        if (check.retryAfterSec) res.setHeader('Retry-After', String(check.retryAfterSec));
        res.status(429).json({
          error: 'Bạn gửi quá 3 yêu cầu dự phòng trong 15 phút. Vui lòng thử lại sau.',
          code: 'ERR_RATE_LIMITED',
          retryAfterSeconds: check.retryAfterSec,
        });
        return;
      }
      res.locals.turnstileBypassed = true;
      next();
      return;
    }
    res.status(403).json({
      error: 'Thiếu mã xác thực chống bot Cloudflare Turnstile.',
      code: 'ERR_TURNSTILE_REQUIRED',
    });
    return;
  }

  const configuredSecret = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
  const isProd = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  const isDummyLocalToken = token.startsWith('XXXX.DUMMY.TOKEN') && isLocalhostRequest(req) && !isProd;

  const secret = isDummyLocalToken
    ? CLOUDFLARE_TEST_SECRET_KEY
    : configuredSecret || (!isProd ? CLOUDFLARE_TEST_SECRET_KEY : '');

  if (!secret) {
    res.status(503).json({
      error: 'Máy chủ chưa cấu hình TURNSTILE_SECRET_KEY.',
      code: 'ERR_TURNSTILE_MISCONFIGURED',
    });
    return;
  }

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);
    if (req.ip) form.set('remoteip', req.ip);

    const verifyRes = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(4500),
    });

    const data = (await verifyRes.json().catch(() => ({}))) as {
      success?: boolean;
      'error-codes'?: string[];
    };

    if (!verifyRes.ok || !data.success) {
      res.status(403).json({
        error: 'Xác thực Cloudflare Turnstile không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.',
        code: 'ERR_TURNSTILE_FAILED',
      });
      return;
    }

    next();
  } catch {
    res.status(403).json({
      error: 'Không thể kết nối xác thực Cloudflare Turnstile. Vui lòng thử lại.',
      code: 'ERR_TURNSTILE_VERIFY_ERROR',
    });
  }
}
