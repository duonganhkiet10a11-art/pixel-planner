import fs from 'node:fs';
import { Router, Request, Response, NextFunction } from 'express';
import { maskSecret, upsertEnvKeys } from '../lib/envFile';
import { prisma } from '../lib/prisma';
import { requireAccessPin } from '../lib/security';
import { emitSettingsSync } from '../lib/socket';
import { updateApiKeySchema, updateSettingsSchema } from '../schemas/apiSchemas';
import { setOfflineLockState } from '../services/offlineEgressGuard';
import { isRestrictedLocalAiTarget } from '../services/webContextService';

export const settingRouter = Router();

// GET /api/settings/api-key-status
settingRouter.get('/api-key-status', (_req: Request, res: Response) => {
  const key = process.env.GEMINI_API_KEY?.trim() || '';
  res.json({
    configured: Boolean(key),
    maskedKey: maskSecret(key),
  });
});

async function probeEndpoint(url: string): Promise<boolean> {
  if (isRestrictedLocalAiTarget(url)) return false;
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

// GET /api/settings/ai-provider-status
settingRouter.get('/ai-provider-status', async (_req: Request, res: Response) => {
  const setting = await prisma.userSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const rewriteDocker = (url: string) =>
    fs.existsSync('/.dockerenv')
      ? url.replace(/^http:\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/i, 'http://host.docker.internal')
      : url;
  const localOrigin = (() => {
    try { return new URL(setting.localAiUrl).origin; } catch { return 'http://127.0.0.1:3002'; }
  })();
  const freellmTarget = rewriteDocker(setting.aiProvider === 'ollama' ? 'http://127.0.0.1:3002/readyz' : `${localOrigin}/readyz`);
  const ollamaTarget = rewriteDocker(setting.aiProvider === 'ollama' ? `${localOrigin}/api/tags` : 'http://127.0.0.1:11434/api/tags');
  const [freellmapiOk, ollamaOk] = await Promise.all([probeEndpoint(freellmTarget), probeEndpoint(ollamaTarget)]);
  res.json({
    gemini: { connected: Boolean(process.env.GEMINI_API_KEY?.trim()) },
    freellmapi: { connected: freellmapiOk, url: setting.localAiUrl },
    ollama: { connected: ollamaOk },
  });
});

// PUT /api/settings/api-key
settingRouter.put('/api-key', requireAccessPin, (req: Request, res: Response, next: NextFunction) => {
  try {
    const { apiKey } = updateApiKeySchema.parse(req.body);
    process.env.GEMINI_API_KEY = apiKey;
    upsertEnvKeys({ GEMINI_API_KEY: apiKey });
    res.json({
      configured: Boolean(apiKey),
      maskedKey: maskSecret(apiKey),
    });
  } catch (err) {
    next(err);
  }
});

function serializeSettings(row: Awaited<ReturnType<typeof prisma.userSetting.upsert>>) {
  let parsedPriorities: string[] = [];
  try {
    const raw = JSON.parse(row.topPriorities || '[]');
    if (Array.isArray(raw)) parsedPriorities = raw.map(String);
  } catch {
    parsedPriorities = [];
  }
  return { ...row, topPriorities: parsedPriorities };
}

// GET /api/settings
settingRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    res.json(serializeSettings(settings));
  } catch (err) {
    next(err);
  }
});

// PUT /api/settings
settingRouter.put('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { topPriorities, ...rest } = updateSettingsSchema.parse(req.body);
    const dbData = {
      ...rest,
      ...(topPriorities !== undefined
        ? { topPriorities: JSON.stringify(topPriorities) }
        : {}),
    };
    const settings = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: dbData,
      create: { id: 1, ...dbData },
    });
    setOfflineLockState(Boolean(settings.localOnlyLock));
    const out = serializeSettings(settings);
    emitSettingsSync(out as unknown as typeof settings);
    res.json(out);
  } catch (err) {
    next(err);
  }
});
