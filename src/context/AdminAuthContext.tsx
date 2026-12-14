import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cmsStore } from '../services/cmsStore';

export type AdminRole = 'Admin' | 'Super Admin';

export interface VerifiedAdminProfile {
  id: string;
  email: string;
  role: AdminRole;
  displayName: string;
  avatarUrl: string | null;
}

export type AdminAuthStatus =
  | 'loading'
  | 'not_configured'
  | 'unauthenticated'
  | 'unauthorized_role'
  | 'authenticated';

interface AdminAuthContextValue {
  status: AdminAuthStatus;
  adminUser: VerifiedAdminProfile | null;
  accessToken: string | null;
  deniedRole: string | null;
  deniedReason: string | null;
  deniedUserId: string | null;
  deniedDetail: string | null;
  errorMessage: string | null;
  serverConfigured: boolean | null;
  needsKeySetup: boolean;
  envKeyConfigured: boolean;
  signInWithKey: (adminKey: string) => Promise<{ ok: boolean; error?: string }>;
  setupAdminKey: (adminKey: string) => Promise<{ ok: boolean; error?: string }>;
  changeAdminKey: (
    currentKey: string,
    newKey: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AdminAuthStatus>('unauthenticated');
  const [adminUser, setAdminUser] = useState<VerifiedAdminProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [needsKeySetup, setNeedsKeySetup] = useState<boolean>(false);
  const [envKeyConfigured, setEnvKeyConfigured] = useState<boolean>(false);

  const accessTokenRef = useRef<string | null>(null);
  accessTokenRef.current = accessToken;
  const mountedRef = useRef(true);

  const fetchKeyStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/key-status', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        configured?: boolean;
        needsSetup?: boolean;
        envConfigured?: boolean;
      };
      if (mountedRef.current) {
        setServerConfigured(Boolean(data.configured));
        setNeedsKeySetup(Boolean(data.needsSetup));
        setEnvKeyConfigured(Boolean(data.envConfigured));
      }
      return data;
    } catch {
      return null;
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const statusInfo = await fetchKeyStatus();
    const currentToken = accessTokenRef.current;

    if (!currentToken) {
      if (mountedRef.current) {
        cmsStore.setAuthToken(null);
        setAdminUser(null);
        setStatus('unauthenticated');
      }
      return;
    }

    try {
      const response = await fetch('/api/admin/session', {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${currentToken}`,
        },
      });
      if (!mountedRef.current) return;

      if (response.ok) {
        const data = (await response.json()) as {
          authorized?: boolean;
          user?: VerifiedAdminProfile;
        };
        if (data.authorized && data.user) {
          cmsStore.setAuthToken(currentToken);
          setAdminUser(data.user);
          setErrorMessage(null);
          setStatus('authenticated');
          return;
        }
      }
    } catch {
      // Ignore transient validation error and clear active memory session below
    }

    if (mountedRef.current) {
      cmsStore.setAuthToken(null);
      setAdminUser(null);
      setAccessToken(null);
      setStatus('unauthenticated');
      if (statusInfo) {
        setNeedsKeySetup(Boolean(statusInfo.needsSetup));
      }
    }
  }, [fetchKeyStatus]);

  useEffect(() => {
    mountedRef.current = true;
    const path = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
    if (path === '/admin' || path.startsWith('/admin/')) {
      void fetchKeyStatus();
    }
    return () => {
      mountedRef.current = false;
    };
  }, [fetchKeyStatus]);

  const signInWithKey = useCallback(
    async (adminKey: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = adminKey.trim();
      if (!trimmed) {
        const msg = 'กรุณากรอก KEY ADMIN';
        setErrorMessage(msg);
        return { ok: false, error: msg };
      }

      setErrorMessage(null);
      try {
        const res = await fetch('/api/admin/key-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ adminKey: trimmed }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          user?: VerifiedAdminProfile;
          needsSetup?: boolean;
          message?: string;
        };

        if (!res.ok || !payload.ok || !payload.token || !payload.user) {
          if (payload.needsSetup) {
            setNeedsKeySetup(true);
            setServerConfigured(false);
          }
          const msg = payload.message || 'KEY ADMIN ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
          setErrorMessage(msg);
          return { ok: false, error: msg };
        }

        cmsStore.setAuthToken(payload.token);
        setAccessToken(payload.token);
        setAdminUser(payload.user);
        setNeedsKeySetup(false);
        setServerConfigured(true);
        setErrorMessage(null);
        setStatus('authenticated');
        return { ok: true };
      } catch {
        const msg = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อตรวจสอบ KEY ADMIN ได้';
        setErrorMessage(msg);
        return { ok: false, error: msg };
      }
    },
    []
  );

  const setupAdminKey = useCallback(
    async (adminKey: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = adminKey.trim();
      if (trimmed.length < 4) {
        const msg = 'กรุณากำหนด KEY ADMIN อย่างน้อย 4 ตัวอักษร';
        setErrorMessage(msg);
        return { ok: false, error: msg };
      }

      setErrorMessage(null);
      try {
        const res = await fetch('/api/admin/key-setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ adminKey: trimmed }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          user?: VerifiedAdminProfile;
          message?: string;
        };

        if (!res.ok || !payload.ok || !payload.token || !payload.user) {
          const msg = payload.message || 'ไม่สามารถตั้งค่า KEY ADMIN ได้';
          setErrorMessage(msg);
          if (res.status === 409) {
            setNeedsKeySetup(false);
            setServerConfigured(true);
          }
          return { ok: false, error: msg };
        }

        cmsStore.setAuthToken(payload.token);
        setAccessToken(payload.token);
        setAdminUser(payload.user);
        setNeedsKeySetup(false);
        setServerConfigured(true);
        setErrorMessage(null);
        setStatus('authenticated');
        return { ok: true };
      } catch {
        const msg = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อตั้งค่า KEY ADMIN ได้';
        setErrorMessage(msg);
        return { ok: false, error: msg };
      }
    },
    []
  );

  const changeAdminKey = useCallback(
    async (currentKey: string, newKey: string): Promise<{ ok: boolean; error?: string }> => {
      const token = accessTokenRef.current;
      if (!token) {
        return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่อีกครั้ง' };
      }
      try {
        const res = await fetch('/api/admin/key-change', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
          body: JSON.stringify({
            currentKey: currentKey.trim(),
            newKey: newKey.trim(),
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          token?: string;
          message?: string;
        };
        if (!res.ok || !payload.ok || !payload.token) {
          return { ok: false, error: payload.message || 'ไม่สามารถเปลี่ยน KEY ADMIN ได้' };
        }
        cmsStore.setAuthToken(payload.token);
        setAccessToken(payload.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้' };
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    const currentToken = accessTokenRef.current;
    cmsStore.setAuthToken(null);
    setAdminUser(null);
    setAccessToken(null);
    setErrorMessage(null);
    setStatus('unauthenticated');
    if (currentToken) {
      try {
        await fetch('/api/admin/key-logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch {
        // Ignore signout network errors
      }
    }
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      status,
      adminUser,
      accessToken,
      deniedRole: null,
      deniedReason: null,
      deniedUserId: null,
      deniedDetail: null,
      errorMessage,
      serverConfigured,
      needsKeySetup,
      envKeyConfigured,
      signInWithKey,
      setupAdminKey,
      changeAdminKey,
      signOut,
      refreshSession,
    }),
    [
      status,
      adminUser,
      accessToken,
      errorMessage,
      serverConfigured,
      needsKeySetup,
      envKeyConfigured,
      signInWithKey,
      setupAdminKey,
      changeAdminKey,
      signOut,
      refreshSession,
    ]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
