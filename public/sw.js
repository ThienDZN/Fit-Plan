/*
 * Service worker cho FitPlan.
 * Chiến lược:
 *  - Điều hướng (mở app): network-first, mất mạng thì lấy bản cache.
 *  - Tài nguyên tĩnh cùng tên miền: cache-first, tải xong thì cập nhật cache.
 * Bản cache đổi tên theo CACHE_VERSION, bump khi cần xoá bản cũ.
 */
const CACHE_VERSION = 'fitplan-v1';
const CACHE = `${CACHE_VERSION}`;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((c) =>
      // chỉ cần shell; các file còn lại sẽ được cache khi dùng
      c.addAll(['./', './index.html', './manifest.webmanifest']).catch(() => undefined),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Mở app: ưu tiên mạng để luôn có bản mới, hỏng mạng thì dùng cache
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const c = await caches.open(CACHE);
          c.put('./index.html', fresh.clone());
          return fresh;
        } catch {
          const c = await caches.open(CACHE);
          return (await c.match('./index.html')) ?? (await c.match('./')) ?? Response.error();
        }
      })(),
    );
    return;
  }

  // Tài nguyên tĩnh: cache-first
  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.status === 200 && res.type === 'basic') {
          const c = await caches.open(CACHE);
          c.put(req, res.clone());
        }
        return res;
      } catch {
        return (await caches.match(req)) ?? Response.error();
      }
    })(),
  );
});
