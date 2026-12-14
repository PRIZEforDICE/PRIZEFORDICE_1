import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

let activeBodyLockCount = 0;
let prevBodyOverflow = '';
let prevHtmlOverflow = '';

export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return;

    if (activeBodyLockCount === 0) {
      prevBodyOverflow = document.body.style.overflow;
      prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    activeBodyLockCount += 1;

    return () => {
      activeBodyLockCount = Math.max(0, activeBodyLockCount - 1);
      if (activeBodyLockCount === 0) {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      }
    };
  }, [locked]);
}

interface ModalPortalProps {
  children: ReactNode;
  isLocked?: boolean;
}

export function ModalPortal({ children, isLocked = true }: ModalPortalProps) {
  useBodyScrollLock(isLocked);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="relative z-[120]">{children}</div>,
    document.body
  );
}
