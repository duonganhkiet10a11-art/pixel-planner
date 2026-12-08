import * as webpushModule from 'web-push';
import { upsertEnvKeys } from './envFile';
import { prisma } from './prisma';

const webpush = ((
  webpushModule as unknown as { default?: typeof webpushModule }
).default ?? webpushModule) as typeof webpushModule;

const DEFAULT_VAPID_SUBJECT = 'mailto:admin@pixelplanner.local';

let cachedPublicKey = '';
let initialized = false;

export function initVapid(): string {
  if (initialized && cachedPublicKey) return cachedPublicKey;

  let publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || '';
  let privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || '';
  const subject = process.env.VAPID_SUBJECT?.trim() || DEFAULT_VAPID_SUBJECT;

  if (!publicKey || !privateKey) {
    const keys = webpush.generateVAPIDKeys();
    publicKey = keys.publicKey;
    privateKey = keys.privateKey;

    process.env.VAPID_PUBLIC_KEY = publicKey;
    process.env.VAPID_PRIVATE_KEY = privateKey;
    process.env.VAPID_SUBJECT = subject;

    upsertEnvKeys({
      VAPID_SUBJECT: subject,
      VAPID_PUBLIC_KEY: publicKey,
      VAPID_PRIVATE_KEY: privateKey,
    });
    console.log('[vapid] Generated new VAPID keypair and saved to .env');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  cachedPublicKey = publicKey;
  initialized = true;
  return publicKey;
}

export function getVapidPublicKey(): string {
  return initVapid();
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export async function sendPushToAll(
  payload: PushPayload
): Promise<{ sent: number; removed: number }> {
  initVapid();
  const subscriptions = await prisma.pushSubscription.findMany();
  if (subscriptions.length === 0) return { sent: 0, removed: 0 };

  let sent = 0;
  let removed = 0;
  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? '/',
    tag: payload.tag ?? 'pixel-planner-notify',
  });

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          serialized
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 410 || statusCode === 404) {
          await prisma.pushSubscription
            .delete({ where: { id: sub.id } })
            .catch(() => {});
          removed += 1;
        } else {
          console.warn('[push] Delivery failed:', statusCode ?? (err as Error).message);
        }
      }
    })
  );

  return { sent, removed };
}
