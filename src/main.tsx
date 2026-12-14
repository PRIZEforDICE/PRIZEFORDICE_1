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

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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

createRoot(document.getElementById('root')!).render(<App />);
