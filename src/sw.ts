import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, precacheAndRoute, type PrecacheEntry } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';

interface SwGlobalScope {
  __WB_MANIFEST: Array<PrecacheEntry | string>;
  location: Location;
  registration?: ServiceWorkerRegistration & {
    navigationPreload?: { enable: () => Promise<void> };
  };
  skipWaiting: () => Promise<void>;
  addEventListener: (type: string, listener: (event: any) => void) => void;
}

declare const self: SwGlobalScope;

const OFFLINE_FALLBACK_URL = '/offline.html';

// Clean up outdated precaches from previous deployments and activate immediately
cleanupOutdatedCaches();
clientsClaim();

self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event: any) => {
  const tasks: Promise<unknown>[] = [];
  // Disable navigationPreload so reverse proxies/cold-start servers do not stall or abort preload early
  if (self.registration?.navigationPreload) {
    const np = self.registration.navigationPreload as unknown as {
      disable?: () => Promise<void>;
    };
    if (typeof np.disable === 'function') {
      tasks.push(np.disable().catch(() => {}));
    }
  }
  if (typeof caches !== 'undefined') {
    tasks.push(caches.delete('pfd-nav-shell-v1').catch(() => {}));
  }
  if (tasks.length > 0 && typeof event?.waitUntil === 'function') {
    event.waitUntil(Promise.all(tasks));
  }
});

self.addEventListener('message', (event: any) => {
  if (event?.data?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

// Precache ONLY essential static assets (JS, CSS, PWA icons, offline fallback).
// Dynamic CMS routes, index.html, user data, Supabase API, and uploads are excluded.
precacheAndRoute(self.__WB_MANIFEST || []);

function isPrivateOrDynamicHost(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host.endsWith('.supabase.co') ||
    host.endsWith('.supabase.in') ||
    host.endsWith('.supabase.net') ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.firebaseio.com') ||
    host === 'identitytoolkit.googleapis.com' ||
    host === 'securetoken.googleapis.com' ||
    host === 'firestore.googleapis.com' ||
    host === 'www.googleapis.com'
  );
}

function isSensitiveOrDynamicPath(pathname: string): boolean {
  return (
    pathname.startsWith('/api/') ||
    pathname === '/api' ||
    pathname.startsWith('/uploads/') ||
    pathname.startsWith('/admin') ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    pathname.startsWith('/.well-known/')
  );
}

// Navigation requests: pass the original navigate Request directly to fetch() without wrapping it
// in `new Request(request, { signal })` (which mutates/throws on navigate mode and redirects).
// Prefer fresh network with generous timeout when online (for cold-start hosts), and fall back gracefully to cached shell or offline.html.
const NAV_ONLINE_TIMEOUT_MS = 28_000;
const NAV_OFFLINE_TIMEOUT_MS = 3_500;
const NAV_SHELL_CACHE = 'pfd-nav-shell-v1';
const NAV_TIMED_OUT = Symbol('nav_timed_out');

async function fetchNavigationSafely(
  event: unknown,
  request: Request
): Promise<{ response?: Response; timedOut?: boolean }> {
  const isNavigatorOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  const timeoutMs = isNavigatorOffline
    ? NAV_OFFLINE_TIMEOUT_MS
    : NAV_ONLINE_TIMEOUT_MS;
  const preloadPromise = (event as { preloadResponse?: Promise<Response | undefined> })
    ?.preloadResponse;

  const runDirectNavigation = async (): Promise<Response> => {
    if (preloadPromise) {
      try {
        const preloadResp = await preloadPromise;
        if (preloadResp) {
          return preloadResp;
        }
      } catch {
        // Preload unavailable; fall through to direct request fetch
      }
    }
    return await fetch(request);
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      runDirectNavigation(),
      new Promise<typeof NAV_TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(NAV_TIMED_OUT), timeoutMs);
      }),
    ]);
    if (timer !== undefined) clearTimeout(timer);
    if (result === NAV_TIMED_OUT) {
      return { timedOut: true };
    }
    return { response: result };
  } catch {
    if (timer !== undefined) clearTimeout(timer);
    return {};
  }
}

async function cachePublicNavigationShell(request: Request, response: Response, pathname: string): Promise<void> {
  if (!response.ok || response.type === 'opaqueredirect') return;
  if (isSensitiveOrDynamicPath(pathname)) return;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('text/html')) return;
  try {
    const cache = await caches.open(NAV_SHELL_CACHE);
    const cloned = response.clone();
    await cache.put(request, cloned);
    const keys = await cache.keys();
    if (keys.length > 12) {
      await cache.delete(keys[0]);
    }
  } catch {
    // Ignore cache storage quota errors
  }
}

registerRoute(
  ({ request, url }) => {
    if (request.mode !== 'navigate') return false;
    if (url.origin !== self.location.origin) return false;
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return false;
    if (
      url.pathname === '/robots.txt' ||
      url.pathname === '/sitemap.xml' ||
      url.pathname === '/llms.txt' ||
      url.pathname.startsWith('/.well-known/')
    ) {
      return false;
    }
    return true;
  },
  async ({ event, request, url }) => {
    const { response, timedOut } = await fetchNavigationSafely(event, request);
    if (response) {
      if (response.ok) {
        (event as { waitUntil?: (p: Promise<unknown>) => void }).waitUntil?.(
          cachePublicNavigationShell(request, response, url.pathname)
        );
      }
      return response;
    }

    const isNavigatorOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;

    if (!isSensitiveOrDynamicPath(url.pathname)) {
      try {
        const shellCache = await caches.open(NAV_SHELL_CACHE);
        const cachedPage =
          (await shellCache.match(request, { ignoreSearch: true })) ||
          (await shellCache.match('/', { ignoreSearch: true }));
        if (cachedPage && isNavigatorOffline) {
          return cachedPage;
        }
      } catch {
        // Fall through to offline/retry fallback
      }
    }

    if (timedOut && !isNavigatorOffline) {
      return new Response(
        '<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="2"><title>PRIZE FOR DICE</title><body style="font-family:sans-serif;text-align:center;padding:48px 20px;background:#0d0c12;color:#f4f3f8"><h1>กำลังเชื่อมต่อเซิร์ฟเวอร์...</h1><p>เซิร์ฟเวอร์กำลังเตรียมความพร้อมสักครู่ ระบบจะโหลดหน้าใหม่ให้อัตโนมัติ</p><button onclick="location.reload()" style="margin-top:12px;padding:10px 20px;border-radius:999px;border:0;background:#6f35b5;color:#fff;font-weight:600;cursor:pointer">โหลดหน้าใหม่</button></body></html>',
        {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        }
      );
    }

    const cachedOffline = await caches.match(OFFLINE_FALLBACK_URL, { ignoreSearch: true });
    if (cachedOffline) {
      return cachedOffline;
    }
    return new Response(
      '<!doctype html><html lang="th"><meta charset="utf-8"><title>PRIZE FOR DICE</title><body style="font-family:sans-serif;text-align:center;padding:48px 20px"><h1>การเชื่อมต่อใช้เวลานานเกินไป</h1><p>กรุณาตรวจสอบอินเทอร์เน็ตหรือรอสักครู่แล้วลองใหม่อีกครั้ง</p><button onclick="location.reload()">โหลดหน้าใหม่</button></body></html>',
      {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }
    );
  }
);

// Cache Google Fonts stylesheets and font files only (static typography)
registerRoute(
  ({ request, url }) =>
    request.method === 'GET' && url.origin === 'https://fonts.googleapis.com',
  new StaleWhileRevalidate({
    cacheName: 'pfd-google-fonts-stylesheets',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 12,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);

registerRoute(
  ({ request, url }) =>
    request.method === 'GET' && url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'pfd-google-fonts-webfonts',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 24,
        maxAgeSeconds: 365 * 24 * 60 * 60,
      }),
    ],
  })
);

// Cache immutable resized WebP responses from /api/media/opt so all site & gallery images load instantly
registerRoute(
  ({ request, url }) => {
    if (request.method !== 'GET') return false;
    if (request.headers.has('authorization')) return false;
    if (url.origin !== self.location.origin) return false;
    return url.pathname === '/api/media/opt';
  },
  new CacheFirst({
    cacheName: 'pfd-optimized-media-v1',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 280,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// Cache static aistudio, local /uploads, and public Cloudflare R2 CDN images (never range-based video/audio streams)
registerRoute(
  ({ request, url }) => {
    if (request.method !== 'GET') return false;
    if (request.headers.has('authorization') || request.headers.has('range')) return false;
    if (isPrivateOrDynamicHost(url)) return false;

    const isCdnImage =
      url.origin === 'https://cdn.prizefordice.com' &&
      /\.(?:png|jpe?g|webp|avif|gif|ico)$/i.test(url.pathname);
    if (isCdnImage) return true;

    if (url.origin !== self.location.origin) return false;
    const isStaticImagePath =
      url.pathname.startsWith('/assets/aistudio/') || url.pathname.startsWith('/uploads/');
    return isStaticImagePath && /\.(?:png|jpe?g|webp|avif|gif|svg|ico)$/i.test(url.pathname);
  },
  new StaleWhileRevalidate({
    cacheName: 'pfd-public-images-v1',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 200,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// Cache hashed static build chunks (/assets/*.js, /assets/*.css, /assets/*.woff2)
// Never cache /assets/aistudio/, /uploads/, /api/, /admin*, Supabase, or authorized requests
registerRoute(
  ({ request, url }) => {
    if (request.method !== 'GET') return false;
    if (request.headers.has('authorization')) return false;
    if (url.origin !== self.location.origin) return false;
    if (isPrivateOrDynamicHost(url) || isSensitiveOrDynamicPath(url.pathname)) return false;
    if (url.pathname.startsWith('/assets/aistudio/')) return false;

    return (
      url.pathname.startsWith('/assets/') &&
      /\.(?:js|mjs|css|woff|woff2)$/i.test(url.pathname)
    );
  },
  new CacheFirst({
    cacheName: 'pfd-static-assets-v1',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 80,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);
