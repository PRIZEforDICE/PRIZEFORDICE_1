import { ReactNode, useEffect, useRef } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { DiceMark } from '../DiceMark';

interface ProtectedAdminRouteProps {
  children: ReactNode;
  onRedirectToLogin: () => void;
}

export function ProtectedAdminRoute({
  children,
  onRedirectToLogin,
}: ProtectedAdminRouteProps) {
  const { status, adminUser } = useAdminAuth();
  const onRedirectRef = useRef(onRedirectToLogin);
  onRedirectRef.current = onRedirectToLogin;
  const hasRedirectedRef = useRef(false);

  const isAuthorized =
    status === 'authenticated' &&
    adminUser !== null &&
    (adminUser.role === 'Admin' || adminUser.role === 'Super Admin');

  useEffect(() => {
    if (status === 'loading' || isAuthorized) {
      hasRedirectedRef.current = false;
      return;
    }
    if (!hasRedirectedRef.current) {
      hasRedirectedRef.current = true;
      onRedirectRef.current();
    }
  }, [status, isAuthorized]);

  if (status === 'loading' || !isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F7F7FA] dark:bg-[#0D0C12] flex items-center justify-center p-6">
        <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] px-8 py-7 flex flex-col items-center gap-3 text-center">
          <DiceMark className="w-7 h-7 text-[#6D4AFF] animate-pulse" pips={6} />
          <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8]">
            {status === 'loading'
              ? 'กำลังตรวจสอบสิทธิ์การเข้าถึงผู้ดูแลระบบ...'
              : 'กำลังเปิดหน้าเข้าสู่ระบบแอดมิน...'}
          </p>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
            {status === 'loading' ? 'Verifying Admin Key session' : 'Redirecting to Admin Key Access'}
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
