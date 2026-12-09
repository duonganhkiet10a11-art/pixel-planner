interface SwNotificationOptions {
  body?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: { url?: string };
}

interface SwRegistration {
  showNotification(title: string, options?: SwNotificationOptions): Promise<void>;
}

interface SwClient {
  url: string;
  focus(): Promise<SwClient>;
}

interface SwClients {
  claim(): Promise<void>;
  matchAll(options?: { type?: string; includeUncontrolled?: boolean }): Promise<SwClient[]>;
  openWindow(url: string): Promise<SwClient | null>;
}

interface SwGlobalScope extends EventTarget {
  registration: SwRegistration;
  clients: SwClients;
  location: Location;
  skipWaiting(): Promise<void>;
}

interface SwExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface SwPushEvent extends SwExtendableEvent {
  data?: { json(): unknown; text(): string } | null;
}

interface SwNotificationEvent extends SwExtendableEvent {
  notification: {
    data?: { url?: string };
    close(): void;
  };
}

const sw = self as unknown as SwGlobalScope;

sw.addEventListener('install', (event) => {
  (event as SwExtendableEvent).waitUntil(sw.skipWaiting());
});

sw.addEventListener('activate', (event) => {
  (event as SwExtendableEvent).waitUntil(sw.clients.claim());
});

sw.addEventListener('push', (event) => {
  const pushEvent = event as SwPushEvent;
  let title = 'Pixel Planner';
  let body = 'Bạn có thông báo mới!';
  let url = '/';
  let tag = 'pixel-planner-notify';

  if (pushEvent.data) {
    try {
      const payload = pushEvent.data.json() as {
        title?: string;
        body?: string;
        url?: string;
        tag?: string;
      };
      if (payload.title) title = payload.title;
      if (payload.body) body = payload.body;
      if (payload.url) url = payload.url;
      if (payload.tag) tag = payload.tag;
    } catch {
      body = pushEvent.data.text() || body;
    }
  }

  pushEvent.waitUntil(
    sw.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png?v=3',
      badge: '/icons/icon-192.png?v=3',
      tag,
      data: { url },
    })
  );
});

sw.addEventListener('notificationclick', (event) => {
  const clickEvent = event as SwNotificationEvent;
  clickEvent.notification.close();

  const targetPath = clickEvent.notification.data?.url ?? '/';
  const targetUrl = new URL(targetPath, sw.location.origin).href;

  clickEvent.waitUntil(
    sw.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(sw.location.origin)) {
            return client.focus();
          }
        }
        return sw.clients.openWindow(targetUrl);
      })
  );
});

export {};
