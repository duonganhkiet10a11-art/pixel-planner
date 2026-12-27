import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getVietnamToday, prisma } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';
import { getOrCreateBillingUser } from '../services/subscriptionService';

export const userRouter = Router();

export type DailyEnergyLevel = 'HIGH' | 'NORMAL' | 'TIRED';

const dailyCheckinSchema = z.object({
  energyLevel: z.enum(['HIGH', 'NORMAL', 'TIRED']),
});

export function getRecommendedDeepWorkMinutes(level?: string | null): number {
  if (level === 'TIRED') return 25;
  if (level === 'HIGH') return 55;
  return 45;
}

function getPreviousDate(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) - 1));
  return dt.toISOString().slice(0, 10);
}

// GET /api/user/daily-checkin — Returns current user's focus streak & daily energy check-in state
userRouter.get('/daily-checkin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const today = getVietnamToday();
    const user = await getOrCreateBillingUser(ownerUid, req.verifiedEmail ?? null);
    const checkedInToday = user.lastCheckinDate === today;
    const yesterday = getPreviousDate(today);
    const effectiveStreak =
      user.lastCheckinDate === today || user.lastCheckinDate === yesterday ? user.focusStreak : 0;
    const energyLevel = checkedInToday ? (user.dailyEnergyLevel as DailyEnergyLevel | null) : null;

    res.json({
      focusStreak: effectiveStreak,
      lastCheckinDate: user.lastCheckinDate ?? null,
      dailyEnergyLevel: energyLevel,
      checkedInToday,
      recommendedDeepWorkMinutes: getRecommendedDeepWorkMinutes(energyLevel),
      today,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/user/daily-checkin — Records daily energy level and increments consecutive focus streak
userRouter.post('/daily-checkin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerUid = resolveOwnerUid(req);
    const { energyLevel } = dailyCheckinSchema.parse(req.body ?? {});
    const today = getVietnamToday();
    const yesterday = getPreviousDate(today);

    const existing = await getOrCreateBillingUser(ownerUid, req.verifiedEmail ?? null);
    let nextStreak = existing.focusStreak || 0;
    if (existing.lastCheckinDate === today) {
      nextStreak = Math.max(1, nextStreak);
    } else if (existing.lastCheckinDate === yesterday) {
      nextStreak = Math.max(1, nextStreak) + 1;
    } else {
      nextStreak = 1;
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        focusStreak: nextStreak,
        lastCheckinDate: today,
        dailyEnergyLevel: energyLevel,
      },
      select: {
        focusStreak: true,
        lastCheckinDate: true,
        dailyEnergyLevel: true,
      },
    });

    res.json({
      focusStreak: updated.focusStreak,
      lastCheckinDate: updated.lastCheckinDate,
      dailyEnergyLevel: updated.dailyEnergyLevel as DailyEnergyLevel,
      checkedInToday: true,
      recommendedDeepWorkMinutes: getRecommendedDeepWorkMinutes(updated.dailyEnergyLevel),
      today,
    });
  } catch (err) {
    next(err);
  }
});
