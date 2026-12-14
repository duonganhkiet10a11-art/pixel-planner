import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { resolveOwnerUid } from '../lib/requestAuth';
import { requireTurnstile } from '../lib/verifyTurnstile';
import { buildSupportTicketEmailHtml, escapeHtml } from '../services/emailTemplates';
import { resolveSupportInbox, sendEmailSafely, type MailAttachmentPayload } from '../services/mailerService';

export const feedbackRouter = Router();
export const supportRouter = Router();

const TELEMETRY_COOLDOWN_MS = 5 * 60_000;
const telemetryDedup = new Map<string, number>();

const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  dataUrl: z.string().min(20).max(2_900_000),
});

const createFeedbackSchema = z.object({
  category: z.enum(['feedback', 'bug', 'feature']).default('feedback'),
  contact: z.string().trim().max(160).optional(),
  senderEmail: z.string().trim().max(160).optional(),
  message: z.string().trim().min(5, 'Vui lòng nhập nội dung góp ý ít nhất 5 ký tự.').max(3000),
  source: z.string().trim().max(40).default('web'),
  pageContext: z.string().trim().max(180).default('Feedback Form'),
  deviceInfo: z.string().trim().max(180).default('Web'),
  language: z.enum(['vi', 'en', 'ja']).default('vi'),
  attachments: z.array(attachmentSchema).max(3).default([]),
});

const supportTicketSchema = z.object({
  category: z.enum(['feedback', 'bug', 'feature']).default('bug'),
  senderEmail: z.string().trim().max(160).optional(),
  message: z.string().trim().min(5, 'Vui lòng mô tả chi tiết ít nhất 5 ký tự.').max(3000),
  pageContext: z.string().trim().max(180).default('Unknown'),
  deviceInfo: z.string().trim().max(180).default('Unknown'),
  language: z.enum(['vi', 'en', 'ja']).default('vi'),
  attachments: z.array(attachmentSchema).max(3).default([]),
});

const telemetrySchema = z.object({
  message: z.string().trim().min(1).max(600),
  stack: z.string().trim().max(1200).optional(),
  pageContext: z.string().trim().max(180).default('Unknown'),
  deviceInfo: z.string().trim().max(180).default('Unknown'),
  language: z.enum(['vi', 'en', 'ja']).default('vi'),
});

function parseBase64Images(items: Array<z.infer<typeof attachmentSchema>>): MailAttachmentPayload[] {
  const out: MailAttachmentPayload[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const match = item.dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) continue;
    const buf = Buffer.from(match[2], 'base64');
    if (buf.byteLength === 0 || buf.byteLength > 2 * 1024 * 1024) continue;
    const safeName = item.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60) || `screenshot-${i + 1}.png`;
    out.push({ filename: safeName, content: buf, contentType: match[1] });
  }
  return out;
}

const productFeedbackSchema = z.object({
  category: z.enum(['FEATURE', 'BUG', 'UX', 'OTHER']).default('FEATURE'),
  rating: z.number().int().min(1).max(5).default(5),
  message: z.string().trim().min(4, 'Vui lòng chia sẻ cảm nhận tối thiểu 4 ký tự.').max(2000),
});

// POST /api/feedback/product — Save structured rating + product feedback to ProductFeedback table
feedbackRouter.post('/product', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = productFeedbackSchema.parse(req.body ?? {});
    const userId = req.verifiedUid || resolveOwnerUid(req);
    const userRow = req.verifiedUid
      ? await prisma.user.findUnique({ where: { id: req.verifiedUid }, select: { email: true, plan: true } })
      : null;

    const created = await prisma.productFeedback.create({
      data: {
        userId,
        userEmail: req.verifiedEmail ?? userRow?.email ?? null,
        userPlan: userRow?.plan ?? 'FREE',
        category: parsed.category,
        rating: parsed.rating,
        message: parsed.message,
      },
    });

    res.status(201).json({
      ok: true,
      feedback: {
        ...created,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/feedback
feedbackRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await prisma.feedbackReport.count();
    res.json({ count });
  } catch (err) {
    next(err);
  }
});

// POST /api/feedback — Unified persistence + mail forwarding to admin inbox for all categories (feedback, bug, feature)
feedbackRouter.post('/', requireTurnstile, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createFeedbackSchema.parse(req.body ?? {});
    const replyContact = parsed.senderEmail || parsed.contact || null;
    const attachments = parseBase64Images(parsed.attachments);
    const created = await prisma.feedbackReport.create({
      data: {
        category: parsed.category,
        contact: replyContact,
        message: parsed.message.slice(0, 2000),
        source: parsed.source,
      },
    });

    const targetEmail = resolveSupportInbox();
    const html = buildSupportTicketEmailHtml({
      ticketId: created.id,
      category: parsed.category,
      senderEmail: replyContact || undefined,
      message: parsed.message,
      pageContext: parsed.pageContext,
      deviceInfo: parsed.deviceInfo,
      language: parsed.language,
      attachmentCount: attachments.length,
    });
    const mail = await sendEmailSafely({
      to: targetEmail,
      replyTo: replyContact && replyContact.includes('@') ? replyContact : undefined,
      subject: `[Pixel Planner · ${parsed.category.toUpperCase()}] #${created.id.slice(0, 8)} (${parsed.pageContext})`,
      html,
      text: `${parsed.category}: ${parsed.message}\nContact: ${replyContact || 'N/A'}\nSource: ${parsed.source}`,
      attachments,
    });

    res.status(201).json({
      ok: true,
      id: created.id,
      targetEmail,
      mailMode: mail.mode,
      attachmentCount: attachments.length,
      createdAt: created.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/feedback/:id
feedbackRouter.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || '');
    await prisma.feedbackReport.deleteMany({ where: { id } });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

// POST /api/support/ticket — 1-touch DPO/Bug report with screenshots + page context to kiet135555@gmail.com
supportRouter.post('/ticket', requireTurnstile, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = supportTicketSchema.parse(req.body ?? {});
    const attachments = parseBase64Images(parsed.attachments);
    const created = await prisma.feedbackReport.create({
      data: {
        category: parsed.category,
        contact: parsed.senderEmail || null,
        message: `[${parsed.pageContext} | ${parsed.deviceInfo} | ${parsed.language}] ${parsed.message}`.slice(0, 2000),
        source: 'support-ticket',
      },
    });

    const html = buildSupportTicketEmailHtml({
      ticketId: created.id,
      category: parsed.category,
      senderEmail: parsed.senderEmail,
      message: parsed.message,
      pageContext: parsed.pageContext,
      deviceInfo: parsed.deviceInfo,
      language: parsed.language,
      attachmentCount: attachments.length,
    });

    const targetEmail = resolveSupportInbox();
    const mail = await sendEmailSafely({
      to: targetEmail,
      replyTo: parsed.senderEmail && parsed.senderEmail.includes('@') ? parsed.senderEmail : undefined,
      subject: `[Pixel Planner · ${parsed.category.toUpperCase()}] #${created.id.slice(0, 8)} (${parsed.pageContext})`,
      html,
      text: `${parsed.category}: ${parsed.message}\nPage: ${parsed.pageContext}\nDevice: ${parsed.deviceInfo}\nFrom: ${parsed.senderEmail || 'N/A'}`,
      attachments,
    });

    res.status(201).json({
      ok: true,
      id: created.id,
      targetEmail,
      mailMode: mail.mode,
      attachmentCount: attachments.length,
      createdAt: created.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/support/telemetry — Deduplicated silent client runtime error telemetry
supportRouter.post('/telemetry', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = telemetrySchema.parse(req.body ?? {});
    const sig = `${parsed.pageContext}:${parsed.message.slice(0, 120)}`;
    const now = Date.now();
    if (telemetryDedup.size > 500) {
      for (const [k, ts] of telemetryDedup.entries()) {
        if (now - ts > TELEMETRY_COOLDOWN_MS) telemetryDedup.delete(k);
      }
    }
    const lastTs = telemetryDedup.get(sig);
    if (lastTs && now - lastTs < TELEMETRY_COOLDOWN_MS) {
      res.json({ ok: true, deduplicated: true });
      return;
    }
    telemetryDedup.set(sig, now);

    console.warn(`[client-telemetry] (${parsed.pageContext} | ${parsed.deviceInfo}) ${parsed.message}`);
    await sendEmailSafely({
      to: resolveSupportInbox(),
      subject: `[Pixel Planner Telemetry] ${parsed.message.slice(0, 64)}`,
      html: `<div style="font-family:sans-serif;padding:16px"><h3>Client Error Telemetry</h3><p><b>Page:</b> ${escapeHtml(parsed.pageContext)}</p><p><b>Device:</b> ${escapeHtml(parsed.deviceInfo)} (${escapeHtml(parsed.language)})</p><pre style="background:#f5f2ed;padding:12px;border-radius:8px;white-space:pre-wrap">${escapeHtml(parsed.message)}\n\n${escapeHtml(parsed.stack || '')}</pre></div>`,
      text: `${parsed.pageContext} | ${parsed.deviceInfo}\n${parsed.message}\n${parsed.stack || ''}`,
    });

    res.json({ ok: true, forwarded: true });
  } catch (err) {
    next(err);
  }
});
