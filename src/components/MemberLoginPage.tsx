import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useMemberAuth } from '../context/MemberAuthContext';
import { DiceMark, DicePrismStrip } from './DiceMark';
import { PrizeVerifiedBadge } from './PrizeVerifiedBadge';

function GoogleGlyph() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function XBrandGlyph() {
  return (
    <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export type LoginPageInitialMode = 'signin' | 'signup' | 'forgot';

interface MemberLoginPageProps {
  initialMode?: LoginPageInitialMode;
  onNavigate: (path: string) => void;
}

export function MemberLoginPage({
  initialMode = 'signin',
  onNavigate,
}: MemberLoginPageProps) {
  const { isEn } = useLanguage();
  const {
    memberUser,
    isLoading,
    lastRecoveryKey,
    clearLastRecoveryKey,
    signUp,
    signIn,
    signInWithGoogle,
    signInWithX,
    requestPasswordReset,
    confirmPasswordReset,
  } = useMemberAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Forgot password separated steps
  const [forgotEmail, setForgotEmail] = useState('');
  const [otpRequestedForEmail, setOtpRequestedForEmail] = useState<string | null>(null);
  const [useRecoveryKeyDirect, setUseRecoveryKeyDirect] = useState(false);
  const [forgotMethod, setForgotMethod] = useState<'otp' | 'recovery_key'>('otp');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
    setInfoMsg(null);
  }, [initialMode]);

  const navigateAfterAuth = () => {
    let returnPath = '/dashboard';
    try {
      const stored = window.sessionStorage.getItem('pfd_login_return');
      if (stored && stored.startsWith('/') && !stored.startsWith('/login')) {
        returnPath = stored;
      }
      window.sessionStorage.removeItem('pfd_login_return');
    } catch {
      // Ignore storage error
    }
    onNavigate(returnPath);
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'signup') {
      const res = await signUp({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'ไม่สามารถสมัครสมาชิกได้');
        return;
      }
      setPassword('');
      if (!res.recoveryKey) {
        navigateAfterAuth();
      }
      return;
    }

    const res = await signIn({
      email: email.trim(),
      password,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      return;
    }
    setPassword('');
    navigateAfterAuth();
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้');
      return;
    }
    navigateAfterAuth();
  };

  const handleX = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await signInWithX();
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถเข้าสู่ระบบด้วย X ได้');
      return;
    }
    navigateAfterAuth();
  };

  const handleForgotRequest = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const targetEmail = forgotEmail.trim();
    if (!targetEmail) return;
    const res = await requestPasswordReset(targetEmail);
    if (!res.ok) {
      setOtpRequestedForEmail(null);
      setErrorMsg(res.error || 'ไม่สามารถส่งรหัส OTP ได้');
      return;
    }
    setForgotMethod(res.method || 'otp');
    setOtpRequestedForEmail(targetEmail);
    setUseRecoveryKeyDirect(false);
    setInfoMsg(
      res.message ||
        (isEn
          ? `A 6-digit OTP has been sent to ${targetEmail}. Please check your inbox and enter it below.`
          : `ส่งรหัส OTP 6 หลักไปยัง ${targetEmail} เรียบร้อยแล้ว กรุณานำรหัสมากรอกในส่วนที่ 2`)
    );
  };

  const handleForgotConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg(
        isEn
          ? 'New password and confirmation do not match.'
          : 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน'
      );
      return;
    }
    const res = await confirmPasswordReset({
      email: forgotEmail.trim(),
      code: resetCode.trim(),
      newPassword,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถตั้งรหัสผ่านใหม่ได้');
      return;
    }
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setOtpRequestedForEmail(null);
    setUseRecoveryKeyDirect(false);
    setInfoMsg(null);
    if (!res.recoveryKey) {
      navigateAfterAuth();
    }
  };

  const handleCopyRecoveryKey = async () => {
    if (!lastRecoveryKey) return;
    try {
      await navigator.clipboard.writeText(lastRecoveryKey);
      setCopiedKey(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedKey(false);
      }, 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <section className="relative pt-28 pb-20 min-h-[82vh] flex items-center">
      {/* Subtle Prismatic Translucent Glow Backdrop (pure radial gradient — zero blur-3xl) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 w-[680px] h-[380px] rounded-full opacity-55 dark:opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(109,74,255,0.24) 0%, rgba(217,70,239,0.12) 48%, transparent 74%)',
        }}
      />

      <div className="relative z-10 max-w-lg w-full mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] dark:hover:bg-[#372B63] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to Home' : 'กลับหน้าหลัก'}</span>
          </button>

          <DicePrismStrip size="xs" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl bg-white/80 dark:bg-[#15131E]/80 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#2F274B] shadow-[0_24px_64px_-24px_rgba(109,74,255,0.28)] p-6 sm:p-8 space-y-6"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#6D4AFF] via-[#D946EF] to-[#0EA5E9]"
          />

          {/* Header */}
          <div className="text-center space-y-2 pt-1">
            <p className="inline-flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#6D4AFF] dark:text-[#B9A7FF]">
              <DiceMark className="w-4 h-4" pips={mode === 'signup' ? 2 : mode === 'forgot' ? 4 : 1} colorful />
              <span>PRIZE MEMBER PORTAL</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
              {memberUser ? (
                <span className="inline-flex items-center justify-center gap-1.5 flex-wrap">
                  <span>
                    {isEn
                      ? `Welcome, ${memberUser.displayName}`
                      : `ยินดีต้อนรับ, ${memberUser.displayName}`}
                  </span>
                  <PrizeVerifiedBadge size="md" />
                </span>
              ) : mode === 'forgot'
                  ? isEn
                    ? 'Reset Your Password'
                    : 'กู้คืนรหัสผ่านบัญชี พี่ไพรซ์'
                  : mode === 'signup'
                    ? isEn
                      ? 'Create PRIZE Account'
                      : 'สมัครสมาชิก พี่ไพรซ์'
                    : isEn
                      ? 'Sign In to PRIZE FOR DICE'
                      : 'เข้าสู่ระบบ พี่ไพรซ์'}
            </h1>
            <p className="text-xs sm:text-sm text-[#6E6A7C] dark:text-[#A19DB2]">
              {mode === 'forgot'
                ? isEn
                  ? 'Verify your registered email via OTP or Recovery Key to set a new password.'
                  : 'ยืนยันอีเมลที่เคยสมัครสมาชิกเพื่อรับรหัส OTP หรือใช้รหัสกู้คืนในการตั้งรหัสผ่านใหม่'
                : isEn
                  ? 'Sign in with Email, Google, or X to share DICE moments and manage your archive.'
                  : 'เข้าสู่ระบบด้วยอีเมล, Google หรือ X เพื่อโพสต์สื่อเข้าคลังภาพและจัดการบัญชีของคุณ'}
            </p>
          </div>

          {/* One-time Recovery Key Banner */}
          {lastRecoveryKey && (
            <div className="rounded-2xl border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/40 p-4 space-y-2 text-amber-900 dark:text-amber-100 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Save Your Account Recovery Key'
                      : 'โปรดเก็บรหัสกู้คืนบัญชี (Recovery Key) ของคุณไว้'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearLastRecoveryKey}
                  aria-label="ซ่อนรหัสกู้คืน"
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] opacity-90">
                {isEn
                  ? 'Use this 8-character key if you ever forget your password.'
                  : 'ใช้รหัส 8 หลักนี้เพื่อตั้งรหัสผ่านใหม่ได้ทันทีหากลืมรหัสผ่าน'}
              </p>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-[#130F21]/90 border border-amber-200 dark:border-amber-800/70">
                <code className="font-mono text-sm font-bold tracking-[0.2em] text-[#6D4AFF] dark:text-[#D5C9FF]">
                  {lastRecoveryKey}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyRecoveryKey()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 font-semibold cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey ? (isEn ? 'Copied' : 'คัดลอกแล้ว') : (isEn ? 'Copy' : 'คัดลอก')}</span>
                </button>
              </div>
              {memberUser && (
                <button
                  type="button"
                  onClick={navigateAfterAuth}
                  className="w-full py-2.5 rounded-full bg-[#6D4AFF]/90 hover:bg-[#6D4AFF] text-white font-semibold transition-colors cursor-pointer"
                >
                  {isEn ? 'Continue to Account' : 'เข้าใช้งานบัญชีต่อทันที →'}
                </button>
              )}
            </div>
          )}

          {memberUser && !lastRecoveryKey ? (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EFEAFF]/80 dark:bg-[#241C40]/80 text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold">
                <UserCheck className="w-4 h-4 text-[#6D4AFF]" />
                <span>{memberUser.email}</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#6D4AFF]/90 hover:bg-[#6D4AFF] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>{isEn ? 'Go to Dashboard' : 'ไปที่แดชบอร์ดของฉัน'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/gallery')}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#EFEAFF]/80 dark:bg-[#2A214B]/75 hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isEn ? 'Browse Gallery' : 'เปิดแกลเลอรี'}</span>
                </button>
              </div>
            </div>
          ) : !memberUser && mode !== 'forgot' ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-5 text-xs"
              >
                {/* Sign In / Sign Up Tabs ONLY — NO Forgot Password tab paired beside them */}
                <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-full bg-[#EFEAFF] dark:bg-[#1E1835] border border-[#6D4AFF]/20 dark:border-[#9E87FF]/25">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full font-semibold transition-colors cursor-pointer ${
                      mode === 'signin'
                        ? 'bg-[#6D4AFF]/90 text-white shadow-sm'
                        : 'text-[#4930A8] dark:text-[#D5C9FF] hover:bg-white/60 dark:hover:bg-[#2A214B]/60'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full font-semibold transition-colors cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-[#6D4AFF]/90 text-white shadow-sm'
                        : 'text-[#4930A8] dark:text-[#D5C9FF] hover:bg-white/60 dark:hover:bg-[#2A214B]/60'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign Up' : 'สมัครสมาชิก'}</span>
                  </button>
                </div>

                {/* Google & X Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleGoogle()}
                    className="h-11 px-4 rounded-full bg-[#EFEAFF] dark:bg-[#241C42] hover:bg-[#E2D8FF] dark:hover:bg-[#312659] border border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 text-[#22212A] dark:text-[#F4F3F8] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <GoogleGlyph />
                    <span>{isEn ? 'Continue with Google' : 'เข้าสู่ระบบด้วย Google'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleX()}
                    className="h-11 px-4 rounded-full bg-[#1C172B] hover:bg-[#14111F] border border-[#6D4AFF]/35 text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <XBrandGlyph />
                    <span>{isEn ? 'Continue with X' : 'เข้าสู่ระบบด้วย X'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-[#8E89A3] dark:text-[#8E88A8]">
                  <div className="h-px flex-1 bg-[#E6E3EF] dark:bg-[#282438]" />
                  <span>{isEn ? 'or continue with email' : 'หรือใช้อีเมลของคุณ'}</span>
                  <div className="h-px flex-1 bg-[#E6E3EF] dark:bg-[#282438]" />
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {mode === 'signup' && (
                    <div>
                      <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1.5">
                        {isEn ? 'PRIZE Display Name *' : 'ชื่อที่แสดงของ พี่ไพรซ์ (Display Name) *'}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={isEn ? 'e.g. PRIZE_Mint' : 'เช่น PRIZE_ชื่อเล่นของคุณ'}
                        className="w-full px-4 py-3 rounded-2xl bg-[#F7F5FF]/85 dark:bg-[#1E1933]/85 border border-[#6D4AFF]/20 dark:border-[#342A5B] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1.5">
                      {isEn ? 'Email Address *' : 'อีเมล *'}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="prize@example.com"
                      className="w-full px-4 py-3 rounded-2xl bg-[#F7F5FF]/85 dark:bg-[#1E1933]/85 border border-[#6D4AFF]/20 dark:border-[#342A5B] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        {isEn ? 'Password (min 8 chars) *' : 'รหัสผ่าน (อย่างน้อย 8 ตัวอักษร) *'}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgotEmail(email);
                            setMode('forgot');
                            setErrorMsg(null);
                            setInfoMsg(null);
                          }}
                          className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                        >
                          {isEn ? 'Forgot password?' : 'ลืมรหัสผ่าน?'}
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 rounded-2xl bg-[#F7F5FF]/85 dark:bg-[#1E1933]/85 border border-[#6D4AFF]/20 dark:border-[#342A5B] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                    />
                  </div>

                  {errorMsg && (
                    <p className="rounded-2xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-rose-600 dark:text-rose-300 font-medium">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-60 text-white font-semibold border border-white/25 shadow-[0_12px_28px_-10px_rgba(109,74,255,0.55)] transition-colors cursor-pointer"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : mode === 'signup' ? (
                      <UserPlus className="w-4 h-4" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    <span>
                      {mode === 'signup'
                        ? isEn
                          ? 'Create PRIZE Account'
                          : 'สมัครสมาชิก พี่ไพรซ์'
                        : isEn
                          ? 'Sign In'
                          : 'เข้าสู่ระบบ'}
                    </span>
                  </button>
                </form>

                <p className="text-[11px] text-center text-[#777584] dark:text-[#A19DB2] pt-2 border-t border-[#ECE9F4] dark:border-[#262236] leading-relaxed">
                  {isEn ? 'By continuing, you agree to our ' : 'การสมัครหรือเข้าสู่ระบบถือว่าคุณยอมรับ '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/terms')}
                    className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                  >
                    {isEn ? 'Terms of Service' : 'ข้อกำหนดการใช้งาน'}
                  </button>
                  {isEn ? ' and ' : ' และ '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/privacy')}
                    className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                  >
                    {isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}
                  </button>
                </p>
              </motion.div>
            </AnimatePresence>
          ) : !memberUser ? (
            /* Separate Forgot Password Sub-View (accessible only from Sign In form link or /forgot-password) */
            <motion.div
              key="forgot-view"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="space-y-4 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#D5C9FF] border border-[#6D4AFF]/25 font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back to Sign In' : 'กลับไปหน้าเข้าสู่ระบบ'}</span>
              </button>

              {/* SECTION 1: Request Email OTP */}
              <form
                onSubmit={handleForgotRequest}
                className="rounded-2xl border border-[#D8CFFF] dark:border-[#342A5B] bg-[#F7F4FF]/80 dark:bg-[#19152B]/80 backdrop-blur-md p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#6D4AFF] text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <h2 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#6D4AFF]" />
                        <span>
                          {isEn
                            ? 'Section 1 · Request Email OTP'
                            : 'ส่วนที่ 1 · ส่งรหัส OTP ไปยังอีเมลที่สมัครสมาชิก'}
                        </span>
                      </h2>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5 leading-relaxed">
                        {isEn
                          ? 'Only previously registered email addresses can receive a reset OTP.'
                          : 'กรอกอีเมลที่เคยสมัครสมาชิกกับเราไว้แล้วเท่านั้น ระบบจะตรวจสอบบัญชีและส่งรหัส OTP 6 หลักให้'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => {
                      setForgotEmail(e.target.value);
                      if (otpRequestedForEmail && e.target.value.trim() !== otpRequestedForEmail) {
                        setOtpRequestedForEmail(null);
                        setInfoMsg(null);
                      }
                    }}
                    placeholder="prize@example.com"
                    className="flex-1 px-4 py-2.5 rounded-full bg-white/90 dark:bg-[#131020]/90 border border-[#6D4AFF]/20 dark:border-[#2E2945] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !forgotEmail.trim()}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-55 text-white font-semibold cursor-pointer shrink-0 transition-colors"
                  >
                    {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                    <span>
                      {otpRequestedForEmail
                        ? isEn
                          ? 'Resend OTP'
                          : 'ส่ง OTP อีกครั้ง'
                        : isEn
                          ? 'Send OTP'
                          : 'ส่งรหัส OTP'}
                    </span>
                  </button>
                </div>

                {infoMsg && (
                  <p className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-emerald-700 dark:text-emerald-300 font-medium">
                    {infoMsg}
                  </p>
                )}

                {errorMsg && !otpRequestedForEmail && !useRecoveryKeyDirect && (
                  <p className="rounded-xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setUseRecoveryKeyDirect((v) => !v);
                    setForgotMethod('recovery_key');
                    setErrorMsg(null);
                  }}
                  className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                >
                  {useRecoveryKeyDirect
                    ? isEn
                      ? 'Hide direct Recovery Key entry'
                      : 'ซ่อนช่องกรอก Recovery Key ล่วงหน้า'
                    : isEn
                      ? 'Already have an 8-digit Recovery Key? Unlock Section 2 →'
                      : 'มีรหัส Recovery Key 8 หลักอยู่แล้ว? เปิดส่วนที่ 2 →'}
                </button>
              </form>

              {/* SECTION 2: Enter OTP & Set New Password */}
              {(() => {
                const isSection2Ready = Boolean(otpRequestedForEmail) || useRecoveryKeyDirect;
                return (
                  <form
                    onSubmit={handleForgotConfirm}
                    className={`rounded-2xl border p-4 space-y-3.5 transition-opacity ${
                      isSection2Ready
                        ? 'border-[#6D4AFF]/55 bg-white/85 dark:bg-[#15131E]/85 shadow-xs'
                        : 'border-[#E6E3EF] dark:border-[#282438] bg-[#F7F7FA]/75 dark:bg-[#12101A]/75 opacity-65'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${
                          isSection2Ready
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#D6D1E6] dark:bg-[#2C2644] text-[#5D596C] dark:text-[#A19DB2]'
                        }`}
                      >
                        2
                      </span>
                      <div>
                        <h2 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-[#6D4AFF]" />
                          <span>
                            {isEn
                              ? 'Section 2 · Enter OTP & Set New Password'
                              : 'ส่วนที่ 2 · กรอกรหัส OTP และตั้งรหัสผ่านใหม่'}
                          </span>
                        </h2>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5">
                          {isSection2Ready
                            ? otpRequestedForEmail
                              ? isEn
                                ? `Enter the 6-digit OTP sent to ${otpRequestedForEmail} and choose a new password.`
                                : `นำรหัส OTP 6 หลักที่ได้รับในอีเมล ${otpRequestedForEmail} มากรอกเพื่อตั้งรหัสผ่านใหม่`
                              : isEn
                                ? 'Enter your registered email, 8-character Recovery Key, and new password.'
                                : 'กรอกอีเมลที่สมัครไว้ รหัส Recovery Key 8 หลัก และรหัสผ่านใหม่'
                            : isEn
                              ? 'Complete Section 1 first to receive an OTP in your email.'
                              : 'กรุณากรอกอีเมลและกดส่งรหัส OTP ในส่วนที่ 1 ด้านบนก่อนจึงจะตั้งรหัสผ่านใหม่ได้'}
                        </p>
                      </div>
                    </div>

                    {useRecoveryKeyDirect && !otpRequestedForEmail && (
                      <div>
                        <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                          {isEn ? 'Registered Email *' : 'อีเมลที่ใช้สมัครสมาชิก *'}
                        </label>
                        <input
                          type="email"
                          required
                          disabled={!isSection2Ready}
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="prize@example.com"
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                        {forgotMethod === 'otp' && !useRecoveryKeyDirect
                          ? isEn
                            ? '6-Digit OTP from Email (or 8-char Recovery Key) *'
                            : 'รหัส OTP 6 หลักจากอีเมล (หรือ Recovery Key 8 หลัก) *'
                          : isEn
                            ? '8-Character Recovery Key *'
                            : 'รหัสกู้คืนบัญชี (Recovery Key 8 หลัก) *'}
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!isSection2Ready}
                        minLength={6}
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                        placeholder={forgotMethod === 'otp' && !useRecoveryKeyDirect ? '000000' : 'A1B2C3D4'}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] font-mono tracking-[0.25em] text-center text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF] disabled:cursor-not-allowed"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                          {isEn ? 'New Password (min 8 chars) *' : 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร) *'}
                        </label>
                        <input
                          type="password"
                          required
                          disabled={!isSection2Ready}
                          minLength={8}
                          maxLength={128}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                          {isEn ? 'Confirm New Password *' : 'ยืนยันรหัสผ่านใหม่ *'}
                        </label>
                        <input
                          type="password"
                          required
                          disabled={!isSection2Ready}
                          minLength={8}
                          maxLength={128}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                        />
                      </div>
                    </div>

                    {errorMsg && isSection2Ready && (
                      <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading || !isSection2Ready}
                      className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-50 text-white font-semibold transition-colors cursor-pointer"
                    >
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                      <span>{isEn ? 'Confirm New Password' : 'ยืนยันตั้งรหัสผ่านใหม่'}</span>
                    </button>
                  </form>
                );
              })()}
            </motion.div>
          ) : null}
        </motion.div>
      </div>
    </section>
  );
}
