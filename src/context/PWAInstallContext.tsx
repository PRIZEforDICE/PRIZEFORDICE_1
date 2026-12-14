import { createContext, ReactNode, useContext } from 'react';
import {
  InstallPlatform,
  InstallPromptResult,
  usePWAInstall,
} from '../hooks/usePWAInstall';

interface PWAInstallContextValue {
  isStandalone: boolean;
  isInstallable: boolean;
  canUseNativePrompt: boolean;
  platform: InstallPlatform;
  isIOSSafari: boolean;
  isGuideOpen: boolean;
  openGuide: () => void;
  closeGuide: () => void;
  triggerInstall: () => Promise<InstallPromptResult>;
}

const PWAInstallContext = createContext<PWAInstallContextValue | undefined>(undefined);

export function PWAInstallProvider({ children }: { children: ReactNode }) {
  const state = usePWAInstall();
  return (
    <PWAInstallContext.Provider value={state}>
      {children}
    </PWAInstallContext.Provider>
  );
}

export function usePWAContext(): PWAInstallContextValue {
  const ctx = useContext(PWAInstallContext);
  if (!ctx) {
    throw new Error('usePWAContext must be used within a PWAInstallProvider');
  }
  return ctx;
}
