import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Film,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useMemberAuth } from '../context/MemberAuthContext';
import { cmsStore, resolveGalleryMediaAssets, resolveGalleryMediaKind } from '../services/cmsStore';
import { GalleryItem } from '../types/cms';
import { DiceMark } from './DiceMark';
import { PrizeVerifiedBadge } from './PrizeVerifiedBadge';
import { SmartMedia } from './SmartMedia';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';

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

interface MemberDashboardPageProps {
  onNavigate: (path: string, targetItemId?: string) => void;
}

type PostFilter = 'all' | 'image' | 'video';

export function MemberDashboardPage({ onNavigate }: MemberDashboardPageProps) {
  const { isEn } = useLanguage();
  const {
    memberUser,
    memberToken,
    isLoading,
    isHydratingSession,
    lastRecoveryKey,
    clearLastRecoveryKey,
    linkGoogleAccount,
    updateDisplayName,
    updateAvatar,
    removeAvatar,
    regenerateRecoveryKey,
    deleteAccount,
    signOut,
  } = useMemberAuth();

  const [renameInput, setRenameInput] = useState('');
  const [renameSuccess, setRenameSuccess] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const [myPosts, setMyPosts] = useState<GalleryItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postFilter, setPostFilter] = useState<PostFilter>('all');
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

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
      // Keep current list on transient network failure
    } finally {
      setPostsLoading(false);
    }
  }, [memberUser, memberToken]);

  useEffect(() => {
    if (memberUser) {
      void loadMyPosts();
    } else {
      setMyPosts([]);
    }
  }, [memberUser, memberToken, loadMyPosts]);

  const imagePostsCount = useMemo(
    () =>
      myPosts.filter((p) =>
        resolveGalleryMediaAssets(p).some((m) => m.mediaKind === 'image')
      ).length,
    [myPosts]
  );
  const videoPostsCount = useMemo(
    () =>
      myPosts.filter((p) =>
        resolveGalleryMediaAssets(p).some((m) => m.mediaKind === 'video')
      ).length,
    [myPosts]
  );

  const visiblePosts = useMemo(() => {
    if (postFilter === 'image') {
      return myPosts.filter((p) =>
        resolveGalleryMediaAssets(p).some((m) => m.mediaKind === 'image')
      );
    }
    if (postFilter === 'video') {
      return myPosts.filter((p) =>
        resolveGalleryMediaAssets(p).some((m) => m.mediaKind === 'video')
      );
    }
    return myPosts;
  }, [myPosts, postFilter]);

  const nowTs = Date.now();
  const isRenameInCooldown = Boolean(memberUser?.nextRenameAt && nowTs < memberUser.nextRenameAt);
  const nextRenameLabel = memberUser?.nextRenameAt
    ? new Date(memberUser.nextRenameAt).toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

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
        : 'บันทึกชื่อแสดงผลใหม่เรียบร้อยแล้ว (เปลี่ยนชื่อได้อีกครั้งใน 7 วัน)'
    );
  };

  const handleAvatarFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setAvatarSuccess(null);

    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMsg(
        isEn
          ? 'Please select a PNG, JPG, or WEBP image.'
          : 'กรุณาเลือกไฟล์รูปภาพ PNG, JPG หรือ WEBP เท่านั้น'
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg(
        isEn ? 'Profile picture must be 5 MB or smaller.' : 'ขนาดรูปโปรไฟล์ต้องไม่เกิน 5 MB'
      );
      return;
    }

    setAvatarBusy(true);
    try {
      const res = await updateAvatar(file);
      if (!res.ok) {
        setErrorMsg(res.error || 'ไม่สามารถเปลี่ยนรูปโปรไฟล์ได้');
        return;
      }
      setAvatarSuccess(
        isEn ? 'Profile picture updated!' : 'อัปเดตรูปโปรไฟล์เรียบร้อยแล้ว'
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setErrorMsg(null);
    setAvatarSuccess(null);
    setAvatarBusy(true);
    try {
      const res = await removeAvatar();
      if (!res.ok) {
        setErrorMsg(res.error || 'ไม่สามารถลบรูปโปรไฟล์ได้');
        return;
      }
      setAvatarSuccess(
        isEn ? 'Profile picture removed.' : 'ลบรูปโปรไฟล์เรียบร้อยแล้ว'
      );
    } finally {
      setAvatarBusy(false);
    }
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
    onNavigate('/');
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
      // Ignore clipboard failure
    }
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
        : 'เชื่อมต่อบัญชี Google สำเร็จแล้ว สามารถใช้ทั้ง X และ Google เข้าสู่ระบบบัญชีนี้ได้ทันที'
    );
  };

  const linkedProviders = useMemo(() => {
    if (!memberUser) return [];
    if (memberUser.linkedProviders && memberUser.linkedProviders.length > 0) {
      return memberUser.linkedProviders;
    }
    return [memberUser.provider || 'email'];
  }, [memberUser]);

  const hasGoogleLinked = linkedProviders.includes('google');
  const hasXLinked = linkedProviders.includes('x');

  if (isHydratingSession) {
    return (
      <section className="pt-28 pb-20 min-h-[82vh] bg-[#F7F7FA] dark:bg-[#0D0C12] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-[#777584] dark:text-[#A19DB2]">
          <Loader2 className="w-4 h-4 animate-spin text-[#6D4AFF]" />
          <span>{isEn ? 'Loading PRIZE dashboard...' : 'กำลังโหลดแดชบอร์ดสมาชิก...'}</span>
        </div>
      </section>
    );
  }

  if (!memberUser) {
    const goAuth = (path: '/login' | '/signup') => {
      try {
        window.sessionStorage.setItem('pfd_login_return', '/dashboard');
      } catch {
        // Ignore
      }
      onNavigate(path);
    };

    return (
      <section className="pt-28 pb-20 min-h-[82vh] bg-[#F7F7FA] dark:bg-[#0D0C12]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-xl mx-auto px-4 sm:px-6"
        >
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF] dark:bg-[#251D40] border border-[#DFD6FF]/85 dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] mb-6 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to Home' : 'กลับสู่หน้าแรก'}</span>
          </button>

          <div className="rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E6E3EF]/85 dark:border-[#282438] p-7 sm:p-10 text-center space-y-5 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-[#EFEAFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#C5B6FF] mx-auto flex items-center justify-center">
              <LayoutDashboard className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
                {isEn ? 'PRIZE Member Dashboard' : 'แดชบอร์ดสมาชิก พี่ไพรซ์'}
              </h1>
              <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                {isEn
                  ? 'Sign in with Email, Google, or X to manage your PRIZE profile name, recovery key, and shared DICE Gallery photos or videos.'
                  : 'เข้าสู่ระบบด้วยอีเมล, Google หรือ X เพื่อเข้าใช้งานแดชบอร์ดส่วนตัว จัดการชื่อแสดงผล รหัสกู้คืนบัญชี และรูปภาพ/วิดีโอที่คุณแบ่งปัน'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => goAuth('/login')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] border border-[#8E73FF]/50 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
              </button>
              <button
                type="button"
                onClick={() => goAuth('/signup')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] text-[#4930A8] dark:text-[#EFEAFF] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-[#6D4AFF] dark:text-[#C5B6FF]" />
                <span>{isEn ? 'Create PRIZE Account' : 'สมัครสมาชิกใหม่'}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="pt-28 pb-20 min-h-[85vh] bg-[#F7F7FA] dark:bg-[#0D0C12]">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-4 sm:px-6 space-y-7"
      >
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6E3EF] dark:border-[#282438]">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
              <DiceMark className="w-4 h-4" pips={6} colorful />
              <span>PRIZE MEMBER WORKSPACE</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2 flex-wrap">
              <span>
                {isEn ? `Welcome back, ${memberUser.displayName}` : `แดชบอร์ดของ ${memberUser.displayName}`}
              </span>
              <PrizeVerifiedBadge size="md" />
            </h1>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
              {isEn
                ? 'Manage your PRIZE identity, account security, and media contributed to the DICE archive.'
                : 'จัดการข้อมูลบัญชี พี่ไพรซ์ ความปลอดภัย และรูปภาพ/วิดีโอทั้งหมดที่คุณร่วมแบ่งปันในคลังสื่อ DICE'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('/gallery/upload')}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] border border-[#8E73FF]/50 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isEn ? 'Share Image / Video' : 'แบ่งปันรูป / วิดีโอใหม่'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/gallery')}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#C5B6FF]" />
              <span>{isEn ? 'Open Gallery' : 'ไปที่คลังสื่อ'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#C5B6FF]" />
              <span>{isEn ? 'Contact' : 'ติดต่อ'}</span>
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => {
                void signOut().then(() => onNavigate('/'));
              }}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sign Out' : 'ออกจากระบบ'}</span>
            </button>
          </div>
        </div>

        {/* One-Time Recovery Key Reveal Banner */}
        {lastRecoveryKey && (
          <div className="rounded-2xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-amber-900 dark:text-amber-100">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm">
                <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {isEn
                    ? 'Save Your Account Recovery Key'
                    : 'โปรดเก็บรหัสกู้คืนบัญชี (Recovery Key) ของคุณไว้'}
                </span>
              </div>
              <p className="text-xs opacity-90">
                {isEn
                  ? 'Use this 8-character key to reset your password if you forget it.'
                  : 'ใช้รหัส 8 หลักนี้เพื่อตั้งรหัสผ่านใหม่ได้ทันทีหากลืมรหัสผ่าน (กรุณาคัดลอกเก็บไว้)'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <code className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#130F21] border border-amber-200 dark:border-amber-800/70 font-mono text-sm font-bold tracking-[0.2em] text-[#6D4AFF] dark:text-[#D5C9FF]">
                {lastRecoveryKey}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyRecoveryKey()}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-amber-200/70 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 text-xs font-semibold cursor-pointer"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey ? (isEn ? 'Copied' : 'คัดลอกแล้ว') : (isEn ? 'Copy' : 'คัดลอก')}</span>
              </button>
              <button
                type="button"
                onClick={clearLastRecoveryKey}
                className="px-2 py-2 text-xs opacity-70 hover:opacity-100 cursor-pointer"
              >
                {isEn ? 'Hide' : 'ซ่อน'}
              </button>
            </div>
          </div>
        )}

        {/* KPI Overview Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-2 shadow-xs">
            <p className="text-xs font-medium text-[#656278] dark:text-[#A19DB2]">
              {isEn ? 'Total Shared Media' : 'สื่อที่คุณแบ่งปันทั้งหมด'}
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-[#22212A] dark:text-[#F4F3F8] tabular-nums">
              {myPosts.length}
            </p>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] tabular-nums">
              Image: {imagePostsCount} · Video: {videoPostsCount}
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-2 shadow-xs">
            <p className="text-xs font-medium text-[#656278] dark:text-[#A19DB2]">
              {isEn ? 'Display Name Policy' : 'สิทธิ์เปลี่ยนชื่อแสดงผล'}
            </p>
            <p className="text-lg sm:text-xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isRenameInCooldown
                ? isEn
                  ? 'Cooldown Active'
                  : 'ติดรอบ 7 วัน'
                : isEn
                  ? 'Ready to Edit'
                  : 'พร้อมเปลี่ยนชื่อ'}
            </p>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#6D4AFF] shrink-0" />
              <span>
                {isRenameInCooldown
                  ? isEn
                    ? `Available on ${nextRenameLabel}`
                    : `เปลี่ยนได้อีกครั้งวันที่ ${nextRenameLabel}`
                  : isEn
                    ? 'Allowed once every 7 days'
                    : 'เปลี่ยนชื่อใหม่ได้ 1 ครั้งทุก 7 วัน'}
              </span>
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-2 shadow-xs">
            <p className="text-xs font-medium text-[#656278] dark:text-[#A19DB2]">
              {isEn ? 'Account Verification' : 'การยืนยันตัวตนและบัญชี'}
            </p>
            <p className="text-lg sm:text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] uppercase">
              {linkedProviders.join(' + ')}
            </p>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] truncate">
              {memberUser.googleEmail || memberUser.email}
            </p>
          </div>
        </div>

        {/* A Little Galaxy for DICE Invitation Card */}
        <div className="rounded-3xl border border-[#6D4AFF]/25 dark:border-[#9E87FF]/25 bg-gradient-to-r from-[#160D33] via-[#1C1240] to-[#261656] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs text-white">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C4B5FD] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>A LITTLE GALAXY FOR DICE</span>
            </p>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {isEn
                ? 'Leave a Star Message for DICE in Our Little Galaxy'
                : 'พื้นที่เล็ก ๆ ให้คุณฝากข้อความและความทรงจำถึงน้องไดซ์ทั้ง 10 คน'}
            </h2>
            <p className="text-xs text-[#DDD6FE]/80">
              {isEn
                ? 'Explore drifting dice stars and share a warm message in orbit.'
                : 'ออกเดินทางสำรวจดวงดาวลูกเต๋าและส่งความรู้สึกดี ๆ ไว้ในวงโคจร'}
            </p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/little-galaxy')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#7E5FFF] text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Enter Little Galaxy' : 'เข้าสู่ A Little Galaxy'}</span>
            </button>
          </div>
        </div>

        {/* Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Account & Security Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Profile Summary & Avatar Changer */}
            <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    disabled={avatarBusy || isLoading}
                    onClick={() => avatarInputRef.current?.click()}
                    aria-label={isEn ? 'Change profile picture' : 'เปลี่ยนรูปโปรไฟล์'}
                    className="group relative w-18 h-18 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-[#DFD6FF] dark:border-[#392E63] bg-[#6D4AFF] text-white font-bold text-xl flex items-center justify-center cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF]"
                  >
                    {memberUser.avatarUrl ? (
                      <img
                        src={resolveOptimizedImageUrl(memberUser.avatarUrl, 160)}
                        alt={memberUser.displayName}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          const direct = resolveAppAssetUrl(memberUser.avatarUrl || '');
                          if (img.dataset.fallbackApplied !== '1' && direct && img.src !== direct) {
                            img.dataset.fallbackApplied = '1';
                            img.src = direct;
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{memberUser.displayName.charAt(0).toUpperCase()}</span>
                    )}
                    <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                      {avatarBusy ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Camera className="w-5 h-5" />
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={avatarBusy || isLoading}
                    onClick={() => avatarInputRef.current?.click()}
                    aria-label={isEn ? 'Upload avatar' : 'อัปโหลดรูปโปรไฟล์'}
                    className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white border-2 border-white dark:border-[#15131E] inline-flex items-center justify-center shadow-xs cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleAvatarFileChange(e)}
                    className="hidden"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{memberUser.displayName}</span>
                    <PrizeVerifiedBadge size="sm" />
                  </h2>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] truncate">
                    {memberUser.email}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={avatarBusy || isLoading}
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFEAFF] dark:bg-[#251D40] hover:bg-[#E4DBFF] dark:hover:bg-[#312654] text-[11px] font-semibold text-[#4930A8] dark:text-[#DFD5FF] cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {avatarBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Camera className="w-3 h-3" />
                      )}
                      <span>{isEn ? 'Change Photo' : 'เปลี่ยนรูปโปรไฟล์'}</span>
                    </button>
                    {memberUser.avatarUrl && (
                      <button
                        type="button"
                        disabled={avatarBusy || isLoading}
                        onClick={() => void handleRemoveAvatar()}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#E6E3EF] dark:border-[#322C4A] hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-400 text-[11px] font-medium text-[#656278] dark:text-[#A19DB2] cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isEn ? 'Remove' : 'ลบรูป'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {avatarSuccess && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {avatarSuccess}
                </p>
              )}
            </div>

            {/* Rename Display Name Card */}
            <form
              onSubmit={handleRenameSubmit}
              className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-4 text-xs shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#22212A] dark:text-[#F4F3F8]">
                  <Edit3 className="w-4 h-4 text-[#6D4AFF]" />
                  <span>{isEn ? 'Manage Display Name' : 'จัดการชื่อแสดงผล'}</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F8F5FF] dark:bg-[#221B3A] text-[11px] font-medium text-[#656278] dark:text-[#B4AFC7]">
                  {isEn ? '7-day limit' : '7 วัน / 1 ครั้ง'}
                </span>
              </div>

              <p className="text-xs text-[#656278] dark:text-[#A19DB2] leading-relaxed">
                {isEn
                  ? 'Updating your display name will also refresh the credit label on your future shared media.'
                  : 'คุณสามารถเปลี่ยนชื่อแสดงผลของพี่ไพรซ์ได้ 1 ครั้งทุก ๆ 7 วัน เพื่อป้องกันการสวมรอยในคอมมูนิตี้'}
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  disabled={isRenameInCooldown || isLoading}
                  value={renameInput}
                  onChange={(e) => setRenameInput(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-2xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-xs sm:text-[13px] text-[#22212A] dark:text-[#F4F3F8] disabled:opacity-60 focus:outline-none focus:border-[#6D4AFF]"
                />
                <button
                  type="submit"
                  disabled={
                    isRenameInCooldown ||
                    isLoading ||
                    renameInput.trim() === memberUser.displayName
                  }
                  className="px-5 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-50 text-white font-semibold cursor-pointer shrink-0 transition-colors"
                >
                  {isEn ? 'Save Name' : 'บันทึกชื่อใหม่'}
                </button>
              </div>

              {isRenameInCooldown && (
                <p className="text-xs text-amber-600 dark:text-amber-300 font-medium">
                  {isEn
                    ? `Cooldown active. Next rename available on ${nextRenameLabel}.`
                    : `สามารถเปลี่ยนชื่อได้อีกครั้งในวันที่ ${nextRenameLabel}`}
                </p>
              )}

              {renameSuccess && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {renameSuccess}
                </p>
              )}
            </form>

            {/* Linked Sign-In Accounts Card (X <-> Google Account Linking) */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-4 text-xs shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#22212A] dark:text-[#F4F3F8]">
                  <Link2 className="w-4 h-4 text-[#6D4AFF]" />
                  <span>{isEn ? 'Linked Sign-In Methods' : 'บัญชีที่เชื่อมต่อ (X / Google)'}</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F8F5FF] dark:bg-[#221B3A] text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                  {hasXLinked && hasGoogleLinked
                    ? isEn
                      ? 'Dual Linked'
                      : 'เชื่อมต่อครบแล้ว'
                    : isEn
                      ? 'Multi-Login'
                      : 'เชื่อมได้หลายบัญชี'}
                </span>
              </div>

              <p className="text-xs text-[#656278] dark:text-[#A19DB2] leading-relaxed">
                {isEn
                  ? 'Link your Google account to an X-registered profile so you can sign in seamlessly with either X or Google.'
                  : 'เมื่อเข้าสู่ระบบผ่าน X (หรืออีเมล) คุณสามารถเชื่อมต่อบัญชี Google เพิ่มเติมได้ เพื่อใช้เข้าสู่ระบบบัญชีเดียวกันได้ทั้งสองช่องทาง'}
              </p>

              <div className="space-y-2.5">
                {hasXLinked && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-2xl bg-[#F7F7FA] dark:bg-[#1A162B] border border-[#E6E3EF] dark:border-[#282438]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#14121B] text-white inline-flex items-center justify-center shrink-0">
                        <XBrandGlyph />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[#22212A] dark:text-[#F4F3F8]">X (Twitter)</p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
                          {memberUser.xUsername ? `@${memberUser.xUsername}` : memberUser.email}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                      <Check className="w-3 h-3" />
                      <span>{isEn ? 'Connected' : 'เชื่อมต่อแล้ว'}</span>
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 px-3.5 py-3 rounded-2xl bg-[#F7F7FA] dark:bg-[#1A162B] border border-[#E6E3EF] dark:border-[#282438]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-white dark:bg-[#131020] border border-[#E6E3EF] dark:border-[#2E2945] inline-flex items-center justify-center shrink-0">
                      <GoogleGlyph />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[#22212A] dark:text-[#F4F3F8]">Google</p>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
                        {hasGoogleLinked
                          ? memberUser.googleEmail || memberUser.email
                          : isEn
                            ? 'Not linked yet'
                            : 'ยังไม่ได้เชื่อมต่อบัญชี Google'}
                      </p>
                    </div>
                  </div>
                  {hasGoogleLinked ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                      <Check className="w-3 h-3" />
                      <span>{isEn ? 'Connected' : 'เชื่อมต่อแล้ว'}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void handleLinkGoogle()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-60 text-white text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      {isLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Link2 className="w-3 h-3" />
                      )}
                      <span>{isEn ? 'Link Google' : 'เชื่อมต่อ Google'}</span>
                    </button>
                  )}
                </div>
              </div>

              {linkSuccess && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {linkSuccess}
                </p>
              )}
            </motion.div>

            {/* Recovery Key Card */}
            {(!memberUser.provider || memberUser.provider === 'email') && (
              <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-3.5 text-xs shadow-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-[#22212A] dark:text-[#F4F3F8]">
                  <ShieldCheck className="w-4 h-4 text-[#6D4AFF]" />
                  <span>{isEn ? 'Password Recovery Key' : 'รหัสกู้คืนบัญชี (Recovery Key)'}</span>
                </div>
                <p className="text-xs text-[#656278] dark:text-[#A19DB2] leading-relaxed">
                  {memberUser.hasRecoveryKey
                    ? isEn
                      ? 'Your 8-character recovery key is active. Generate a new key anytime if needed.'
                      : 'เปิดใช้งานอยู่ — หากทำรหัสเดิมหาย สามารถกดสร้างรหัส 8 หลักใหม่ได้ทันที'
                    : isEn
                      ? 'Generate an 8-character recovery key for instant password recovery.'
                      : 'สร้างรหัสกู้คืน 8 หลักเก็บไว้ใช้ตั้งรหัสผ่านใหม่เมื่อลืมรหัสผ่าน'}
                </p>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void regenerateRecoveryKey()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] hover:bg-[#E4DBFF] text-[#4930A8] dark:text-[#EFEAFF] font-semibold cursor-pointer transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Generate New Key' : 'สร้าง Recovery Key ใหม่'}</span>
                </button>
              </div>
            )}

            {/* Danger Zone: Delete Account */}
            <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-3 text-xs shadow-xs">
              {!confirmDeleteAccount ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-bold text-sm text-[#22212A] dark:text-[#F4F3F8]">
                      {isEn ? 'Delete Account' : 'ลบบัญชีถาวร'}
                    </p>
                    <p className="text-xs text-[#656278] dark:text-[#A19DB2] leading-relaxed">
                      {isEn
                        ? 'Permanently remove your account and all uploaded media.'
                        : 'ลบข้อมูลบัญชีและรูปภาพ/วิดีโอทั้งหมดของคุณออกถาวร'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(true)}
                    className="px-4 py-2 rounded-full border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold cursor-pointer shrink-0 transition-colors"
                  >
                    {isEn ? 'Delete' : 'ลบบัญชี'}
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/40 p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs font-medium leading-relaxed">
                      {isEn
                        ? 'Are you sure? Your PRIZE account and all your uploaded Gallery images/videos will be permanently deleted.'
                        : 'ยืนยันการลบบัญชี พี่ไพรซ์ ใช่หรือไม่? บัญชีและสื่อทั้งหมดที่คุณอัปโหลดไว้จะถูกลบถาวรและไม่สามารถกู้คืนได้'}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => setConfirmDeleteAccount(false)}
                      className="px-4 py-1.5 rounded-full border border-[#E6E3EF] dark:border-[#322C4A] bg-white dark:bg-[#15131E] text-[#22212A] dark:text-[#F4F3F8] font-semibold cursor-pointer"
                    >
                      {isEn ? 'Cancel' : 'ยกเลิก'}
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void handleDeleteAccount()}
                      className="px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                    >
                      {isLoading ? '...' : isEn ? 'Confirm Delete Account' : 'ยืนยันลบบัญชีถาวร'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: My Shared Gallery Media */}
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'My Shared Media' : 'สื่อที่ฉันแบ่งปันในคลัง'}
                </h2>
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                  {isEn
                    ? 'Inspect or remove photos and videos you uploaded.'
                    : 'ตรวจสอบ เปิดดู หรือจัดการลบสื่อที่คุณอัปโหลดไว้ได้จากที่นี่'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#EFEAFF] dark:bg-[#251D40] border border-[#DFD6FF]/85 dark:border-[#392E63]">
                  {(
                    [
                      { id: 'all', label: isEn ? 'All' : 'ทั้งหมด', count: myPosts.length },
                      { id: 'image', label: 'Image', count: imagePostsCount },
                      { id: 'video', label: 'Video', count: videoPostsCount },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPostFilter(tab.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        postFilter === tab.id
                          ? 'bg-[#6D4AFF]/90 text-white'
                          : 'text-[#4930A8]/80 dark:text-[#D5C9FF]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF]'
                      }`}
                    >
                      {tab.label} <span className="tabular-nums opacity-80">({tab.count})</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={postsLoading}
                  onClick={() => void loadMyPosts()}
                  aria-label={isEn ? 'Refresh list' : 'รีเฟรชรายการ'}
                  className="w-9 h-9 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${postsLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300 font-medium">
                {errorMsg}
              </p>
            )}

            {postsLoading && myPosts.length === 0 ? (
              <div className="py-16 flex items-center justify-center text-xs text-[#777584] dark:text-[#A19DB2] gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#6D4AFF]" />
                <span>{isEn ? 'Loading your posts...' : 'กำลังโหลดรายการสื่อของคุณ...'}</span>
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D6D1E6] dark:border-[#2E2942] bg-[#FAF9FC] dark:bg-[#110F18] p-10 text-center space-y-3">
                <ImageIcon className="w-8 h-8 mx-auto text-[#6D4AFF]" />
                <p className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'No media shared yet' : 'ยังไม่มีสื่อที่คุณแบ่งปันในหมวดนี้'}
                </p>
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                  {isEn
                    ? 'Share a memorable DICE photo or video moment with the community.'
                    : 'ร่วมแบ่งปันรูปภาพหรือวิดีโอความทรงจำของ DICE เข้าสู่คลังสื่อได้เลย'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/gallery/upload')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] text-white text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Upload Image / Video' : 'อัปโหลดรูปภาพ / วิดีโอ'}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {visiblePosts.map((post) => {
                  const assets = resolveGalleryMediaAssets(post);
                  const kind = assets[0]?.mediaKind ?? resolveGalleryMediaKind(post);
                  const coverSrc = assets[0]?.url || post.image;
                  const confirming = confirmDeletePostId === post.id;
                  const isDeleting = deletingPostId === post.id;

                  return (
                    <div
                      key={post.id}
                      className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#110F18] overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[16/10] bg-[#161224] overflow-hidden">
                        {coverSrc && (
                          <SmartMedia
                            src={coverSrc}
                            alt={post.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-semibold">
                            {kind === 'video' ? (
                              <Film className="w-3 h-3 text-sky-300" />
                            ) : (
                              <ImageIcon className="w-3 h-3 text-amber-300" />
                            )}
                            <span>{kind === 'video' ? 'Video' : 'Image'}</span>
                          </span>
                          {assets.length > 1 && (
                            <span className="px-2 py-0.5 rounded-md bg-[#6D4AFF]/90 text-white text-[10px] font-bold tabular-nums">
                              {assets.length} {isEn ? 'items' : 'รายการ'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#777584] dark:text-[#A19DB2]">
                            <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                              {post.relatedArtist}
                            </span>
                            <span className="tabular-nums">{post.date}</span>
                          </div>
                          <h3 className="font-bold text-sm text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                            {post.title}
                          </h3>
                          {post.tags && post.tags.length > 0 && (
                            <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
                              {post.tags.slice(0, 3).join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-[#E6E3EF] dark:border-[#242034] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onNavigate('/gallery', post.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                          >
                            <span>{isEn ? 'View in Gallery' : 'ดูในคลังสื่อ'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>

                          {confirming ? (
                            <div className="flex items-center gap-1.5">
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
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(post.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{isEn ? 'Delete' : 'ลบโพสต์'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
