import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';
import { getVapidPublicKey, sendPushToAll } from '../lib/vapid';
import { pushSubscribeSchema, pushUnsubscribeSchema } from '../schemas/apiSchemas';

export const pushRouter = Router();

// GET /api/push/vapid-public-key
pushRouter.get('/vapid-public-key', (_req: Request, res: Response) => {
  const publicKey = getVapidPublicKey();
  res.json({ publicKey });
});

// GET /api/push/subscriptions
pushRouter.get('/subscriptions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const list = await prisma.pushSubscription.findMany({
      where: { ownerUid },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      list.map((item) => ({
        id: item.id,
        deviceType: item.deviceType,
        endpointPreview: `${item.endpoint.slice(0, 38)}...`,
        createdAt: item.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

// DELETE /api/push/subscriptions/:id
pushRouter.delete('/subscriptions/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    await prisma.pushSubscription.deleteMany({
      where: { id: String(req.params.id), ownerUid },
    });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/push/subscribe
pushRouter.post('/subscribe', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const parsed = pushSubscribeSchema.parse(req.body);
    const p256dh = 'keys' in parsed ? parsed.keys.p256dh : parsed.p256dh;
    const auth = 'keys' in parsed ? parsed.keys.auth : parsed.auth;
    const deviceType = parsed.deviceType ?? 'web';

    const saved = await prisma.pushSubscription.upsert({
      where: { endpoint: parsed.endpoint },
      update: { ownerUid, p256dh, auth, deviceType },
      create: { ownerUid, endpoint: parsed.endpoint, p256dh, auth, deviceType },
    });

    res.status(201).json({ subscribed: true, id: saved.id });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/push/unsubscribe
pushRouter.delete('/unsubscribe', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const parsed = pushUnsubscribeSchema.parse(req.body);
    await prisma.pushSubscription.deleteMany({
      where: { endpoint: parsed.endpoint, ownerUid },
    });
    res.json({ unsubscribed: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/push/test
pushRouter.post('/test', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const setting = await prisma.userSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const companion = setting.companionName?.trim() || 'Claude';
    const isNightShift = setting.workStartHour > setting.workEndHour;
    const shiftText = isNightShift
      ? `Ca Đêm (${setting.workStartHour}–${setting.workEndHour})`
      : `Ca Ngày (${setting.workStartHour}–${setting.workEndHour})`;
    const title = `${companion} · Pixel Planner đã sẵn sàng nhắc lịch!`;
    const body = `Đang đồng bộ theo ${shiftText} · Đỉnh năng lượng ${setting.energyPeak}. Cứ giữ nhịp tập trung nhẹ nhàng nhé!`;

    const result = await sendPushToAll({
      title,
      body,
      url: '/?view=workspace',
      tag: 'pixel-planner-test',
    });

    res.json({ ...result, title, body });
  } catch (err) {
    next(err);
  }
});
