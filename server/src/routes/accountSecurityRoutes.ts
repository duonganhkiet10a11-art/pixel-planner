import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { toUserMessage } from '../lib/zodVietnamese';
import { emitAiMessagesCleared, emitTasksSync } from '../lib/socket';
import { resolveOwnerUid } from '../lib/requestAuth';
import {
  beginTwoFactorSetup,
  deleteAccountData,
  disableTwoFactor,
  enableTwoFactor,
  resetWorkspaceData,
  revokeOtherSessions,
  touchCurrentSession,
  TwoFactorRateLimitError,
  verifyTwoFactorCode,
} from '../services/accountSecurityService';

export const accountSecurityRouter = Router();

const codeSchema = z.object({ code: z.string().trim().min(4).max(20) });
const setupSchema = z.object({ label: z.string().trim().max(120).optional() });
const deleteAccountSchema = z.object({
  confirmText: z.string().trim().min(3).max(120),
  code: z.string().trim().max(20).optional(),
});

function resolveAccountContext(req: Request) {
  const accountKey = req.verifiedUid || 'guest';
  const rawSid = req.headers['x-device-session-id'];
  const deviceSessionId =
    typeof rawSid === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(rawSid) ? rawSid : undefined;
  const userAgent = String(req.headers['user-agent'] || 'Unknown');
  const clientKey = `${req.ip || 'local'}:${deviceSessionId || 'no-sid'}`;
  return { accountKey, deviceSessionId, userAgent, clientKey };
}

// GET /api/account/status
accountSecurityRouter.get('/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accountKey, deviceSessionId, userAgent } = resolveAccountContext(req);
    const status = await touchCurrentSession(accountKey, userAgent, deviceSessionId);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// POST /api/account/2fa/setup
accountSecurityRouter.post('/2fa/setup', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accountKey } = resolveAccountContext(req);
    const { label } = setupSchema.parse(req.body ?? {});
    const out = await beginTwoFactorSetup(accountKey, label || (req.verifiedUid ? 'Tài khoản Cloud' : 'Workspace Local'));
    res.json(out);
  } catch (err) {
    next(err);
  }
});

// POST /api/account/2fa/enable
accountSecurityRouter.post('/2fa/enable', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accountKey, deviceSessionId } = resolveAccountContext(req);
    const { code } = codeSchema.parse(req.body ?? {});
    const out = await enableTwoFactor(accountKey, code, req.verifiedUid ? 'Tài khoản Cloud' : 'Workspace Local', deviceSessionId);
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: toUserMessage(err, 'Không thể kích hoạt 2FA.') });
  }
});

// POST /api/account/2fa/verify
accountSecurityRouter.post('/2fa/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accountKey, clientKey, deviceSessionId } = resolveAccountContext(req);
    const { code } = codeSchema.parse(req.body ?? {});
    const ok = await verifyTwoFactorCode(accountKey, code, clientKey, deviceSessionId);
    if (!ok) {
      res.status(400).json({ verified: false, code: 'ERR_2FA_INVALID', error: 'Mã xác thực 6 số hoặc mã dự phòng không đúng.' });
      return;
    }
    res.json({ verified: true });
  } catch (err) {
    if (err instanceof TwoFactorRateLimitError) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
      res.status(429).json({ verified: false, code: 'ERR_2FA_RATE_LIMITED', error: err.message, retryAfterSeconds: err.retryAfterSeconds });
      return;
    }
    next(err);
  }
});

// POST /api/account/2fa/disable
accountSecurityRouter.post('/2fa/disable', async (req: Request, res: Response) => {
  try {
    const { accountKey, clientKey } = resolveAccountContext(req);
    const { code } = codeSchema.parse(req.body ?? {});
    await disableTwoFactor(accountKey, code, clientKey);
    res.json({ disabled: true });
  } catch (err) {
    if (err instanceof TwoFactorRateLimitError) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
      res.status(429).json({ error: err.message, retryAfterSeconds: err.retryAfterSeconds });
      return;
    }
    res.status(400).json({ error: toUserMessage(err, 'Không thể tắt 2FA.') });
  }
});

// POST /api/account/sessions/revoke-others
accountSecurityRouter.post('/sessions/revoke-others', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accountKey, deviceSessionId, userAgent } = resolveAccountContext(req);
    const status = await revokeOtherSessions(accountKey, userAgent, deviceSessionId);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

// POST /api/account/reset-workspace
accountSecurityRouter.post('/reset-workspace', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    await resetWorkspaceData(ownerUid);
    emitTasksSync('deleted', undefined, ownerUid);
    emitAiMessagesCleared(ownerUid);
    res.json({ reset: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/account/delete
accountSecurityRouter.post('/delete', async (req: Request, res: Response) => {
  try {
    const { accountKey, clientKey } = resolveAccountContext(req);
    const ownerUid = resolveOwnerUid(req);
    const parsed = deleteAccountSchema.parse(req.body ?? {});
    const cleanConfirm = parsed.confirmText.toUpperCase();
    if (!['XOA TAI KHOAN', 'XÓA TÀI KHOẢN', 'DELETE'].includes(cleanConfirm) && !parsed.confirmText.includes('@')) {
      res.status(400).json({ code: 'ERR_DELETE_CONFIRM', error: 'Vui lòng nhập đúng cụm xác nhận "XOA TAI KHOAN" hoặc email tài khoản.' });
      return;
    }
    await deleteAccountData(accountKey, parsed.code, clientKey);
    emitTasksSync('deleted', undefined, ownerUid);
    emitAiMessagesCleared(ownerUid);
    res.json({ deleted: true });
  } catch (err) {
    if (err instanceof TwoFactorRateLimitError) {
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
      res.status(429).json({ error: err.message, retryAfterSeconds: err.retryAfterSeconds });
      return;
    }
    res.status(400).json({ error: toUserMessage(err, 'Không thể xóa tài khoản.') });
  }
});
