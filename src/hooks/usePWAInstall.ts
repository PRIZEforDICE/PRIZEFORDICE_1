import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __pfdDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export type InstallPlatform = 'ios' | 'android' | 'desktop';
export type InstallPromptResult = 'accepted' | 'dismissed' | 'guide' | 'unavailable';

function detectIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches);
  const navStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  return Boolean(mediaStandalone || navStandalone);
}

function detectInstallPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIPadOs =
    navigator.platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || isIPadOs) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

function detectIsIOSSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Line\/|FBAN|FBAV|Instagram/i.test(ua);
}

// Capture beforeinstallprompt early even before React mounts
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    window.__pfdDeferredInstallPrompt = event as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event('pfd-pwa-prompt-ready'));
  });
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__pfdDeferredInstallPrompt ?? null : null
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(detectIsStandalone);
  const [platform, setPlatform] = useState<InstallPlatform>(detectInstallPlatform);
  const [isIOSSafari, setIsIOSSafari] = useState<boolean>(detectIsIOSSafari);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  useEffect(() => {
    setIsStandalone(detectIsStandalone());
    setPlatform(detectInstallPlatform());
    setIsIOSSafari(detectIsIOSSafari());

    const syncEarlyPrompt = () => {
      if (window.__pfdDeferredInstallPrompt) {
        setDeferredPrompt(window.__pfdDeferredInstallPrompt);
      }
    };

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      window.__pfdDeferredInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__pfdDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      setIsGuideOpen(false);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = () => {
      setIsStandalone(detectIsStandalone());
    };

    window.addEventListener('pfd-pwa-prompt-ready', syncEarlyPrompt);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    try {
      if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleDisplayModeChange);
      } else if (mediaQuery && typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleDisplayModeChange);
      }
    } catch {
      // Ignore MediaQueryList listener unsupported browsers
    }

    return () => {
      window.removeEventListener('pfd-pwa-prompt-ready', syncEarlyPrompt);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      try {
        if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleDisplayModeChange);
        } else if (mediaQuery && typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(handleDisplayModeChange);
        }
      } catch {
        // Ignore MediaQueryList cleanup errors
      }
    };
  }, []);

  const canUseNativePrompt = Boolean(deferredPrompt);
  const isInstallable = !isStandalone;

  const triggerInstall = useCallback(async (): Promise<InstallPromptResult> => {
    if (isStandalone) return 'unavailable';

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        window.__pfdDeferredInstallPrompt = null;
        setDeferredPrompt(null);
        if (choice.outcome === 'accepted') {
          setIsStandalone(true);
          return 'accepted';
        }
        return 'dismissed';
      } catch {
        // Fallback to manual instructions modal if native prompt fails
      }
    }

    setIsGuideOpen(true);
    return 'guide';
  }, [deferredPrompt, isStandalone]);

  return {
    isStandalone,
    isInstallable,
    canUseNativePrompt,
    platform,
    isIOSSafari,
    isGuideOpen,
    openGuide: () => setIsGuideOpen(true),
    closeGuide: () => setIsGuideOpen(false),
    triggerInstall,
  };
}
