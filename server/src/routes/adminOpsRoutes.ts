import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getVietnamToday, prisma } from '../lib/prisma';
import { requireAdmin } from '../middlewares/adminGuard';
import {
  getAdminOverview,
  listAdminTransactions,
  manualApproveAdminTransaction,
} from '../services/adminOpsService';

export const adminOpsRouter = Router();
adminOpsRouter.use(requireAdmin);

const manualApproveSchema = z.object({
  adminNote: z.string().trim().min(2, 'Vui lòng nhập ghi chú đối soát.').max(240),
});

// GET /api/admin/overview
adminOpsRouter.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/transactions
adminOpsRouter.get('/transactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const rawFilter = typeof req.query.filter === 'string' ? req.query.filter.toUpperCase() : 'ALL';
    const filter = (['ALL', 'PENDING', 'PAID', 'MANUAL', 'CANCELLED'].includes(rawFilter)
      ? rawFilter
      : 'ALL') as 'ALL' | 'PENDING' | 'PAID' | 'MANUAL' | 'CANCELLED';
    const page = Number(req.query.page || 1);
    const pageSize = Number(req.query.pageSize || 25);
    const isCsv = String(req.query.format || '').toLowerCase() === 'csv';

    if (isCsv) {
      const all = await listAdminTransactions({ search, filter, page: 1, pageSize: 100 });
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const header = 'OrderCode,Email,Plan,Cycle,AmountVND,Method,Status,ActivatedBy,GatewayRef,PaidAt,CreatedAt';
      const rows = all.items.map((tx) =>
        [
          tx.orderCode,
          escapeCsv(tx.userEmail || tx.userId),
          tx.plan,
          tx.billingCycle,
          String(tx.amountVnd),
          tx.paymentMethod,
          tx.status,
          escapeCsv(tx.activatedBy || ''),
          escapeCsv(tx.gatewayReference || ''),
          tx.paidAt || '',
          tx.createdAt,
        ].join(',')
      );
      const csv = `\uFEFF${[header, ...rows].join('\n')}`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="pixel-transactions-${getVietnamToday()}.csv"`);
      res.send(csv);
      return;
    }

    const result = await listAdminTransactions({ search, filter, page, pageSize });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/transactions/:orderCode/manual-approve
adminOpsRouter.post('/transactions/:orderCode/manual-approve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orderCode = String(req.params.orderCode || '').trim();
    const parsed = manualApproveSchema.parse(req.body ?? {});
    const adminEmail = (req.verifiedEmail || 'admin').trim().toLowerCase();
    const result = await manualApproveAdminTransaction({
      orderCode,
      adminEmail,
      adminNote: parsed.adminNote,
    });
    if (!result) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      return;
    }
    res.json({ ok: true, transaction: result.transaction, receipt: result.receipt });
  } catch (err) {
    if (err instanceof Error && err.message.includes('đã được kích hoạt')) {
      res.status(409).json({ error: err.message });
      return;
    }
    next(err);
  }
});

// GET /api/admin/errors
adminOpsRouter.get('/errors', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeResolved = req.query.includeResolved !== 'false';
    const source = typeof req.query.source === 'string' && ['CLIENT', 'SERVER', 'SECURITY'].includes(req.query.source.toUpperCase())
      ? req.query.source.toUpperCase()
      : undefined;

    const items = await prisma.systemErrorLog.findMany({
      where: {
        ...(includeResolved ? {} : { resolved: false }),
        ...(source ? { source } : {}),
      },
      orderBy: [{ resolved: 'asc' }, { lastSeenAt: 'desc' }],
      take: 100,
    });

    res.json({
      items: items.map((e) => ({
        ...e,
        lastSeenAt: e.lastSeenAt.toISOString(),
        createdAt: e.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/errors/:id/resolve
adminOpsRouter.patch('/errors/:id/resolve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || '').trim();
    const resolved = req.body?.resolved !== false;
    const updated = await prisma.systemErrorLog.update({
      where: { id },
      data: { resolved },
    });
    res.json({
      ok: true,
      item: {
        ...updated,
        lastSeenAt: updated.lastSeenAt.toISOString(),
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/errors/resolved
adminOpsRouter.delete('/errors/resolved', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await prisma.systemErrorLog.deleteMany({ where: { resolved: true } });
    res.json({ ok: true, deletedCount: deleted.count });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/feedbacks — Community & student product feedback feed
adminOpsRouter.get('/feedbacks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawCategory = typeof req.query.category === 'string' ? req.query.category.toUpperCase() : undefined;
    const category = rawCategory && ['FEATURE', 'BUG', 'UX', 'OTHER'].includes(rawCategory) ? rawCategory : undefined;
    const items = await prisma.productFeedback.findMany({
      where: category ? { category } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({
      items: items.map((f) => ({
        ...f,
        createdAt: f.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});
