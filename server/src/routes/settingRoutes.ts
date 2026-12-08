import { Router, Request, Response, NextFunction } from 'express';
import { maskSecret, upsertEnvKeys } from '../lib/envFile';
import { prisma } from '../lib/prisma';
import { requireAccessPin } from '../lib/security';
import { emitSettingsSync } from '../lib/socket';
import { updateApiKeySchema, updateSettingsSchema } from '../schemas/apiSchemas';

export const settingRouter = Router();

// GET /api/settings/api-key-status
settingRouter.get('/api-key-status', (_req: Request, res: Response) => {
  const key = process.env.GEMINI_API_KEY?.trim() || '';
  res.json({
    configured: Boolean(key),
    maskedKey: maskSecret(key),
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

// GET /api/settings
settingRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

// PUT /api/settings
settingRouter.put('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = updateSettingsSchema.parse(req.body);
    const settings = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: parsed,
      create: { id: 1, ...parsed },
    });
    emitSettingsSync(settings);
    res.json(settings);
  } catch (err) {
    next(err);
  }
});
