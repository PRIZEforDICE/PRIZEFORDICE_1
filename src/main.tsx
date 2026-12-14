import {createRoot} from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

window.addEventListener('vite:preloadError', () => {
  try {
    const key = 'pfd_chunk_reload_once';
    if (!window.sessionStorage.getItem(key)) {
      window.sessionStorage.setItem(key, '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    try {
      window.sessionStorage.removeItem('pfd_chunk_reload_once');
    } catch {
      // Ignore sessionStorage errors
    }
  }, 4000);
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(keys.filter((k) => k.startsWith('pfd-')).map((k) => caches.delete(k)))
        )
        .catch(() => {});
    }
  } else {
    const startSwRegistration = () => {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          const checkUpdate = () => {
            if (navigator.onLine) {
              registration.update().catch(() => {});
            }
          };
          window.setInterval(checkUpdate, 60 * 60 * 1000);
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              checkUpdate();
            }
          });
        },
        onRegisterError() {
          // Fail gracefully in restricted browsing contexts
        },
      });
    };

    const scheduleSw = () => {
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(() => startSwRegistration(), { timeout: 3000 });
      } else {
        window.setTimeout(startSwRegistration, 2200);
      }
    };

    if (document.readyState === 'complete') {
      scheduleSw();
    } else {
      window.addEventListener('load', scheduleSw, { once: true });
    }
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  const existingFallback = rootEl.querySelector('[data-pfd-boot-fallback]');
  if (existingFallback) {
    existingFallback.remove();
  }
  try {
    window.sessionStorage.removeItem('pfd_boot_recover_once');
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    createRoot(rootEl).render(<App />);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || 'Mount failed');
    void fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        message: msg.slice(0, 400),
        stack: err instanceof Error ? err.stack?.slice(0, 1200) : undefined,
        path: window.location.pathname || '/',
        source: 'main-mount',
      }),
    }).catch(() => {});
    rootEl.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#F7F6FC;color:#22212A;font-family:"IBM Plex Sans Thai",system-ui,sans-serif;text-align:center;';
    const card = document.createElement('div');
    card.style.cssText =
      'max-width:420px;width:100%;background:#FFFFFF;border:1px solid #E6E3EF;border-radius:20px;padding:28px 24px;box-shadow:0 20px 48px -20px rgba(20,18,28,0.12);';
    const title = document.createElement('h1');
    title.textContent = 'เกิดข้อผิดพลาดระหว่างเปิดหน้าเว็บ';
    title.style.cssText = 'margin:0 0 8px;font-size:20px;font-weight:700;';
    const desc = document.createElement('p');
    desc.textContent = msg;
    desc.style.cssText = 'margin:0 0 18px;font-size:13px;color:#5E5B6B;line-height:1.6;';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'โหลดหน้าใหม่';
    btn.style.cssText =
      'border:0;border-radius:999px;padding:10px 22px;background:#6D4AFF;color:#FFFFFF;font-size:14px;font-weight:600;cursor:pointer;';
    btn.onclick = () => window.location.reload();
    card.append(title, desc, btn);
    wrap.appendChild(card);
    rootEl.appendChild(wrap);
  }
}
