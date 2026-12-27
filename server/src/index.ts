import fs from 'fs';
import http from 'http';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import morgan from 'morgan';
import { ZodError } from 'zod';
import { toUserMessage, zodErrorToVietnamese } from './lib/zodVietnamese';
import { initSocketServer } from './lib/socket';
import { isAllowedOrigin } from './lib/security';
import { createRateLimiter } from './lib/rateLimit';
import { attachVerifiedAuth, enforceTenantAndSecurity, guardSessionOwnership, rejectSpoofedUserId } from './lib/requestAuth';
import { initVapid } from './lib/vapid';
import { startReminderCron } from './cron/reminderCron';
import { startBackupCron } from './cron/backupCron';
import { taskRouter } from './routes/taskRoutes';
import { aiRouter } from './routes/aiRoutes';
import { settingRouter } from './routes/settingRoutes';
import { pushRouter } from './routes/pushRoutes';
import { backupRouter } from './routes/backupRoutes';
import { guideRouter } from './routes/guideRoutes';
import { chatSessionRouter } from './routes/chatSessionRoutes';
import { fileParseRouter } from './routes/fileParseRoutes';
import { localAiRouter } from './routes/localAiRoutes';
import { feedbackRouter, supportRouter } from './routes/feedbackRoutes';
import { accountSecurityRouter } from './routes/accountSecurityRoutes';
import { authOtpRouter } from './routes/authOtpRoutes';
import { adminBroadcastRouter } from './routes/adminBroadcastRoutes';
import { adminOpsRouter } from './routes/adminOpsRoutes';
import { billingRouter } from './routes/billingRoutes';
import { systemRouter } from './routes/systemRoutes';
import { userRouter } from './routes/userRoutes';
import { analyticsRouter } from './routes/analyticsRoutes';
import { requireAdmin } from './middlewares/adminGuard';
import { recordSystemError } from './services/errorLogService';
import { prisma } from './lib/prisma';
import { installOfflineEgressFirewall, setOfflineLockState } from './services/offlineEgressGuard';

dotenv.config();
installOfflineEgressFirewall();
void prisma.userSetting
  .findUnique({ where: { id: 1 }, select: { localOnlyLock: true } })
  .then((s) => {
    if (s?.localOnlyLock) setOfflineLockState(true);
  })
  .catch(() => {});
initVapid();
startReminderCron();
startBackupCron();

const app = express();
app.set('trust proxy', 1);
const httpServer = http.createServer(app);
initSocketServer(httpServer);

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

app.use(
  helmet({
    hidePoweredBy: true,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://apis.google.com', 'https://www.gstatic.com', 'https://challenges.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://lh3.googleusercontent.com'],
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'", 'https:', 'wss:', 'ws:'],
        frameSrc: ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com', 'https://challenges.cloudflare.com'],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    xContentTypeOptions: true,
    referrerPolicy: { policy: 'no-referrer' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin not allowed by CORS: ${origin}`));
      }
    },
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use('/api/support', express.json({ limit: '8mb' }));
app.use('/api/backup', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '1mb' }));

const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 180 });
const authRouteLimiter = createRateLimiter({ windowMs: 60_000, max: 35, message: 'Thao tác xác thực quá nhanh, vui lòng đợi 1 phút.' });
const billingLimiter = createRateLimiter({ windowMs: 60_000, max: 40, message: 'Thao tác thanh toán quá nhanh, vui lòng đợi 1 phút.' });
const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 40, message: 'Bạn gửi yêu cầu AI hơi nhanh, vui lòng đợi vài giây.' });
const uploadLimiter = createRateLimiter({ windowMs: 60_000, max: 20, message: 'Giới hạn tải tệp tối đa 20 lần/phút.' });
const feedbackLimiter = createRateLimiter({ windowMs: 60_000, max: 10, message: 'Bạn gửi góp ý quá nhanh, vui lòng đợi 1 phút.' });

app.get(['/health', '/api/health'], (_req: Request, res: Response) => {
  res.json({ status: 'ok', version: '1.0.2', timestamp: new Date() });
});

app.use('/api', apiLimiter, attachVerifiedAuth, rejectSpoofedUserId, guardSessionOwnership, enforceTenantAndSecurity);

app.use('/api/tasks', taskRouter);
app.use('/api/user', userRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/ai', aiLimiter, aiRouter);
app.use('/api/ai', aiLimiter, localAiRouter);
app.use('/api/settings', settingRouter);
app.use('/api/push', pushRouter);
app.use('/api/backup', uploadLimiter, backupRouter);
app.use('/api/guide', guideRouter);
app.use('/api/chat', chatSessionRouter);
app.use('/api/chat-sessions', chatSessionRouter);
app.use('/api/chat', uploadLimiter, fileParseRouter);
app.use('/api/feedback', feedbackLimiter, feedbackRouter);
app.use('/api/support', feedbackLimiter, supportRouter);
app.use('/api/account', apiLimiter, accountSecurityRouter);
app.use('/api/auth', authRouteLimiter, authOtpRouter);
app.use('/api/system', systemRouter);
app.use('/api/admin', apiLimiter, requireAdmin, adminOpsRouter, adminBroadcastRouter);
app.use('/api/billing', billingLimiter, billingRouter);

if (process.env.NODE_ENV === 'production' || process.env.RENDER === 'true') {
  const candidates = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ];
  const clientDistPath = candidates.find((p) => fs.existsSync(p));
  if (clientDistPath) {
    app.use(express.static(clientDistPath));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
    console.log(`[server] Serving static frontend from ${clientDistPath}`);
  }
}

app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    const { message, details } = zodErrorToVietnamese(err);
    res.status(400).json({ error: message, code: 'ERR_VALIDATION', details });
    return;
  }
  const errType = (err as { type?: string } | null)?.type;
  if (errType === 'entity.parse.failed') {
    res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ. Vui lòng thử lại.', code: 'ERR_VALIDATION' });
    return;
  }
  if (errType === 'entity.too.large') {
    res.status(413).json({ error: 'Dữ liệu gửi lên quá lớn.', code: 'ERR_VALIDATION' });
    return;
  }
  console.error('[server error]', err);
  void recordSystemError({
    source: 'SERVER',
    level: 'ERROR',
    message: err instanceof Error ? err.message : toUserMessage(err, 'Internal server error'),
    stackTrace: err instanceof Error ? err.stack : undefined,
    route: req.originalUrl,
    userId: req.verifiedUid ?? null,
    userEmail: req.verifiedEmail ?? null,
  }).catch(() => {});
  const isProd = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  res.status(500).json({
    error: isProd ? 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.' : toUserMessage(err, 'Lỗi máy chủ.'),
    code: 'ERR_SERVER_BUSY',
  });
});

httpServer.listen(PORT, HOST, () => {
  console.log(`[server] HTTP + Socket.io running on http://${HOST}:${PORT}`);
});
