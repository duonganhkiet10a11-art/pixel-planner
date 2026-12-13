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
interface SwFetchEvent extends SwExtendableEvent {
  request: Request;
  respondWith(res: Promise<Response> | Response): void;
}
interface SwPushEvent extends SwExtendableEvent {
  data?: { json(): unknown; text(): string } | null;
}
interface SwNotificationEvent extends SwExtendableEvent {
  notification: { data?: { url?: string }; close(): void };
}

const CACHE_VERSION = 'pp-shell-v5';
const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png?v=4',
  '/icons/icon-512.png?v=4',
  '/icons/logo.png?v=3',
];

const sw = self as unknown as SwGlobalScope;

sw.addEventListener('install', (event) => {
  (event as SwExtendableEvent).waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_URLS))
      .catch(() => {})
      .then(() => sw.skipWaiting())
  );
});

sw.addEventListener('activate', (event) => {
  (event as SwExtendableEvent).waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim())
  );
});

sw.addEventListener('fetch', (event) => {
  const fetchEvent = event as SwFetchEvent;
  const { request } = fetchEvent;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/socket.io') || url.pathname.startsWith('/media/')) return;

  if (request.mode === 'navigate') {
    fetchEvent.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE_VERSION).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = (await caches.match('/index.html')) || (await caches.match('/'));
          return cached || new Response('Offline', { status: 503 });
        })
    );
    return;
  }

  if (/\.(?:js|css|png|jpg|svg|ico|woff2|mp3|webmanifest|json)$/i.test(url.pathname)) {
    fetchEvent.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              void caches.open(CACHE_VERSION).then((c) => c.put(request, copy));
            }
            return res;
          })
      )
    );
  }
});

sw.addEventListener('push', (event) => {
  const pushEvent = event as SwPushEvent;
  let title = 'Pixel Planner';
  let body = 'Bạn có thông báo mới!';
  let url = '/';
  let tag = 'pixel-planner-notify';
  if (pushEvent.data) {
    try {
      const p = pushEvent.data.json() as { title?: string; body?: string; url?: string; tag?: string };
      if (p.title) title = p.title;
      if (p.body) body = p.body;
      if (p.url) url = p.url;
      if (p.tag) tag = p.tag;
    } catch {
      body = pushEvent.data.text() || body;
    }
  }
  pushEvent.waitUntil(
    sw.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png?v=4',
      badge: '/icons/icon-192.png?v=4',
      tag,
      data: { url },
    })
  );
});

sw.addEventListener('notificationclick', (event) => {
  const clickEvent = event as SwNotificationEvent;
  clickEvent.notification.close();
  const targetUrl = new URL(clickEvent.notification.data?.url ?? '/', sw.location.origin).href;
  clickEvent.waitUntil(
    sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const c of windowClients) {
        if (c.url.startsWith(sw.location.origin)) return c.focus();
      }
      return sw.clients.openWindow(targetUrl);
    })
  );
});

export {};
