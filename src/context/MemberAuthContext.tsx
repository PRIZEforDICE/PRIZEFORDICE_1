import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { FEATURE_FLAGS } from '../config/features';
import { cmsStore } from '../services/cmsStore';
import { FanMemberUser } from '../types/cms';

let firebaseClientModulePromise: Promise<typeof import('../lib/firebaseClient')> | null = null;
function loadFirebaseClientModule() {
  if (!firebaseClientModulePromise) {
    firebaseClientModulePromise = import('../lib/firebaseClient');
  }
  return firebaseClientModulePromise;
}

export type MemberPortalTab = 'signin' | 'signup' | 'forgot' | 'dashboard';

interface AuthActionResult {
  ok: boolean;
  error?: string;
  recoveryKey?: string;
}

interface ForgotPasswordResult {
  ok: boolean;
  method?: 'otp' | 'recovery_key';
  message?: string;
  error?: string;
}

interface MemberAuthContextValue {
  memberUser: FanMemberUser | null;
  memberToken: string | null;
  isLoading: boolean;
  isHydratingSession: boolean;
  lastRecoveryKey: string | null;
  isPortalOpen: boolean;
  portalTab: MemberPortalTab;
  openPortalModal: (tab?: MemberPortalTab) => void;
  closePortalModal: () => void;
  clearLastRecoveryKey: () => void;
  signUp: (params: {
    displayName: string;
    email: string;
    password: string;
  }) => Promise<AuthActionResult>;
  signIn: (params: { email: string; password: string }) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  linkGoogleAccount: () => Promise<AuthActionResult>;
  signInWithX: () => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<ForgotPasswordResult>;
  confirmPasswordReset: (params: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<AuthActionResult>;
  updateDisplayName: (displayName: string) => Promise<AuthActionResult>;
  updateAvatar: (file: File) => Promise<AuthActionResult>;
  removeAvatar: () => Promise<AuthActionResult>;
  regenerateRecoveryKey: () => Promise<AuthActionResult>;
  deleteAccount: () => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
}

const MemberAuthContext = createContext<MemberAuthContextValue | null>(null);

export function MemberAuthProvider({ children }: { children: ReactNode }) {
  const [memberUser, setMemberUser] = useState<FanMemberUser | null>(null);
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isHydratingSession, setIsHydratingSession] = useState(true);
  const [lastRecoveryKey, setLastRecoveryKey] = useState<string | null>(null);
  const [isPortalOpen, setIsPortalOpen] = useState(false);
  const [portalTab, setPortalTab] = useState<MemberPortalTab>('signin');
  const [xOAuthConfigured, setXOAuthConfigured] = useState<boolean | null>(null);
  const firebaseUsedRef = useRef(false);
  const xStatusFetchedRef = useRef(false);

  const checkXOAuthStatus = useCallback(() => {
    if (xStatusFetchedRef.current) return;
    xStatusFetchedRef.current = true;
    const timeoutSignal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(4500)
        : undefined;
    fetch('/api/auth/x/status', { cache: 'no-store', signal: timeoutSignal })
      .then((res) => (res.ok ? res.json() : null))
      .then((status: { configured?: boolean } | null) => {
        if (typeof status?.configured === 'boolean') {
          setXOAuthConfigured(status.configured);
        }
      })
      .catch(() => {
        // Ignore on static hosting
      });
  }, []);

  // Hydrate persistent HttpOnly cookie session; immediate on member/interactive routes, briefly deferred on homepage so hero LCP takes priority
  useEffect(() => {
    let cancelled = false;
    let delayTimer: number | null = null;
    let loadHandler: (() => void) | null = null;
    const p = window.location.pathname || '/';
    const isAuthOrInteractiveRoute =
      p === '/login' ||
      p === '/signup' ||
      p === '/forgot-password' ||
      p === '/dashboard' ||
      p === '/account' ||
      (FEATURE_FLAGS.littleGalaxyEnabled && p === '/little-galaxy') ||
      (FEATURE_FLAGS.galleryEnabled && (p === '/gallery' || p.startsWith('/gallery/')));

    const hydrateSession = () => {
      if (cancelled) return;
      const timeoutSignal =
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(4500)
          : undefined;
      fetch('/api/member-auth/me?optional=1', {
        credentials: 'include',
        cache: 'no-store',
        signal: timeoutSignal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { user?: FanMemberUser; token?: string } | null) => {
          if (cancelled) return;
          if (data?.user) {
            setMemberUser(data.user);
            if (data.token) setMemberToken(data.token);
          } else {
            setMemberUser(null);
            setMemberToken(null);
          }
        })
        .catch(() => {
          // Keep unauthenticated if unreachable
        })
        .finally(() => {
          if (!cancelled) setIsHydratingSession(false);
        });
    };

    if (isAuthOrInteractiveRoute) {
      hydrateSession();
    } else if (document.readyState === 'complete') {
      delayTimer = window.setTimeout(hydrateSession, 120);
    } else {
      const startAfterLoad = () => {
        if (delayTimer !== null) {
          window.clearTimeout(delayTimer);
          delayTimer = null;
        }
        hydrateSession();
      };
      loadHandler = startAfterLoad;
      window.addEventListener('load', startAfterLoad, { once: true });
      delayTimer = window.setTimeout(startAfterLoad, 900);
    }

    if (
      p === '/login' ||
      p === '/signup' ||
      p === '/forgot-password' ||
      p === '/dashboard' ||
      p === '/account'
    ) {
      checkXOAuthStatus();
    }

    return () => {
      cancelled = true;
      if (loadHandler) {
        window.removeEventListener('load', loadHandler);
      }
      if (delayTimer !== null) {
        window.clearTimeout(delayTimer);
      }
    };
  }, [checkXOAuthStatus]);

  const openPortalModal = useCallback(
    (tab?: MemberPortalTab) => {
      checkXOAuthStatus();
      if (tab) {
        setPortalTab(tab);
      } else {
        setPortalTab(memberUser ? 'dashboard' : 'signin');
      }
      setIsPortalOpen(true);
    },
    [memberUser, checkXOAuthStatus]
  );

  const closePortalModal = useCallback(() => {
    setIsPortalOpen(false);
  }, []);

  const clearLastRecoveryKey = useCallback(() => {
    setLastRecoveryKey(null);
  }, []);

  const signUp = useCallback(
    async (params: { displayName: string; email: string; password: string }) => {
      setIsLoading(true);
      try {
        const res = await fetch('/api/member-auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: FanMemberUser;
          recoveryKey?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          return {
            ok: false,
            error: data.message || data.error || 'ไม่สามารถสมัครสมาชิกได้ กรุณาลองใหม่อีกครั้ง',
          };
        }
        setMemberToken(data.token);
        setMemberUser(data.user);
        if (data.recoveryKey) {
          setLastRecoveryKey(data.recoveryKey);
        }
        return { ok: true, recoveryKey: data.recoveryKey };
      } catch {
        return {
          ok: false,
          error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
        };
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const signIn = useCallback(async (params: { email: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/member-auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: FanMemberUser;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        return {
          ok: false,
          error: data.message || data.error || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
        };
      }
      setMemberToken(data.token);
      setMemberUser(data.user);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const formatGooglePopupError = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const msg = err instanceof Error && err.message ? err.message : fallback;
    if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
      return 'คุณปิดหน้าต่าง Google Sign-In ก่อนดำเนินการเสร็จสิ้น';
    }
    if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
      return 'มีการเปิดหน้าต่าง Google ซ้อนกัน กรุณาลองใหม่อีกครั้ง';
    }
    if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
      return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปเพื่อเข้าสู่ระบบด้วย Google';
    }
    if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
      return 'โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication (Authorized domains)';
    }
    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Authentication';
    }
    if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
      return 'ไม่สามารถเชื่อมต่อเครือข่ายกับ Google ได้ กรุณาลองใหม่อีกครั้ง';
    }
    return msg;
  };

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    setIsLoading(true);
    try {
      firebaseUsedRef.current = true;
      const { signInWithFirebaseGooglePopup } = await loadFirebaseClientModule();
      const { idToken } = await signInWithFirebaseGooglePopup();
      const res = await fetch('/api/member-auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: FanMemberUser;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        return {
          ok: false,
          error: data.message || data.error || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้',
        };
      }
      setMemberToken(data.token);
      setMemberUser(data.user);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: formatGooglePopupError(err, 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้'),
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const linkGoogleAccount = useCallback(async (): Promise<AuthActionResult> => {
    if (!memberUser) {
      return {
        ok: false,
        error: 'กรุณาเข้าสู่ระบบก่อนเชื่อมโยงบัญชี Google',
      };
    }
    setIsLoading(true);
    try {
      firebaseUsedRef.current = true;
      const { signInWithFirebaseGooglePopup } = await loadFirebaseClientModule();
      const { idToken } = await signInWithFirebaseGooglePopup();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

      const res = await fetch('/api/member-auth/link-google', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: FanMemberUser;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.user) {
        return {
          ok: false,
          error: data.message || data.error || 'ไม่สามารถเชื่อมโยงบัญชี Google ได้',
        };
      }
      if (data.token) setMemberToken(data.token);
      setMemberUser(data.user);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: formatGooglePopupError(err, 'ไม่สามารถเชื่อมโยงบัญชี Google ได้'),
      };
    } finally {
      setIsLoading(false);
    }
  }, [memberUser, memberToken]);

  const signInWithX = useCallback(async (): Promise<AuthActionResult> => {
    if (xOAuthConfigured === false) {
      return {
        ok: false,
        error: 'ยังไม่ได้ตั้งค่า X_CLIENT_ID และ X_CLIENT_SECRET ใน Secrets ของระบบ',
      };
    }

    setIsLoading(true);
    let popup: Window | null = null;
    try {
      // Open popup synchronously inside user click gesture so browsers/iframes do not block it
      const width = 540;
      const height = 680;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
      popup = window.open(
        '',
        'pfd_x_oauth',
        `width=${width},height=${height},left=${left},top=${top}`
      );

      if (!popup) {
        return {
          ok: false,
          error: 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปเพื่อเชื่อมต่อ X',
        };
      }

      try {
        popup.document.write(
          '<!doctype html><html><body style="font-family:sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#14121b;color:#f4f3f8"><p>กำลังเชื่อมต่อไปยัง X...</p></body></html>'
        );
        popup.document.close();
      } catch {
        // Ignore cross-origin document access errors
      }

      const urlRes = await fetch(
        `/api/auth/x/url?origin=${encodeURIComponent(window.location.origin)}`,
        { credentials: 'include' }
      );
      const urlData = (await urlRes.json().catch(() => ({}))) as {
        url?: string;
        message?: string;
        error?: string;
      };
      if (!urlRes.ok || !urlData.url) {
        if (urlData.error === 'X_OAUTH_NOT_CONFIGURED') {
          setXOAuthConfigured(false);
        }
        try {
          popup.close();
        } catch {
          // Ignore close errors
        }
        return {
          ok: false,
          error:
            urlData.message ||
            urlData.error ||
            'ระบบเข้าสู่ระบบด้วย X ยังไม่พร้อมใช้งาน (ยังไม่ได้ตั้งค่า X_CLIENT_ID)',
        };
      }

      popup.location.replace(urlData.url);

      return await new Promise<AuthActionResult>((resolve) => {
        let settled = false;

        const cleanup = () => {
          window.removeEventListener('message', onMessage);
          window.clearInterval(pollTimer);
          window.clearTimeout(timeoutId);
        };

        const finish = (result: AuthActionResult) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(result);
        };

        const onMessage = (event: MessageEvent) => {
          const isAllowedOrigin =
            event.origin === window.location.origin ||
            (event.origin.startsWith('https://') && event.origin.endsWith('.run.app'));
          if (!isAllowedOrigin) return;
          const payload = event.data as {
            type?: string;
            token?: string;
            user?: FanMemberUser;
            message?: string;
          } | null;
          if (!payload) return;

          if (payload.type === 'X_OAUTH_SUCCESS' && payload.user && payload.token) {
            setMemberToken(payload.token);
            setMemberUser(payload.user);
            finish({ ok: true });
          } else if (payload.type === 'X_OAUTH_ERROR') {
            finish({
              ok: false,
              error: payload.message || 'ไม่สามารถเชื่อมต่อบัญชี X ได้',
            });
          }
        };

        const pollTimer = window.setInterval(() => {
          if (popup && popup.closed) {
            // Check cookie session briefly in case postMessage missed
            fetch('/api/member-auth/me?optional=1', { credentials: 'include', cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((me: { user?: FanMemberUser; token?: string } | null) => {
                if (me?.user) {
                  setMemberUser(me.user);
                  if (me.token) setMemberToken(me.token);
                  finish({ ok: true });
                } else {
                  finish({
                    ok: false,
                    error: 'ปิดหน้าต่างเชื่อมต่อ X ก่อนเข้าสู่ระบบสำเร็จ',
                  });
                }
              })
              .catch(() => {
                finish({
                  ok: false,
                  error: 'ปิดหน้าต่างเชื่อมต่อ X ก่อนเข้าสู่ระบบสำเร็จ',
                });
              });
          }
        }, 450);

        const timeoutId = window.setTimeout(() => {
          finish({
            ok: false,
            error: 'หมดเวลาเชื่อมต่อบัญชี X กรุณาลองใหม่อีกครั้ง',
          });
        }, 120000);

        window.addEventListener('message', onMessage);
      });
    } catch {
      try {
        popup?.close();
      } catch {
        // Ignore
      }
      return {
        ok: false,
        error: 'เกิดข้อผิดพลาดระหว่างเชื่อมต่อ X กรุณาลองใหม่อีกครั้ง',
      };
    } finally {
      setIsLoading(false);
    }
  }, [xOAuthConfigured]);

  const requestPasswordReset = useCallback(async (email: string): Promise<ForgotPasswordResult> => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/member-auth/forgot-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        method?: 'otp' | 'recovery_key';
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        return {
          ok: false,
          error: data.message || data.error || 'ไม่สามารถส่งคำขอรีเซ็ตรหัสผ่านได้',
        };
      }
      return {
        ok: true,
        method: data.method || 'recovery_key',
        message: data.message,
      };
    } catch {
      return {
        ok: false,
        error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const confirmPasswordReset = useCallback(
    async (params: {
      email: string;
      code: string;
      newPassword: string;
    }): Promise<AuthActionResult> => {
      setIsLoading(true);
      try {
        const res = await fetch('/api/member-auth/reset-password', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: FanMemberUser;
          recoveryKey?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          return {
            ok: false,
            error: data.message || data.error || 'ไม่สามารถเปลี่ยนรหัสผ่านได้',
          };
        }
        setMemberToken(data.token);
        setMemberUser(data.user);
        if (data.recoveryKey) {
          setLastRecoveryKey(data.recoveryKey);
        }
        return { ok: true, recoveryKey: data.recoveryKey };
      } catch {
        return {
          ok: false,
          error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
        };
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<AuthActionResult> => {
      setIsLoading(true);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

        const res = await fetch('/api/member-auth/profile', {
          method: 'PATCH',
          credentials: 'include',
          headers,
          body: JSON.stringify({ displayName }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: FanMemberUser;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.message || data.error || 'ไม่สามารถเปลี่ยนชื่อได้',
          };
        }
        if (data.token) setMemberToken(data.token);
        setMemberUser(data.user);
        void cmsStore.hydrateFromServer();
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
        };
      } finally {
        setIsLoading(false);
      }
    },
    [memberToken]
  );

  const updateAvatar = useCallback(
    async (file: File): Promise<AuthActionResult> => {
      setIsLoading(true);
      try {
        const headers: Record<string, string> = {
          'Content-Type': file.type || 'image/jpeg',
          'x-file-name': encodeURIComponent(file.name || 'avatar.jpg'),
        };
        if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

        const res = await fetch('/api/member-auth/avatar', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: file,
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: FanMemberUser;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.user) {
          return {
            ok: false,
            error: data.message || data.error || 'ไม่สามารถเปลี่ยนรูปโปรไฟล์ได้',
          };
        }
        if (data.token) setMemberToken(data.token);
        setMemberUser(data.user);
        void cmsStore.hydrateFromServer();
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
        };
      } finally {
        setIsLoading(false);
      }
    },
    [memberToken]
  );

  const removeAvatar = useCallback(async (): Promise<AuthActionResult> => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

      const res = await fetch('/api/member-auth/avatar', {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: FanMemberUser;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.user) {
        return {
          ok: false,
          error: data.message || data.error || 'ไม่สามารถลบรูปโปรไฟล์ได้',
        };
      }
      if (data.token) setMemberToken(data.token);
      setMemberUser(data.user);
      void cmsStore.hydrateFromServer();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
      };
    } finally {
      setIsLoading(false);
    }
  }, [memberToken]);

  const regenerateRecoveryKey = useCallback(async (): Promise<AuthActionResult> => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

      const res = await fetch('/api/member-auth/recovery-key', {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as {
        recoveryKey?: string;
        user?: FanMemberUser;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.recoveryKey) {
        return {
          ok: false,
          error: data.message || data.error || 'ไม่สามารถสร้างรหัสกู้คืนใหม่ได้',
        };
      }
      if (data.user) setMemberUser(data.user);
      setLastRecoveryKey(data.recoveryKey);
      return { ok: true, recoveryKey: data.recoveryKey };
    } catch {
      return {
        ok: false,
        error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
      };
    } finally {
      setIsLoading(false);
    }
  }, [memberToken]);

  const deleteAccount = useCallback(async (): Promise<AuthActionResult> => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

      const res = await fetch('/api/member-auth/account', {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        return {
          ok: false,
          error: data.message || data.error || 'ไม่สามารถลบบัญชีได้',
        };
      }
      if (
        firebaseUsedRef.current ||
        memberUser?.provider === 'google' ||
        Boolean(memberUser?.linkedProviders?.includes('google'))
      ) {
        const { signOutFirebaseClient } = await loadFirebaseClientModule();
        await signOutFirebaseClient();
      }
      setMemberToken(null);
      setMemberUser(null);
      setLastRecoveryKey(null);
      void cmsStore.hydrateFromServer();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง',
      };
    } finally {
      setIsLoading(false);
    }
  }, [memberToken, memberUser?.provider, memberUser?.linkedProviders]);

  const signOut = useCallback(async () => {
    const tokenSnapshot = memberToken;
    const shouldSignOutFirebase =
      firebaseUsedRef.current ||
      memberUser?.provider === 'google' ||
      Boolean(memberUser?.linkedProviders?.includes('google'));
    setMemberToken(null);
    setMemberUser(null);
    setLastRecoveryKey(null);
    try {
      const headers: Record<string, string> = {};
      if (tokenSnapshot) headers.Authorization = `Bearer ${tokenSnapshot}`;
      await fetch('/api/member-auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      if (shouldSignOutFirebase) {
        const { signOutFirebaseClient } = await loadFirebaseClientModule();
        await signOutFirebaseClient();
      }
    } catch {
      // Ignore logout network error
    }
  }, [memberToken, memberUser?.provider, memberUser?.linkedProviders]);

  return (
    <MemberAuthContext.Provider
      value={{
        memberUser,
        memberToken,
        isLoading,
        isHydratingSession,
        lastRecoveryKey,
        isPortalOpen,
        portalTab,
        openPortalModal,
        closePortalModal,
        clearLastRecoveryKey,
        signUp,
        signIn,
        signInWithGoogle,
        linkGoogleAccount,
        signInWithX,
        requestPasswordReset,
        confirmPasswordReset,
        updateDisplayName,
        updateAvatar,
        removeAvatar,
        regenerateRecoveryKey,
        deleteAccount,
        signOut,
      }}
    >
      {children}
    </MemberAuthContext.Provider>
  );
}

export function useMemberAuth() {
  const ctx = useContext(MemberAuthContext);
  if (!ctx) {
    throw new Error('useMemberAuth must be used inside MemberAuthProvider');
  }
  return ctx;
}
