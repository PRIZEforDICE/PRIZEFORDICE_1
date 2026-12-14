import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Film,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { MemberPortalTab, useMemberAuth } from '../context/MemberAuthContext';
import { cmsStore, resolveGalleryMediaKind } from '../services/cmsStore';
import { GalleryItem } from '../types/cms';
import { ModalPortal, useBodyScrollLock } from './ModalPortal';
import { PrizeVerifiedBadge } from './PrizeVerifiedBadge';
import { SmartMedia } from './SmartMedia';
import { resolveAppAssetUrl } from '../utils/assetUrl';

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

interface MemberPortalModalProps {
  onNavigate?: (path: string) => void;
}

export function MemberPortalModal({ onNavigate }: MemberPortalModalProps = {}) {
  const { isEn } = useLanguage();
  const {
    memberUser,
    memberToken,
    isLoading,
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
    regenerateRecoveryKey,
    deleteAccount,
    signOut,
  } = useMemberAuth();

  const [activeTab, setActiveTab] = useState<MemberPortalTab>(portalTab);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);

  // Forgot password state (2 clearly separated sections)
  const [forgotEmail, setForgotEmail] = useState('');
  const [otpRequestedForEmail, setOtpRequestedForEmail] = useState<string | null>(null);
  const [useRecoveryKeyDirect, setUseRecoveryKeyDirect] = useState(false);
  const [forgotMethod, setForgotMethod] = useState<'otp' | 'recovery_key'>('otp');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  // Dashboard state
  const [renameInput, setRenameInput] = useState('');
  const [renameSuccess, setRenameSuccess] = useState<string | null>(null);
  const [myPosts, setMyPosts] = useState<GalleryItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  useEffect(() => {
    if (!isPortalOpen) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setRenameSuccess(null);
    setConfirmDeleteAccount(false);
    setConfirmDeletePostId(null);
    if (memberUser) {
      setActiveTab('dashboard');
      setRenameInput(memberUser.displayName);
    } else {
      setActiveTab(portalTab === 'dashboard' ? 'signin' : portalTab);
    }
  }, [isPortalOpen, portalTab, memberUser?.id]);

  useEffect(() => {
    if (memberUser) {
      setRenameInput(memberUser.displayName);
    }
  }, [memberUser]);

  const loadMyPosts = useCallback(async () => {
    if (!memberUser) {
      setMyPosts([]);
      return;
    }
    setPostsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;
      const res = await fetch('/api/member-auth/my-posts', {
        credentials: 'include',
        headers,
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { items?: GalleryItem[] };
        setMyPosts(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setPostsLoading(false);
    }
  }, [memberUser, memberToken]);

  useEffect(() => {
    if (isPortalOpen && memberUser) {
      void loadMyPosts();
    }
  }, [isPortalOpen, memberUser, loadMyPosts]);

  useBodyScrollLock(isPortalOpen);

  useEffect(() => {
    if (!isPortalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        closePortalModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPortalOpen, isLoading, closePortalModal]);

  if (!isPortalOpen) return null;

  const handleAuthFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (activeTab === 'signup') {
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
      setActiveTab('dashboard');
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
    setActiveTab('dashboard');
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้');
      return;
    }
    setActiveTab('dashboard');
  };

  const handleXLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await signInWithX();
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถเข้าสู่ระบบด้วย X ได้');
      return;
    }
    setActiveTab('dashboard');
  };

  const handleLinkGoogle = async () => {
    setErrorMsg(null);
    setLinkSuccess(null);
    const res = await linkGoogleAccount();
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถเชื่อมโยงบัญชี Google ได้');
      return;
    }
    setLinkSuccess(
      isEn
        ? 'Google account linked! You can now sign in with either X or Google.'
        : 'เชื่อมต่อบัญชี Google สำเร็จแล้ว สามารถใช้ทั้ง X และ Google เข้าสู่ระบบบัญชีนี้ได้'
    );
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
          ? `A 6-digit OTP has been sent to ${targetEmail}. Please check your inbox and enter it in Section 2.`
          : `ส่งรหัส OTP 6 หลักไปยัง ${targetEmail} เรียบร้อยแล้ว กรุณานำรหัสมากรอกในส่วนที่ 2 ด้านล่าง`)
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
    setActiveTab('dashboard');
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setRenameSuccess(null);
    const trimmed = renameInput.trim();
    if (trimmed.length < 2) {
      setErrorMsg(
        isEn
          ? 'Display name must be at least 2 characters.'
          : 'กรุณากรอกชื่อแสดงผลอย่างน้อย 2 ตัวอักษร'
      );
      return;
    }
    const res = await updateDisplayName(trimmed);
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถเปลี่ยนชื่อได้');
      return;
    }
    setRenameSuccess(
      isEn
        ? 'Display name updated! Next rename will be available in 7 days.'
        : 'เปลี่ยนชื่อเรียบร้อยแล้ว (เปลี่ยนชื่อได้อีกครั้งใน 7 วัน)'
    );
  };

  const handleDeleteMyPost = async (item: GalleryItem) => {
    setDeletingPostId(item.id);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = {};
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;
      const res = await fetch(`/api/gallery/items/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(data.message || data.error || 'ไม่สามารถลบรายการนี้ได้');
        return;
      }
      setMyPosts((prev) => prev.filter((p) => p.id !== item.id));
      cmsStore.removeFanGalleryItem(item.id);
      setConfirmDeletePostId(null);
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleDeleteAccount = async () => {
    setErrorMsg(null);
    const res = await deleteAccount();
    if (!res.ok) {
      setErrorMsg(res.error || 'ไม่สามารถลบบัญชีได้');
      return;
    }
    closePortalModal();
  };

  const handleCopyRecoveryKey = async () => {
    if (!lastRecoveryKey) return;
    try {
      await navigator.clipboard.writeText(lastRecoveryKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const nowTs = Date.now();
  const isRenameInCooldown = Boolean(memberUser?.nextRenameAt && nowTs < memberUser.nextRenameAt);
  const nextRenameLabel = memberUser?.nextRenameAt
    ? new Date(memberUser.nextRenameAt).toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const switchTab = (next: MemberPortalTab) => {
    setActiveTab(next);
    setErrorMsg(null);
    setInfoMsg(null);
    openPortalModal(next);
  };

  return (
    <ModalPortal isLocked={isPortalOpen}>
      <div
        className="fixed inset-0 z-[120] bg-[#0D0C12]/72 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => !isLoading && closePortalModal()}
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'PRIZE Member Account' : 'บัญชีสมาชิก พี่ไพรซ์ (PRIZE)'}
      >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl bg-white/92 dark:bg-[#15131E]/92 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#2F274B] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between gap-3 shrink-0 bg-[#FAF9FC] dark:bg-[#120F1B]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#6D4AFF]/12 text-[#6D4AFF] dark:text-[#C5B6FF] flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8] truncate flex items-center gap-1.5">
                {memberUser ? (
                  <>
                    <span className="truncate">
                      {isEn
                        ? `PRIZE Account · ${memberUser.displayName}`
                        : `บัญชี พี่ไพรซ์ · ${memberUser.displayName}`}
                    </span>
                    <PrizeVerifiedBadge size="xs" />
                  </>
                ) : isEn ? (
                  'PRIZE Member Sign In'
                ) : (
                  'เข้าสู่ระบบ พี่ไพรซ์ (PRIZE)'
                )}
              </h2>
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
                {memberUser
                  ? isEn
                    ? 'Manage profile name, recovery key & your Gallery posts'
                    : 'จัดการโปรไฟล์ เปลี่ยนชื่อ และลบรูป/วิดีโอที่คุณโพสต์ได้ด้วยตัวเอง'
                  : isEn
                    ? 'Sign in with Email, Google, or X to share media & manage posts'
                    : 'เข้าสู่ระบบด้วย Email, Google หรือ X เพื่อโพสต์สื่อและจัดการบัญชีของฉัน'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={closePortalModal}
            aria-label={isEn ? 'Close dialog' : 'ปิดหน้าต่าง'}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto text-xs">
          {/* One-Time Recovery Key Reveal Banner */}
          {lastRecoveryKey && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 p-3.5 space-y-2 text-amber-900 dark:text-amber-100">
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
              <p className="text-[11px] opacity-90 leading-relaxed">
                {isEn
                  ? 'Use this 8-character key if you ever forget your password.'
                  : 'ใช้รหัส 8 หลักนี้เพื่อตั้งรหัสผ่านใหม่ได้ทันทีหากลืมรหัสผ่าน (กรุณาคัดลอกเก็บไว้)'}
              </p>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#130F21] border border-amber-200 dark:border-amber-800/70">
                <code className="font-mono text-sm font-bold tracking-[0.2em] text-[#6D4AFF] dark:text-[#D5C9FF]">
                  {lastRecoveryKey}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyRecoveryKey()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-100 font-semibold cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey ? (isEn ? 'Copied' : 'คัดลอกแล้ว') : (isEn ? 'Copy' : 'คัดลอก')}</span>
                </button>
              </div>
            </div>
          )}

          {!memberUser ? (
            <>
              {/* Auth Mode Tabs — Sign In & Sign Up ONLY (Forgot Password is separate) */}
              {activeTab !== 'forgot' && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#EFEAFF]/75 dark:bg-[#1E1835]/80 border border-[#6D4AFF]/20 dark:border-[#9E87FF]/25 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => switchTab('signin')}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full font-semibold transition-all cursor-pointer ${
                      activeTab === 'signin'
                        ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                        : 'text-[#4930A8] dark:text-[#D5C9FF] hover:bg-white/60 dark:hover:bg-[#2A214B]/60'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('signup')}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full font-semibold transition-all cursor-pointer ${
                      activeTab === 'signup'
                        ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                        : 'text-[#4930A8] dark:text-[#D5C9FF] hover:bg-white/60 dark:hover:bg-[#2A214B]/60'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign Up' : 'สมัครสมาชิก'}</span>
                  </button>
                </div>
              )}

              {activeTab !== 'forgot' ? (
                <>
                  {/* Social Sign-In Buttons: Google + X */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void handleGoogleLogin()}
                      className="h-10 px-4 rounded-xl border border-[#E6E3EF] dark:border-[#2E2945] bg-white dark:bg-[#1B172B] hover:border-[#6D4AFF] text-[#22212A] dark:text-[#F4F3F8] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <GoogleGlyph />
                      <span>{isEn ? 'Continue with Google' : 'เข้าสู่ระบบด้วย Google'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void handleXLogin()}
                      className="h-10 px-4 rounded-xl border border-[#22212A] dark:border-[#3A3554] bg-[#14121B] hover:bg-[#221E2E] text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <XBrandGlyph />
                      <span>{isEn ? 'Continue with X' : 'เข้าสู่ระบบด้วย X'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-[#8E89A3] dark:text-[#8E88A8]">
                    <div className="h-px flex-1 bg-[#E6E3EF] dark:bg-[#282438]" />
                    <span>{isEn ? 'or use email' : 'หรือใช้อีเมลของคุณ'}</span>
                    <div className="h-px flex-1 bg-[#E6E3EF] dark:bg-[#282438]" />
                  </div>

                  <form onSubmit={handleAuthFormSubmit} className="space-y-3.5">
                    {activeTab === 'signup' && (
                      <div>
                        <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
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
                          className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                        {isEn ? 'Email Address *' : 'อีเมล *'}
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="prize@example.com"
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                          {isEn ? 'Password (min 8 chars) *' : 'รหัสผ่าน (อย่างน้อย 8 ตัวอักษร) *'}
                        </label>
                        {activeTab === 'signin' && (
                          <button
                            type="button"
                            onClick={() => {
                              setForgotEmail(email);
                              switchTab('forgot');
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
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      />
                    </div>

                    {errorMsg && (
                      <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                        {errorMsg}
                      </p>
                    )}

                    <div className="pt-1 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={closePortalModal}
                        className="px-4 py-2 rounded-full bg-[#EFEAFF]/75 dark:bg-[#2A214B]/70 border border-[#6D4AFF]/25 text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer transition-all"
                      >
                        {isEn ? 'Cancel' : 'ยกเลิก'}
                      </button>
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#6D4AFF]/88 hover:bg-[#6D4AFF] disabled:opacity-60 text-white font-semibold cursor-pointer transition-all shadow-sm"
                      >
                        {isLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : activeTab === 'signup' ? (
                          <UserPlus className="w-3.5 h-3.5" />
                        ) : (
                          <LogIn className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {activeTab === 'signup'
                            ? isEn
                              ? 'Create PRIZE Account'
                              : 'สมัครสมาชิก พี่ไพรซ์'
                            : isEn
                              ? 'Sign In'
                              : 'เข้าสู่ระบบ'}
                        </span>
                      </button>
                    </div>

                    <p className="text-[11px] text-center text-[#777584] dark:text-[#A19DB2] pt-2 border-t border-[#ECE9F4] dark:border-[#262236] leading-relaxed">
                      {isEn ? 'By continuing, you agree to our ' : 'การสมัครหรือเข้าสู่ระบบถือว่าคุณยอมรับ '}
                      <button
                        type="button"
                        onClick={() => {
                          closePortalModal();
                          if (onNavigate) onNavigate('/terms');
                          else {
                            window.history.pushState({}, '', '/terms');
                            window.dispatchEvent(new PopStateEvent('popstate'));
                          }
                        }}
                        className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                      >
                        {isEn ? 'Terms of Service' : 'ข้อกำหนดการใช้งาน'}
                      </button>
                      {isEn ? ' and ' : ' และ '}
                      <button
                        type="button"
                        onClick={() => {
                          closePortalModal();
                          if (onNavigate) onNavigate('/privacy');
                          else {
                            window.history.pushState({}, '', '/privacy');
                            window.dispatchEvent(new PopStateEvent('popstate'));
                          }
                        }}
                        className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                      >
                        {isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}
                      </button>
                      {isEn ? '.' : ''}
                    </p>
                  </form>
                </>
              ) : (
                /* Forgot Password Flow — Separate View with Back Button */
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => switchTab('signin')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFEAFF]/80 dark:bg-[#2A214B]/75 hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#D5C9FF] border border-[#6D4AFF]/25 font-semibold transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Back to Sign In' : 'กลับไปเข้าสู่ระบบ'}</span>
                  </button>
                  {/* SECTION 1: REQUEST OTP TO REGISTERED EMAIL */}
                  <form
                    onSubmit={handleForgotRequest}
                    className="rounded-2xl border border-[#E0D9FF] dark:border-[#342A5B] bg-[#FAF8FF] dark:bg-[#19152B] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-[#6D4AFF] text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                          1
                        </span>
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[#6D4AFF]" />
                            <span>
                              {isEn
                                ? 'Section 1 · Request Email OTP'
                                : 'ส่วนที่ 1 · ส่งรหัส OTP ไปยังอีเมลที่สมัครสมาชิก'}
                            </span>
                          </h3>
                          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5 leading-relaxed">
                            {isEn
                              ? 'Enter the exact email already registered with PRIZE. Only registered accounts can receive an OTP.'
                              : 'กรอกอีเมลที่เคยสมัครสมาชิกกับเราไว้แล้วเท่านั้น ระบบจะตรวจสอบบัญชีและส่งรหัส OTP 6 หลักไปที่อีเมลดังกล่าว'}
                          </p>
                        </div>
                      </div>
                      {otpRequestedForEmail && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                          {isEn ? 'OTP Sent' : 'ส่ง OTP แล้ว'}
                        </span>
                      )}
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
                        className="flex-1 px-3 py-2.5 rounded-xl bg-white dark:bg-[#131020] border border-[#E6E3EF] dark:border-[#2E2945] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      />
                      <button
                        type="submit"
                        disabled={isLoading || !forgotEmail.trim()}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-55 text-white font-semibold cursor-pointer shrink-0"
                      >
                        {isLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {otpRequestedForEmail
                            ? isEn
                              ? 'Resend OTP'
                              : 'ส่งรหัส OTP อีกครั้ง'
                            : isEn
                              ? 'Send OTP'
                              : 'ส่งรหัส OTP'}
                        </span>
                      </button>
                    </div>

                    {infoMsg && (
                      <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-emerald-700 dark:text-emerald-300 font-medium">
                        {infoMsg}
                      </p>
                    )}

                    {errorMsg && !otpRequestedForEmail && !useRecoveryKeyDirect && (
                      <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                        {errorMsg}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1">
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
                    </div>
                  </form>

                  {/* SECTION 2: ENTER OTP & SET NEW PASSWORD */}
                  {(() => {
                    const isSection2Ready = Boolean(otpRequestedForEmail) || useRecoveryKeyDirect;
                    return (
                      <form
                        onSubmit={handleForgotConfirm}
                        className={`rounded-2xl border p-4 space-y-3.5 transition-opacity ${
                          isSection2Ready
                            ? 'border-[#6D4AFF]/60 bg-white dark:bg-[#15131E] shadow-xs'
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
                            <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5">
                              <KeyRound className="w-3.5 h-3.5 text-[#6D4AFF]" />
                              <span>
                                {isEn
                                  ? 'Section 2 · Enter OTP & Set New Password'
                                  : 'ส่วนที่ 2 · กรอกรหัส OTP และตั้งรหัสผ่านใหม่'}
                              </span>
                            </h3>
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
                              className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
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
                            className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] font-mono tracking-[0.25em] text-center text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF] disabled:cursor-not-allowed"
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
                              className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF] disabled:cursor-not-allowed"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                              {isEn ? 'Confirm New Password *' : 'ยืนยันรหัสผ่านใหม่อีกครั้ง *'}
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
                              className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF] disabled:cursor-not-allowed"
                            />
                          </div>
                        </div>

                        {errorMsg && isSection2Ready && (
                          <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                            {errorMsg}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => switchTab('signin')}
                            className="inline-flex items-center gap-1 text-[#777584] hover:text-[#22212A] dark:hover:text-white font-semibold cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Back to Sign In' : 'กลับไปหน้าเข้าสู่ระบบ'}</span>
                          </button>
                          <button
                            type="submit"
                            disabled={isLoading || !isSection2Ready}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-50 text-white font-semibold cursor-pointer"
                          >
                            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>{isEn ? 'Save New Password' : 'ยืนยันตั้งรหัสผ่านใหม่'}</span>
                          </button>
                        </div>
                      </form>
                    );
                  })()}
                </div>
              )}
            </>
          ) : (
            /* Authenticated PRIZE / พี่ไพรซ์ Account Dashboard */
            <div className="space-y-5">
              {/* Identity Summary */}
              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#2C2644] bg-[#F8F5FF]/80 dark:bg-[#1B172E] p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {memberUser.avatarUrl ? (
                    <img
                      src={resolveAppAssetUrl(memberUser.avatarUrl)}
                      alt={memberUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-cover border border-[#D8CEFF] shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#6D4AFF] text-white font-bold text-base flex items-center justify-center shrink-0">
                      {memberUser.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-[#22212A] dark:text-[#F4F3F8] truncate inline-flex items-center gap-1">
                        <span className="truncate">{memberUser.displayName}</span>
                        <PrizeVerifiedBadge size="sm" />
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#6D4AFF]/15 text-[#6D4AFF] dark:text-[#D5C9FF] text-[10px] font-bold uppercase">
                        {memberUser.provider || 'email'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate mt-0.5">
                      {memberUser.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        closePortalModal();
                        onNavigate('/dashboard');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] text-white font-semibold transition-colors cursor-pointer"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Full Dashboard' : 'เปิดแดชบอร์ดเต็ม'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void signOut()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#322C4A] bg-white dark:bg-[#141120] text-[#777584] hover:text-rose-600 hover:border-rose-300 font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign Out' : 'ออกจากระบบ'}</span>
                  </button>
                </div>
              </div>

              {/* Section 1: Rename Display Name (7-Day Cooldown) */}
              <form
                onSubmit={handleRenameSubmit}
                className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    <Edit3 className="w-3.5 h-3.5 text-[#6D4AFF]" />
                    <span>{isEn ? 'Display Name' : 'เปลี่ยนชื่อแสดงผล (พี่ไพรซ์)'}</span>
                  </div>
                  <span className="text-[10px] text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Once every 7 days' : 'เปลี่ยนได้ 1 ครั้งทุก 7 วัน'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    disabled={isRenameInCooldown || isLoading}
                    value={renameInput}
                    onChange={(e) => setRenameInput(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] disabled:opacity-60 focus:outline-none focus:border-[#6D4AFF]"
                  />
                  <button
                    type="submit"
                    disabled={
                      isRenameInCooldown ||
                      isLoading ||
                      renameInput.trim() === memberUser.displayName
                    }
                    className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-50 text-white font-semibold cursor-pointer shrink-0"
                  >
                    {isEn ? 'Save Name' : 'บันทึกชื่อใหม่'}
                  </button>
                </div>

                {isRenameInCooldown && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-300 font-medium">
                    {isEn
                      ? `Cooldown active. Next rename available on ${nextRenameLabel}.`
                      : `เพิ่งเปลี่ยนชื่อไปเมื่อเร็ว ๆ นี้ สามารถเปลี่ยนชื่อได้อีกครั้งในวันที่ ${nextRenameLabel}`}
                  </p>
                )}

                {renameSuccess && (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    {renameSuccess}
                  </p>
                )}
              </form>

              {/* Link Google Account Card for X / Email Signed-In Members */}
              {(() => {
                const providers =
                  memberUser.linkedProviders && memberUser.linkedProviders.length > 0
                    ? memberUser.linkedProviders
                    : [memberUser.provider || 'email'];
                const hasGoogle = providers.includes('google');
                const hasX = providers.includes('x');
                return (
                  <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-[#6D4AFF]" />
                        <span>{isEn ? 'Linked Accounts (X / Google)' : 'บัญชีที่เชื่อมต่อ (X / Google)'}</span>
                      </p>
                      <span className="text-[10px] font-semibold uppercase text-[#6D4AFF] dark:text-[#B9A7FF]">
                        {providers.join(' + ')}
                      </span>
                    </div>

                    {hasGoogle ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <GoogleGlyph />
                          <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-200 truncate">
                            {hasX
                              ? `Google (${memberUser.googleEmail || memberUser.email}) + X เชื่อมต่อแล้ว`
                              : `Google (${memberUser.googleEmail || memberUser.email})`}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                          <Check className="w-3 h-3" />
                          <span>{isEn ? 'Linked' : 'เชื่อมต่อแล้ว'}</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438]">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                            {isEn ? 'Link Google to this account' : 'เชื่อมต่อบัญชี Google เพิ่มเติม'}
                          </p>
                          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                            {isEn
                              ? 'Use both X and Google to access the same PRIZE profile.'
                              : 'สามารถล็อกอินเข้าบัญชีเดียวกันได้ทั้ง X และ Google'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void handleLinkGoogle()}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-60 text-white font-semibold cursor-pointer shrink-0"
                        >
                          <GoogleGlyph />
                          <span>{isEn ? 'Link Google' : 'เชื่อมต่อ Google'}</span>
                        </button>
                      </div>
                    )}

                    {linkSuccess && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {linkSuccess}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Section 2: Recovery Key (for Email accounts) */}
              {(!memberUser.provider || memberUser.provider === 'email') && (
                <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#6D4AFF]" />
                      <span>{isEn ? 'Password Recovery Key' : 'รหัสกู้คืนบัญชีกรณีลืมรหัสผ่าน'}</span>
                    </p>
                    <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                      {memberUser.hasRecoveryKey
                        ? isEn
                          ? 'Active. Regenerate a new key if you lost your previous one.'
                          : 'เปิดใช้งานอยู่ — กดสร้างใหม่ได้ทันทีหากทำรหัสเดิมหาย'
                        : isEn
                          ? 'Generate an 8-character recovery key.'
                          : 'กดสร้างรหัส 8 หลักเก็บไว้สำหรับกู้คืนรหัสผ่าน'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void regenerateRecoveryKey()}
                    className="px-3 py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#2E2945] hover:border-[#6D4AFF] text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer"
                  >
                    {isEn ? 'Generate New Key' : 'สร้าง Recovery Key ใหม่'}
                  </button>
                </div>
              )}

              {/* Section 3: My Uploaded Gallery Posts */}
              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    {isEn ? `My Shared Media (${myPosts.length})` : `สื่อที่ฉันโพสต์ในแกลเลอรี (${myPosts.length})`}
                  </p>
                  {postsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6D4AFF]" />}
                </div>

                {myPosts.length === 0 && !postsLoading ? (
                  <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] py-3 text-center bg-[#FAF9FC] dark:bg-[#110F18] rounded-xl">
                    {isEn
                      ? 'You have not uploaded any photos or videos yet.'
                      : 'คุณยังไม่ได้อัปโหลดรูปภาพหรือวิดีโอลงในคลังสื่อ'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {myPosts.map((post) => {
                      const kind = resolveGalleryMediaKind(post);
                      const confirming = confirmDeletePostId === post.id;
                      const isDeleting = deletingPostId === post.id;
                      return (
                        <div
                          key={post.id}
                          className="rounded-xl border border-[#ECE9F4] dark:border-[#262236] bg-[#FAF9FC] dark:bg-[#110F18] p-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-14 h-10 rounded-lg overflow-hidden bg-[#171326] shrink-0 relative">
                              {post.image && (
                                <SmartMedia
                                  src={post.image}
                                  alt={post.title}
                                  className="w-full h-full object-cover"
                                />
                              )}
                              <span className="absolute bottom-0.5 right-0.5 bg-black/75 text-white p-0.5 rounded">
                                {kind === 'video' ? (
                                  <Film className="w-2.5 h-2.5" />
                                ) : (
                                  <ImageIcon className="w-2.5 h-2.5" />
                                )}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#22212A] dark:text-[#F4F3F8] truncate">
                                {post.title}
                              </p>
                              <p className="text-[10px] text-[#777584] dark:text-[#A19DB2] truncate">
                                {post.relatedArtist} · {post.date}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {confirming ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDeleteMyPost(post)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  {isDeleting ? '...' : isEn ? 'Confirm' : 'ยืนยันลบ'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeletePostId(null)}
                                  className="px-2 py-1 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-[11px] cursor-pointer"
                                >
                                  {isEn ? 'Cancel' : 'ยกเลิก'}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePostId(post.id)}
                                aria-label={isEn ? 'Delete post' : 'ลบโพสต์'}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>{isEn ? 'Delete' : 'ลบโพสต์'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                  {errorMsg}
                </p>
              )}

              {/* Section 4: Permanent Account Deletion */}
              <div className="pt-2 border-t border-[#E6E3EF] dark:border-[#282438]">
                {!confirmDeleteAccount ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                      {isEn
                        ? 'Need to leave? Deleting your account removes all your shared posts.'
                        : 'ต้องการลบบัญชี? การลบบัญชีจะลบข้อมูลและโพสต์ทั้งหมดของคุณออกถาวร'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAccount(true)}
                      className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
                    >
                      {isEn ? 'Delete Account' : 'ลบบัญชีถาวร'}
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/40 p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <p className="text-[11px] font-medium leading-relaxed">
                        {isEn
                          ? 'Are you sure? Your PRIZE account and all your uploaded Gallery images/videos will be permanently deleted.'
                          : 'ยืนยันการลบบัญชี พี่ไพรซ์ ใช่หรือไม่? บัญชีและรูปภาพ/วิดีโอทั้งหมดที่คุณอัปโหลดไว้จะถูกลบถาวรและกู้คืนไม่ได้'}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => setConfirmDeleteAccount(false)}
                        className="px-3 py-1.5 rounded-lg border border-[#E6E3EF] dark:border-[#322C4A] bg-white dark:bg-[#15131E] text-[#22212A] dark:text-[#F4F3F8] font-semibold cursor-pointer"
                      >
                        {isEn ? 'Cancel' : 'ยกเลิก'}
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => void handleDeleteAccount()}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                      >
                        {isLoading ? '...' : isEn ? 'Confirm Delete Account' : 'ยืนยันลบบัญชีถาวร'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
    </ModalPortal>
  );
}
