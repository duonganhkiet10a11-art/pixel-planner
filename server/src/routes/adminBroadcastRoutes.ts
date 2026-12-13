import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { timingSafeStringEqual } from '../lib/security';
import { buildReleaseDigestEmailHtml } from '../services/emailTemplates';
import { sendEmailSafely, type SendMailResult } from '../services/mailerService';

export const adminBroadcastRouter = Router();

const DEFAULT_HIGHLIGHTS = [
  'Bố cục Hermès 1-Mục-1-Trang & Trục giờ Ca Đêm vắt qua 00:00 liền mạch',
  'J.A.R.V.I.S. Voice HUD 3 vòng quỹ đạo phản hồi biên độ giọng nói thực',
  'Brain Dump Inbox, Deep Work Protocol, Disk Organizer & AI Web Auditor',
  'Bảo mật 3 lớp mới: Kiểm tra MX + OTP 6 số Luxury + Cloudflare Turnstile',
];

const broadcastSchema = z.object({
  testEmail: z.string().trim().email().optional(),
  version: z.string().trim().min(3).max(24).default('1.0.2'),
  releaseUrl: z.string().trim().url().default('https://pixel-planner-153.web.app/?view=workspace'),
  highlights: z.array(z.string().trim().min(3).max(200)).min(1).max(8).optional(),
  dryRun: z.boolean().default(false),
});

function hasValidAdminSecret(req: Request): boolean {
  const configured = String(process.env.ADMIN_SECRET || '').trim();
  const provided = String(req.headers['x-admin-secret'] || '').trim();
  if (!configured || !provided) return false;
  return timingSafeStringEqual(configured, provided);
}

// POST /api/admin/broadcast-update — Protected release digest broadcaster
adminBroadcastRouter.post('/broadcast-update', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!hasValidAdminSecret(req)) {
      res.status(403).json({
        error: 'Thiếu hoặc sai mã xác thực ADMIN_SECRET.',
        code: 'ADMIN_FORBIDDEN',
      });
      return;
    }

    const parsed = broadcastSchema.parse(req.body ?? {});
    const highlights = parsed.highlights ?? DEFAULT_HIGHLIGHTS;

    if (parsed.testEmail) {
      if (parsed.dryRun) {
        res.json({ ok: true, dryRun: true, recipients: [parsed.testEmail], version: parsed.version });
        return;
      }
      const html = buildReleaseDigestEmailHtml({
        version: parsed.version,
        recipientName: parsed.testEmail.split('@')[0],
        releaseUrl: parsed.releaseUrl,
        highlights,
      });
      const mail = await sendEmailSafely({
        to: parsed.testEmail,
        subject: `[Pixel Planner v${parsed.version}] Nâng cấp J.A.R.V.I.S. Co-Pilot & Bảo mật 3 lớp`,
        html,
        text: `Pixel Planner v${parsed.version} da san sang tai ${parsed.releaseUrl}`,
      });
      res.json({ ok: true, sentCount: 1, mode: mail.mode, recipients: [parsed.testEmail] });
      return;
    }

    const subscribers = await prisma.emailAuthAccount.findMany({
      where: { isVerified: true, releaseEmailsOptIn: true },
      select: { email: true, fullName: true },
    });

    if (parsed.dryRun) {
      res.json({
        ok: true,
        dryRun: true,
        recipientCount: subscribers.length,
        version: parsed.version,
      });
      return;
    }

    let sentCount = 0;
    let lastMode: SendMailResult['mode'] = 'unconfigured';
    for (const sub of subscribers) {
      const html = buildReleaseDigestEmailHtml({
        version: parsed.version,
        recipientName: sub.fullName,
        releaseUrl: parsed.releaseUrl,
        highlights,
      });
      const mail = await sendEmailSafely({
        to: sub.email,
        subject: `[Pixel Planner v${parsed.version}] Nâng cấp mới đã sẵn sàng`,
        html,
        text: `Pixel Planner v${parsed.version} da san sang tai ${parsed.releaseUrl}`,
      });
      lastMode = mail.mode;
      if (mail.sent) sentCount += 1;
    }

    res.json({ ok: true, sentCount, mode: lastMode, version: parsed.version });
  } catch (err) {
    next(err);
  }
});
