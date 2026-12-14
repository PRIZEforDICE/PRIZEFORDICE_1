import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  Sun,
} from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { resolveAppAssetUrl } from '../../utils/assetUrl';

interface AdminLoginPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
}

export function AdminLoginPage({
  isDark,
  onToggleTheme,
  onNavigateHome,
  onNavigateDashboard,
}: AdminLoginPageProps) {
  const {
    status,
    errorMessage,
    serverConfigured,
    needsKeySetup,
    signInWithKey,
    setupAdminKey,
    refreshSession,
  } = useAdminAuth();

  useEffect(() => {
    if (serverConfigured === null) {
      void refreshSession();
    }
  }, [serverConfigured, refreshSession]);

  const [adminKey, setAdminKey] = useState('');
  const [confirmKey, setConfirmKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const onNavigateDashboardRef = useRef(onNavigateDashboard);
  onNavigateDashboardRef.current = onNavigateDashboard;
  const hasNavigatedRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') {
      hasNavigatedRef.current = false;
      return;
    }
    if (!hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      onNavigateDashboardRef.current();
    }
  }, [status]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!adminKey.trim()) {
      setLocalError('กรุณากรอก KEY ADMIN');
      return;
    }

    if (needsKeySetup) {
      if (adminKey.trim().length < 4) {
        setLocalError('กรุณากำหนด KEY ADMIN อย่างน้อย 4 ตัวอักษร');
        return;
      }
      if (adminKey.trim() !== confirmKey.trim()) {
        setLocalError('KEY ADMIN ทั้งสองช่องไม่ตรงกัน');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = needsKeySetup
        ? await setupAdminKey(adminKey)
        : await signInWithKey(adminKey);
      if (!res.ok && res.error) {
        setLocalError(res.error);
      }
    } catch (err) {
      setLocalError(
        err instanceof Error && err.message
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างตรวจสอบ KEY ADMIN กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || (status === 'unauthenticated' ? errorMessage : null);

  return (
    <div className="min-h-screen bg-[#F6F5FA] dark:bg-[#0D0C12] text-[#22212A] dark:text-[#F4F3F8] flex flex-col">
      {/* Top Bar */}
      <header className="px-4 sm:px-8 h-16 flex items-center justify-between max-w-6xl w-full mx-auto border-b border-transparent">
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#777584] dark:text-[#A19DB2] hover:text-[#6D4AFF] dark:hover:text-[#B9A7FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>กลับสู่หน้าหลัก PRIZE FOR DICE</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
          className="w-9 h-9 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#14121C] inline-flex items-center justify-center text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-[#F4F3F8] transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] shadow-[0_20px_48px_-20px_rgba(20,18,28,0.08)] dark:shadow-[0_24px_48px_-20px_rgba(0,0,0,0.45)] p-6 sm:p-8 space-y-6">
            {/* Identity Header */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 pb-3 border-b border-[#EFEBF7] dark:border-[#242033]">
                <img
                  src={resolveAppAssetUrl('/assets/aistudio/DevPurple_42de2637.png')}
                  alt="DevMODE"
                  className="w-9 h-9 rounded-xl object-cover shrink-0"
                />
                <div>
                  <span className="block text-sm font-semibold tracking-tight leading-none">
                    DevMODE
                  </span>
                  <span className="block text-[11px] text-[#777584] dark:text-[#A19DB2] mt-1">
                    PRIZE FOR DICE Studio
                  </span>
                </div>
              </div>
              <h1 className="text-2xl font-bold tracking-tight [text-wrap:balance]">
                {needsKeySetup ? 'ตั้งค่า KEY ADMIN ครั้งแรก' : 'Admin Key Access'}
              </h1>
              <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                {needsKeySetup
                  ? 'กำหนด KEY ADMIN ส่วนตัวที่ต้องการใช้สำหรับเข้าสู่ระบบจัดการเว็บไซต์ (บันทึกแบบเข้ารหัสบนเซิร์ฟเวอร์)'
                  : 'กรอก KEY ADMIN ที่กำหนดไว้เพื่อเข้าสู่ระบบจัดการเว็บไซต์ Admin Dashboard'}
              </p>
            </div>

            {/* Error Feedback */}
            {displayError && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{displayError}</span>
              </div>
            )}

            {/* Admin Key Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-access-key"
                  className="block text-xs font-medium text-[#22212A] dark:text-[#F4F3F8]"
                >
                  {needsKeySetup ? 'กำหนด KEY ADMIN ใหม่' : 'KEY ADMIN'}
                </label>
                <div className="relative">
                  <input
                    id="admin-access-key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete={needsKeySetup ? 'new-password' : 'current-password'}
                    autoFocus
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    placeholder={needsKeySetup ? 'อย่างน้อย 4 ตัวอักษร...' : 'กรอก KEY ADMIN...'}
                    disabled={submitting}
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#F7F7FA] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#282438] text-sm text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#777584] focus:outline-none focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'ซ่อน KEY ADMIN' : 'แสดง KEY ADMIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsKeySetup && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-access-key-confirm"
                    className="block text-xs font-medium text-[#22212A] dark:text-[#F4F3F8]"
                  >
                    ยืนยัน KEY ADMIN อีกครั้ง
                  </label>
                  <input
                    id="admin-access-key-confirm"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmKey}
                    onChange={(e) => setConfirmKey(e.target.value)}
                    placeholder="กรอก KEY ADMIN ซ้ำอีกครั้ง..."
                    disabled={submitting}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7FA] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#282438] text-sm text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#777584] focus:outline-none focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {needsKeySetup ? <KeyRound className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                <span>
                  {submitting
                    ? 'กำลังตรวจสอบสิทธิ์...'
                    : needsKeySetup
                      ? 'บันทึก KEY ADMIN และเข้าใช้งาน'
                      : 'เข้าสู่ระบบ Admin Dashboard'}
                </span>
              </button>
            </form>

            {/* Footer Note */}
            <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] text-[11px] text-[#777584] dark:text-[#A19DB2] flex items-center justify-between">
              <span>Admin Key Authentication</span>
              <span>Server-Verified Session</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
