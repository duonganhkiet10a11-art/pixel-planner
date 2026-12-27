import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { isEmailInAdminAllowlist } from '../src/middlewares/adminGuard';

dotenv.config();

const QA_EMAIL = 'qa.ultra.pixel@gmail.com';
const QA_USER_ID = 'qa-ultra-pixel';
const QA_ORDER_CODE = 'PPQAULTRA2026';

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  if (isEmailInAdminAllowlist(QA_EMAIL)) {
    throw new Error('SECURITY_GUARD: QA account must never be in admin allowlist.');
  }

  const rawPassword = String(process.env.QA_ULTRA_PASSWORD || '').trim();
  const effectivePassword = rawPassword || crypto.randomBytes(18).toString('base64url');
  if (!rawPassword) {
    console.warn('[seed-qa-ultra] QA_ULTRA_PASSWORD not set — using ephemeral random password for local record.');
  }

  const prisma = new PrismaClient();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  try {
    await prisma.emailAuthAccount.upsert({
      where: { email: QA_EMAIL },
      update: {
        fullName: 'QA Ultra Pixel',
        passwordHash: hashPassword(effectivePassword),
        isVerified: true,
      },
      create: {
        email: QA_EMAIL,
        fullName: 'QA Ultra Pixel',
        passwordHash: hashPassword(effectivePassword),
        isVerified: true,
      },
    });

    const user = await prisma.user.upsert({
      where: { id: QA_USER_ID },
      update: {
        email: QA_EMAIL,
        plan: 'ULTRA_PRO',
        planCycle: 'YEARLY',
        planExpiresAt: expiresAt,
      },
      create: {
        id: QA_USER_ID,
        email: QA_EMAIL,
        plan: 'ULTRA_PRO',
        planCycle: 'YEARLY',
        planExpiresAt: expiresAt,
        focusStreak: 5,
      },
    });

    await prisma.billingTransaction.upsert({
      where: { orderCode: QA_ORDER_CODE },
      update: {
        userId: user.id,
        userEmailSnapshot: QA_EMAIL,
        plan: 'ULTRA_PRO',
        billingCycle: 'YEARLY',
        planDurationDays: 365,
        amountVnd: 1490000,
        paymentMethod: 'ADMIN_MANUAL',
        status: 'PAID',
        paidAt: now,
        expiresAt,
      },
      create: {
        orderCode: QA_ORDER_CODE,
        userId: user.id,
        userEmailSnapshot: QA_EMAIL,
        plan: 'ULTRA_PRO',
        billingCycle: 'YEARLY',
        planDurationDays: 365,
        amountVnd: 1490000,
        paymentMethod: 'ADMIN_MANUAL',
        status: 'PAID',
        paidAt: now,
        expiresAt,
      },
    });

    console.log(
      JSON.stringify({
        ok: true,
        email: QA_EMAIL,
        userId: user.id,
        plan: user.plan,
        planCycle: user.planCycle,
        isAdmin: false,
        emailVerified: true,
        expiresAt: expiresAt.toISOString(),
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed-qa-ultra] failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
