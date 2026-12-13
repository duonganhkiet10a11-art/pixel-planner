import type { NextFunction, Request, Response } from 'express';
import { isLocalhostRequest } from './requestAuth';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const CLOUDFLARE_TEST_SECRET_KEY = '1x0000000000000000000000000000000AA';

/**
 * Verify Cloudflare Turnstile token on sensitive auth & contact routes.
 * - Missing token -> HTTP 403 TURNSTILE_REQUIRED.
 * - Missing TURNSTILE_SECRET_KEY in local dev -> falls back to Cloudflare test secret key.
 */
export async function requireTurnstile(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = String(req.body?.turnstileToken || req.headers['x-turnstile-token'] || '').trim();
  if (!token) {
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
