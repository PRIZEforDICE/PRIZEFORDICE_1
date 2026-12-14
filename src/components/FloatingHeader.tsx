import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  Compass,
  Dices,
  Disc3,
  Globe,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Moon,
  Newspaper,
  Puzzle,
  Search,
  Settings,
  Sparkles,
  Sun,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { LANGUAGE_OPTIONS, useLanguage } from '../context/LanguageContext';
import { useMemberAuth } from '../context/MemberAuthContext';
import {
  MegaMenuColumn,
  MegaMenuSpotlight,
  NavMenuItem,
  NewsItem,
  NotificationCenterConfig,
  ScheduleEvent,
  SystemNoticeItem,
  TodayUpdateItem,
} from '../types/cms';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';
import { buildNotificationFeed } from '../utils/notifications';
import { prefetchGalaxyMessages } from '../services/galaxyApi';
import { PWAInstallButton } from './PWAInstallControls';
import { useBodyScrollLock } from './ModalPortal';
import { PrizeVerifiedBadge } from './PrizeVerifiedBadge';
import { SmartMedia } from './SmartMedia';

function MinimalUserIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M5.2 19.8a6.8 6.8 0 0 1 13.6 0" />
    </svg>
  );
}

interface FloatingHeaderProps {
  currentPath: string;
  websiteLogo: string;
  menuItems: NavMenuItem[];
  megaColumns: MegaMenuColumn[];
  spotlights: MegaMenuSpotlight[];
  todayUpdates?: TodayUpdateItem[];
  news?: NewsItem[];
  schedules?: ScheduleEvent[];
  systemNotices?: SystemNoticeItem[];
  notificationConfig?: NotificationCenterConfig;
  isDark: boolean;
  themeLockedDark?: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigatePage: (href: string, targetId?: string) => void;
}

const READ_NOTIF_STORAGE_KEY = 'pfd_read_notifications_v1';

function readStoredNotifIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(READ_NOTIF_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStoredNotifIds(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(READ_NOTIF_STORAGE_KEY, JSON.stringify(ids.slice(-80)));
  } catch {
    // Ignore storage quota errors
  }
}

function prefetchRouteChunk(href: string) {
  const pathOnly = (href || '').split('?')[0].replace(/\/+$/, '') || '/';
  if (pathOnly === '/gallery' || pathOnly === '/dice/gallery') {
    void import('./GallerySection');
  } else if (pathOnly === '/schedule') {
    void import('./ScheduleSection');
  } else if (pathOnly === '/news') {
    void import('./NewsSection');
  } else if (pathOnly === '/works' || pathOnly.startsWith('/works/')) {
    void import('./WorksSection');
  } else if (pathOnly === '/dice' || pathOnly.startsWith('/dice/') || pathOnly === '/information') {
    void import('./DicePages');
  } else if (pathOnly === '/prize-guide') {
    void import('./PrizeGuidePage');
  } else if (pathOnly === '/fanbase' || pathOnly === '/fanbases') {
    void import('./FanbasePage');
  } else if (pathOnly === '/little-galaxy' || pathOnly === '/memory-chain') {
    void import('./galaxy/LittleGalaxyPage');
    void prefetchGalaxyMessages(150);
  } else if (pathOnly === '/extension') {
    void import('./extensions/ExtensionHubPage');
  } else if (
    pathOnly === '/extension/fansub' ||
    pathOnly.startsWith('/extension/fansub/') ||
    pathOnly === '/fansub' ||
    pathOnly.startsWith('/fansub/')
  ) {
    void import('./fansub/FansubPage');
  } else if (pathOnly === '/search') {
    void import('./SearchPage');
  } else if (pathOnly === '/status') {
    void import('./SystemStatusPage');
  }
}

export function FloatingHeader({
  currentPath,
  websiteLogo,
  menuItems,
  megaColumns,
  spotlights,
  todayUpdates = [],
  news = [],
  schedules = [],
  systemNotices = [],
  notificationConfig,
  isDark,
  themeLockedDark = false,
  onToggleTheme,
  onOpenSearch,
  onNavigatePage,
}: FloatingHeaderProps) {
  const { lang, setLang, isEn } = useLanguage();
  const { memberUser, signOut } = useMemberAuth();
  const { adminUser } = useAdminAuth();
  const [isMegaOpen, setIsMegaOpen] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobileLangOpen, setIsMobileLangOpen] = useState(false);
  const [openMobileCategory, setOpenMobileCategory] = useState<string | null>(null);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => readStoredNotifIds());
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerWrapperRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const notifications = useMemo(
    () =>
      buildNotificationFeed({
        config: notificationConfig,
        todayUpdates,
        schedules,
        news,
        systemNotices,
        isEn,
      }),
    [notificationConfig, todayUpdates, news, schedules, systemNotices, isEn]
  );

  const isNotifBellEnabled = notificationConfig?.enabled ?? true;
  const notifHeaderTitle = isEn
    ? notificationConfig?.headerTitleEn?.trim() || 'Updates & Reminders'
    : notificationConfig?.headerTitle?.trim() || 'แจ้งเตือนและอัปเดตล่าสุด';

  const readSet = useMemo(() => new Set(readNotifIds), [readNotifIds]);
  const unreadCount = useMemo(
    () => notifications.filter((item) => !readSet.has(item.id)).length,
    [notifications, readSet]
  );

  const markNotifRead = (id: string) => {
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      writeStoredNotifIds(next);
      return next;
    });
  };

  const markAllNotifsRead = () => {
    const allIds = Array.from(new Set([...readNotifIds, ...notifications.map((n) => n.id)]));
    setReadNotifIds(allIds);
    writeStoredNotifIds(allIds);
  };

  useBodyScrollLock(isMobileOpen || (isNotifOpen && isCompactViewport));

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsCompactViewport(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (!isMobileOpen) {
      setIsMobileLangOpen(false);
    }
  }, [isMobileOpen]);

  useEffect(() => {
    setIsMegaOpen(false);
    setIsMobileOpen(false);
    setIsLangMenuOpen(false);
    setIsNotifOpen(false);
    setIsProfileMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const scrolled = window.scrollY > 16;
        setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: PointerEvent) => {
      if (
        headerWrapperRef.current &&
        !headerWrapperRef.current.contains(event.target as Node)
      ) {
        setIsMegaOpen(false);
        setIsLangMenuOpen(false);
        setIsNotifOpen(false);
        setIsProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMegaOpen(false);
        setIsMobileOpen(false);
        setIsLangMenuOpen(false);
        setIsNotifOpen(false);
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const openMegaMenu = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsMegaOpen(true);
  };

  const scheduleCloseMegaMenu = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsMegaOpen(false);
    }, 140);
  };

  const handleLinkClick = (href: string, targetId?: string) => {
    setIsMegaOpen(false);
    setIsMobileOpen(false);
    const trimmed = (href || '').trim();
    if (/^(javascript|data|vbscript):/i.test(trimmed)) {
      return;
    }
    if (/^https?:\/\//i.test(trimmed)) {
      const a = document.createElement('a');
      a.href = trimmed;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    const safeInternalHref = trimmed.startsWith('/') || trimmed.startsWith('#') ? trimmed : `/${trimmed}`;
    onNavigatePage(safeInternalHref, targetId);
  };

  return (
    <div
      ref={headerWrapperRef}
      className="fixed top-0 inset-x-0 z-40 px-2.5 sm:px-6 pt-[max(0.5rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pointer-events-none"
      onMouseLeave={scheduleCloseMegaMenu}
    >
      {/* Mobile Drawer / Notification Sheet Dimmed Backdrop */}
      <AnimatePresence>
        {(isMobileOpen || (isNotifOpen && isCompactViewport)) && (
          <motion.div
            key="header-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              setIsMobileOpen(false);
              setIsNotifOpen(false);
            }}
            aria-hidden="true"
            className={`fixed inset-0 z-40 bg-[#110F19]/50 backdrop-blur-xs pointer-events-auto ${
              isMobileOpen ? 'lg:hidden' : 'sm:hidden'
            }`}
          />
        )}
      </AnimatePresence>

      <div className="relative z-50 max-w-7xl mx-auto pointer-events-auto">
        <header
          className={`relative flex items-center justify-between gap-1.5 sm:gap-4 h-[54px] sm:h-[66px] px-2.5 sm:px-5 rounded-2xl sm:rounded-3xl border transition-[background-color,border-color,box-shadow] duration-200 backdrop-blur-md ${
            isScrolled || isMegaOpen || isMobileOpen
              ? 'bg-white/92 dark:bg-[#15131E]/92 border-[#E2DCFF] dark:border-[#2F274B] shadow-[0_12px_34px_-12px_rgba(109,74,255,0.2)] dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]'
              : 'bg-white/80 dark:bg-[#15131E]/80 border-[#E6E3EF]/85 dark:border-[#282438]/85 shadow-[0_6px_22px_-8px_rgba(109,74,255,0.12)]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
          >
            <span className="block w-full h-[2.5px] bg-[linear-gradient(to_right,#6D4AFF,#D946EF,#0EA5E9,#F43F5E)]" />
          </div>
          {/* Zone 1: Responsive PRIZE FOR DICE | WEBSITE Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('/');
            }}
            aria-label={isEn ? 'PRIZE FOR DICE Home' : 'PRIZE FOR DICE หน้าแรก'}
            className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF] rounded-lg"
          >
            {websiteLogo.includes('PRIZEFORDICEBKnoBG') || websiteLogo.includes('PRIZEFORDICEWTnoBG') ? (
              <div className="relative h-6 sm:h-7 lg:h-8 w-[60px] sm:w-[72px] lg:w-[80px] overflow-hidden flex items-center justify-center">
                <img
                  src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png', 480)}
                  alt="PRIZE FOR DICE"
                  decoding="async"
                  fetchPriority="high"
                  className="block dark:hidden w-[78px] sm:w-[94px] lg:w-[104px] aspect-square max-w-none object-contain"
                />
                <img
                  src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEFORDICEWTnoBG_29681887.png', 480)}
                  alt="PRIZE FOR DICE"
                  decoding="async"
                  fetchPriority="high"
                  className="hidden dark:block w-[78px] sm:w-[94px] lg:w-[104px] aspect-square max-w-none object-contain"
                />
              </div>
            ) : (
              <img
                src={resolveOptimizedImageUrl(websiteLogo, 480)}
                alt="PRIZE FOR DICE"
                decoding="async"
                fetchPriority="high"
                className="h-6 sm:h-7 lg:h-8 w-auto max-w-[100px] sm:max-w-[116px] object-contain dark:invert"
              />
            )}
          </a>

          {/* Zone 2: Primary Navigation + Mega Menu Trigger ONLY on All Pages */}
          <nav
            aria-label={isEn ? 'Main navigation' : 'เมนูหลัก'}
            className="hidden lg:flex items-center justify-center gap-0.5 xl:gap-1.5 text-[12.5px] xl:text-sm font-medium text-[#777584] dark:text-[#A19DB2] min-w-0"
          >
            {menuItems.map((item) => {
              const isExternal = item.href.startsWith('http');
              const isActive =
                !isExternal &&
                (item.href === '/'
                  ? currentPath === '/'
                  : currentPath === item.href || currentPath.startsWith(`${item.href}/`));
              return (
                <a
                  key={item.id}
                  href={item.href}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noreferrer' : undefined}
                  onMouseEnter={() => {
                    setIsMegaOpen(false);
                    if (!isExternal) prefetchRouteChunk(item.href);
                  }}
                  onFocus={() => {
                    if (!isExternal) prefetchRouteChunk(item.href);
                  }}
                  onClick={(e) => {
                    if (!isExternal) {
                      e.preventDefault();
                      handleLinkClick(item.href);
                    }
                  }}
                  className={`relative inline-flex items-center justify-center h-9 px-1.5 xl:px-2.5 rounded-lg leading-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none ${
                    isActive
                      ? 'text-[#6D4AFF] dark:text-[#B9A7FF] font-semibold'
                      : 'hover:text-[#22212A] dark:hover:text-[#F4F3F8] hover:bg-[#F7F7FA]/70 dark:hover:bg-[#221B3A]/60'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="pfd-active-nav"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-x-1.5 xl:inset-x-2 bottom-0.5 h-[2px] rounded-full bg-[#6D4AFF]"
                    />
                  )}
                </a>
              );
            })}
            <button
              type="button"
              onMouseEnter={openMegaMenu}
              onClick={() => setIsMegaOpen((prev) => !prev)}
              aria-expanded={isMegaOpen}
              className="relative inline-flex items-center justify-center gap-1 h-9 px-1.5 xl:px-2.5 rounded-lg leading-none text-[#4930A8] dark:text-[#B9A7FF] hover:text-[#6D4AFF] hover:bg-[#F7F7FA]/70 dark:hover:bg-[#221B3A]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isEn ? 'All Pages' : 'เมนูทั้งหมด'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMegaOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </nav>

          {/* Zone 3: Globe-only Language Switcher + Search-icon to /search + Always-open Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsMobileOpen(false);
                  setIsNotifOpen(false);
                  setIsProfileMenuOpen(false);
                  setIsLangMenuOpen((prev) => !prev);
                }}
                aria-expanded={isLangMenuOpen}
                aria-label={isEn ? `Change language (${lang.toUpperCase()})` : `เปลี่ยนภาษา (${lang.toUpperCase()})`}
                title={isEn ? 'Switch language' : 'สลับภาษาเว็บไซต์'}
                className={`flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border transition-colors cursor-pointer shrink-0 ${
                  isLangMenuOpen
                    ? 'border-[#6D4AFF] bg-[#6D4AFF] text-white shadow-xs'
                    : 'border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] dark:hover:bg-[#372B63] text-[#4930A8] dark:text-[#EFEAFF]'
                }`}
              >
                <Globe className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
              </button>

              <AnimatePresence>
                {isLangMenuOpen && (
                  <motion.div
                    key="header-lang-menu"
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-full mt-2 w-52 max-h-80 overflow-y-auto rounded-2xl bg-white/92 dark:bg-[#191529]/95 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#322B4A] shadow-2xl p-1.5 z-50"
                  >
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8E89A3] dark:text-[#8E88A8]">
                      {isEn ? 'Language' : 'เลือกภาษา'}
                    </p>
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setLang(opt.code);
                          setIsLangMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors mt-0.5 first:mt-0 ${
                          lang === opt.code
                            ? 'bg-[#6D4AFF]/88 text-white'
                            : 'text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/70 dark:hover:bg-[#2A214B]/70'
                        }`}
                      >
                        <span className="truncate">
                          {opt.nativeLabel} ({opt.shortLabel})
                        </span>
                        {lang === opt.code && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsMobileOpen(false);
                setIsLangMenuOpen(false);
                setIsNotifOpen(false);
                setIsProfileMenuOpen(false);
                onOpenSearch();
              }}
              aria-label={isEn ? 'Search' : 'ค้นหา'}
              title={isEn ? 'Search' : 'ค้นหา'}
              className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] dark:hover:bg-[#372B63] text-[#4930A8] dark:text-[#EFEAFF] transition-colors shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            </button>

            {/* Notification Bell Trigger */}
            {isNotifBellEnabled && (
              <div className="relative flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileOpen(false);
                    setIsLangMenuOpen(false);
                    setIsProfileMenuOpen(false);
                    setIsNotifOpen((prev) => !prev);
                  }}
                  aria-expanded={isNotifOpen}
                  aria-label={
                    isEn
                      ? `Notifications (${unreadCount} unread)`
                      : `การแจ้งเตือน (${unreadCount} รายการใหม่)`
                  }
                  title={notifHeaderTitle}
                  className={`relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border transition-colors shrink-0 cursor-pointer ${
                    isNotifOpen
                      ? 'border-[#6D4AFF] bg-[#6D4AFF] text-white shadow-xs'
                      : 'border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] dark:hover:bg-[#372B63] text-[#4930A8] dark:text-[#EFEAFF]'
                  }`}
                >
                  <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                  {unreadCount > 0 && (
                    <span
                      className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold inline-flex items-center justify-center tabular-nums border ${
                        isNotifOpen
                          ? 'bg-white text-[#6D4AFF] border-[#6D4AFF]'
                          : 'bg-[#6D4AFF] text-white border-white dark:border-[#15131E]'
                      }`}
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              </div>
            )}

            {/* Far-Right Corner: Profile Icon + Dropdown Menu (Sign In / Theme / Help when signed out) */}
            <div className="relative flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsMobileOpen(false);
                  setIsLangMenuOpen(false);
                  setIsNotifOpen(false);
                  setIsProfileMenuOpen((prev) => !prev);
                }}
                aria-expanded={isProfileMenuOpen}
                aria-label={
                  memberUser
                    ? isEn
                      ? `PRIZE account ${memberUser.displayName}`
                      : `บัญชี พี่ไพรซ์ ${memberUser.displayName}`
                    : isEn
                      ? 'Account, Theme & Help menu'
                      : 'เมนูบัญชี ธีม และช่วยเหลือ'
                }
                title={
                  memberUser
                    ? memberUser.displayName
                    : isEn
                      ? 'Menu: Sign In · Theme · Help'
                      : 'เข้าสู่ระบบ · ธีม · ช่วยเหลือ'
                }
                className={`relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full border transition-colors shrink-0 cursor-pointer overflow-hidden p-0 ${
                  isProfileMenuOpen
                    ? 'border-[#6D4AFF] bg-[#6D4AFF] text-white shadow-xs'
                    : 'border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] dark:hover:bg-[#372B63] text-[#4930A8] dark:text-[#EFEAFF]'
                }`}
              >
                {memberUser?.avatarUrl ? (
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
                    className="block w-full h-full object-cover"
                  />
                ) : (
                  <MinimalUserIcon className="w-4 h-4 sm:w-[19px] sm:h-[19px]" />
                )}
              </button>

              <AnimatePresence>
                {isProfileMenuOpen && (
                  <motion.div
                    key="header-profile-menu"
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-full mt-2 w-60 rounded-3xl bg-white/92 dark:bg-[#191529]/95 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#322B4A] shadow-2xl p-2 z-50 space-y-1"
                  >
                    {memberUser ? (
                      <>
                        <div className="px-3 py-2 border-b border-[#EFEBF7] dark:border-[#282438] mb-1">
                          <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-1 min-w-0">
                            <span className="truncate">{memberUser.displayName}</span>
                            <PrizeVerifiedBadge size="xs" />
                          </p>
                          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate mt-0.5">
                            {memberUser.email}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            handleLinkClick('/dashboard');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] transition-colors cursor-pointer"
                        >
                          <LayoutDashboard className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                          <span>{isEn ? 'My Dashboard' : 'แดชบอร์ดของฉัน'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            handleLinkClick('/gallery/upload');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] transition-colors cursor-pointer"
                        >
                          <Upload className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                          <span>{isEn ? 'Share Media' : 'แบ่งปันรูป / วิดีโอ'}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          try {
                            window.sessionStorage.setItem('pfd_login_return', currentPath || '/');
                          } catch {
                            // Ignore storage errors
                          }
                          handleLinkClick('/login');
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-xs font-semibold bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white shadow-xs transition-colors cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
                      </button>
                    )}

                    {/* Theme Toggle Item inside Profile Dropdown */}
                    <button
                      type="button"
                      disabled={themeLockedDark}
                      onClick={() => {
                        if (!themeLockedDark) onToggleTheme();
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors ${
                        themeLockedDark
                          ? 'text-[#A19DB2] opacity-85 cursor-not-allowed'
                          : 'text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] cursor-pointer'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {isDark || themeLockedDark ? (
                          <Moon className="w-4 h-4 text-[#B9A7FF]" />
                        ) : (
                          <Sun className="w-4 h-4 text-amber-500" />
                        )}
                        <span>{isEn ? 'Theme' : 'ธีม'}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] text-[10px] font-bold text-[#4930A8] dark:text-[#D5C9FF]">
                        {themeLockedDark
                          ? isEn
                            ? 'Dark Only'
                            : 'ธีมมืดเท่านั้น'
                          : isDark
                            ? isEn
                              ? 'Dark'
                              : 'มืด'
                            : isEn
                              ? 'Light'
                              : 'สว่าง'}
                      </span>
                    </button>

                    {/* A Little Galaxy for DICE Quick Link inside Profile Dropdown */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        handleLinkClick('/little-galaxy');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] transition-colors cursor-pointer"
                    >
                      <Dices className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                      <span>Little Galaxy</span>
                    </button>

                    {/* Contact Page Link inside Profile Dropdown */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        handleLinkClick('/contact');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] transition-colors cursor-pointer"
                    >
                      <Mail className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                      <span>{isEn ? 'Contact' : 'ติดต่อ'}</span>
                    </button>

                    {/* Help Page Link inside Profile Dropdown */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        handleLinkClick('/help');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] transition-colors cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                      <span>{isEn ? 'Help' : 'ช่วยเหลือ'}</span>
                    </button>

                    <PWAInstallButton
                      variant="dropdown-item"
                      onAfterClick={() => setIsProfileMenuOpen(false)}
                    />

                    {memberUser && (
                      <>
                        <div className="my-1 border-t border-[#EFEBF7] dark:border-[#282438]" />
                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            void signOut();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/35 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{isEn ? 'Sign Out' : 'ออกจากระบบ'}</span>
                        </button>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsLangMenuOpen(false);
                setIsNotifOpen(false);
                setIsProfileMenuOpen(false);
                setIsMobileOpen((prev) => !prev);
              }}
              aria-label={
                isEn
                  ? isMobileOpen
                    ? 'Close menu'
                    : 'Open menu'
                  : isMobileOpen
                    ? 'ปิดเมนู'
                    : 'เปิดเมนู'
              }
              aria-expanded={isMobileOpen}
              className={`lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors cursor-pointer ${
                isMobileOpen
                  ? 'border-[#6D4AFF] bg-[#6D4AFF] text-white shadow-xs'
                  : 'border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 bg-[#EFEAFF] dark:bg-[#2A214B] text-[#4930A8] dark:text-[#EFEAFF]'
              }`}
            >
              {isMobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Responsive Notification Panel (Mobile Bottom Sheet / Desktop Right Popover — Solid Opaque Surface) */}
        <AnimatePresence>
          {isNotifBellEnabled && isNotifOpen && (
            <motion.div
              key="header-notif-panel"
              role="dialog"
              aria-modal={isCompactViewport}
              aria-label={notifHeaderTitle}
              initial={isCompactViewport ? { opacity: 0, y: 24 } : { opacity: 0, y: 6, scale: 0.97 }}
              animate={isCompactViewport ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, scale: 1 }}
              exit={isCompactViewport ? { opacity: 0, y: 20 } : { opacity: 0, y: 4, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:absolute sm:right-0 sm:top-full sm:mt-2.5 w-full sm:w-[396px] max-h-[82dvh] sm:max-h-[480px] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#171424] border-t sm:border border-[#DFD8F5] dark:border-[#322B4A] shadow-[0_-12px_40px_-8px_rgba(17,15,25,0.22)] sm:shadow-[0_22px_50px_-14px_rgba(24,18,52,0.25)] overflow-hidden z-50 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0"
            >
              {/* Mobile Grab Handle */}
              <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
                <span className="w-10 h-1 rounded-full bg-[#DDD7F0] dark:bg-[#3A3256]" />
              </div>

              {/* Panel Header */}
              <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-[#EFEBF7] dark:border-[#282438] flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-[#171424]">
                <div className="min-w-0">
                  <p className="text-sm sm:text-[13px] font-bold text-[#22212A] dark:text-[#F4F3F8] truncate">
                    {notifHeaderTitle}
                  </p>
                  <p className="text-xs sm:text-[11px] text-[#777584] dark:text-[#A19DB2] mt-0.5">
                    {unreadCount > 0
                      ? isEn
                        ? `${unreadCount} unread updates`
                        : `${unreadCount} รายการที่ยังไม่ได้อ่าน`
                      : isEn
                        ? 'You are all caught up'
                        : 'อ่านครบทุกรายการแล้ว'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {adminUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsNotifOpen(false);
                        handleLinkClick('/admin?section=notifications');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[40px] sm:min-h-[32px] rounded-xl border border-[#DFD8F5] dark:border-[#3A315A] bg-[#FAF8FF] dark:bg-[#221C3A] text-xs sm:text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
                    </button>
                  )}

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotifsRead}
                      className="inline-flex items-center gap-1 px-3 min-h-[40px] sm:min-h-[32px] rounded-xl bg-[#EFEAFF] dark:bg-[#2A214B] text-xs sm:text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E2D8FF] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Mark all' : 'อ่านทั้งหมด'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsNotifOpen(false)}
                    aria-label={isEn ? 'Close notifications' : 'ปิดหน้าต่างแจ้งเตือน'}
                    className="sm:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-1 rounded-xl text-[#6B6680] dark:text-[#A8A2BF] hover:bg-[#F4F1FF] dark:hover:bg-[#251E3F] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Feed */}
              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#F0ECF8] dark:divide-[#272238] bg-white dark:bg-[#171424]">
                {notifications.length === 0 ? (
                  <div className="py-12 px-5 text-center text-sm sm:text-xs text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'No new updates right now.' : 'ยังไม่มีรายการอัปเดตใหม่ในขณะนี้'}
                  </div>
                ) : (
                  notifications.map((item) => {
                    const isUnread = !readSet.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          markNotifRead(item.id);
                          setIsNotifOpen(false);
                          handleLinkClick(item.href, item.targetId);
                        }}
                        className={`w-full min-h-[60px] px-4 sm:px-5 py-3.5 sm:py-3 text-left flex items-start justify-between gap-3 transition-colors cursor-pointer active:bg-[#EAE3FF] dark:active:bg-[#2C2350] ${
                          isUnread
                            ? 'bg-[#F7F4FF] dark:bg-[#211B38] hover:bg-[#EFEAFF] dark:hover:bg-[#282144]'
                            : 'bg-white dark:bg-[#171424] hover:bg-[#FAF9FD] dark:hover:bg-[#1D192B]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-[11px] leading-snug">
                            <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                              {item.badge}
                            </span>
                            {item.meta && (
                              <>
                                <span aria-hidden="true" className="text-[#B8B2CC] dark:text-[#5B5475]">
                                  ·
                                </span>
                                <span className="text-[#7B768F] dark:text-[#A59FB9] tabular-nums">
                                  {item.meta}
                                </span>
                              </>
                            )}
                            {item.isPinned && (
                              <>
                                <span aria-hidden="true" className="text-[#B8B2CC] dark:text-[#5B5475]">
                                  ·
                                </span>
                                <span className="font-semibold text-amber-600 dark:text-amber-400">
                                  {isEn ? 'Pinned' : 'ปักหมุด'}
                                </span>
                              </>
                            )}
                          </div>
                          <p
                            className={`text-[13.5px] sm:text-xs leading-snug line-clamp-2 ${
                              isUnread
                                ? 'font-semibold text-[#22212A] dark:text-[#F4F3F8]'
                                : 'font-medium text-[#4A4659] dark:text-[#CFCBE0]'
                            }`}
                          >
                            {item.title}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1 shrink-0">
                          {isUnread && (
                            <span
                              aria-label={isEn ? 'Unread' : 'ยังไม่ได้อ่าน'}
                              className="w-2 h-2 rounded-full bg-[#6D4AFF] shrink-0"
                            />
                          )}
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#9B95B0] dark:text-[#746D8F] shrink-0" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Desktop Mega Menu Panel — Calm, minimal flat typography */}
        <AnimatePresence>
          {isMegaOpen && (
            <motion.div
              key="header-mega-menu"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={openMegaMenu}
              className="hidden lg:block mt-2.5 rounded-2xl bg-white/98 dark:bg-[#15131E]/98 border border-[#E6E3EF] dark:border-[#282438] shadow-[0_22px_48px_-16px_rgba(34,33,42,0.12)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)] px-8 py-7"
            >
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-9 flex flex-col justify-between pr-6 border-r border-[#EFEBF7] dark:border-[#242034]">
                  <div className="grid grid-cols-5 gap-4">
                    {megaColumns.map((col, colIdx) => (
                      <motion.div
                        key={col.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16, delay: colIdx * 0.02 }}
                        className="space-y-2.5 min-w-0"
                      >
                        <div className="pb-1.5 border-b border-[#F2EFF9] dark:border-[#221E33]">
                          <p className="text-[10px] uppercase tracking-[0.12em] text-[#8E89A3] dark:text-[#8E88A8] font-semibold truncate">
                            {col.englishHeading}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleLinkClick(col.href)}
                            className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:text-[#6D4AFF] dark:hover:text-[#B9A7FF] mt-0.5 cursor-pointer text-left transition-colors truncate block w-full"
                          >
                            {col.heading}
                          </button>
                        </div>

                        <div className="space-y-0.5">
                          {col.links
                            .filter((l) => l.isVisible)
                            .map((link) => {
                              const isExternal = link.href.startsWith('http');
                              return isExternal ? (
                                <a
                                  key={link.id}
                                  href={link.href}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => setIsMegaOpen(false)}
                                  className="group w-full text-left px-2 py-1.5 -mx-2 rounded-lg text-[12.5px] font-medium text-[#545066] dark:text-[#C5C0D8] hover:text-[#6D4AFF] dark:hover:text-[#D5C9FF] hover:bg-[#F6F4FC] dark:hover:bg-[#1E1933] transition-colors flex items-center justify-between gap-1 cursor-pointer min-w-0"
                                >
                                  <span className="truncate">{link.label}</span>
                                  <ArrowUpRight className="w-3 h-3 text-[#6D4AFF] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                </a>
                              ) : (
                                <button
                                  key={link.id}
                                  type="button"
                                  onClick={() => handleLinkClick(link.href)}
                                  className="group w-full text-left px-2 py-1.5 -mx-2 rounded-lg text-[12.5px] font-medium text-[#545066] dark:text-[#C5C0D8] hover:text-[#6D4AFF] dark:hover:text-[#D5C9FF] hover:bg-[#F6F4FC] dark:hover:bg-[#1E1933] transition-colors flex items-center justify-between gap-1 cursor-pointer min-w-0"
                                >
                                  <span className="truncate">{link.label}</span>
                                  <ArrowUpRight className="w-3 h-3 text-[#6D4AFF] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                </button>
                              );
                            })}
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Clean Info & Support Utility Bar (Separated from main content columns) */}
                  <div className="pt-4 mt-5 border-t border-[#F2EFF9] dark:border-[#221E33] flex items-center justify-between gap-4">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8E89A3] dark:text-[#8E88A8]">
                      {isEn ? 'Info & Support' : 'ข้อมูลเว็บไซต์และช่วยเหลือ'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLinkClick('/about')}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#545066] dark:text-[#C5C0D8] hover:text-[#6D4AFF] dark:hover:text-[#D5C9FF] hover:bg-[#F6F4FC] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        {isEn ? 'About Website' : 'เกี่ยวกับเว็บ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLinkClick('/contact')}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#545066] dark:text-[#C5C0D8] hover:text-[#6D4AFF] dark:hover:text-[#D5C9FF] hover:bg-[#F6F4FC] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        {isEn ? 'Contact' : 'ติดต่อ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLinkClick('/help')}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#545066] dark:text-[#C5C0D8] hover:text-[#6D4AFF] dark:hover:text-[#D5C9FF] hover:bg-[#F6F4FC] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        {isEn ? 'Help' : 'ช่วยเหลือ'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Spotlight */}
                <div className="col-span-3 space-y-3">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[#F2EFF9] dark:border-[#221E33]">
                    <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                      {isEn ? 'Recommended for You' : 'แนะนำสำหรับคุณ'}
                    </span>
                    <span className="text-[11px] text-[#8E89A3] dark:text-[#8E88A8]">
                      DICE Highlights
                    </span>
                  </div>
                  <div className="space-y-2">
                    {spotlights.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleLinkClick(item.targetSection, item.targetId)}
                        className="w-full text-left group flex items-start gap-3 p-2 -mx-2 rounded-xl hover:bg-[#F6F4FC] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        <div className="w-15 h-11 rounded-lg overflow-hidden bg-[#F1ECFF] dark:bg-[#221B3A] shrink-0">
                          {item.thumbnail && (
                            <SmartMedia
                              src={item.thumbnail}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-[#777584] dark:text-[#A19DB2]">
                            <span className="text-[#6D4AFF] dark:text-[#B9A7FF] font-medium">
                              {item.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{item.date}</span>
                          </div>
                          <p className="text-xs font-medium text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] line-clamp-2 mt-0.5">
                            {item.title}
                          </p>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#777584] opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-1" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Menu Sheet — Clean 3-Zone Hierarchy (Quick Nav · Collapsible Categories · Settings) */}
        <AnimatePresence>
          {isMobileOpen && (
            <motion.div
              key="header-mobile-drawer"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden mt-2 rounded-3xl bg-white dark:bg-[#15131E] border border-[#E2DCFF] dark:border-[#2F274B] shadow-[0_24px_60px_-16px_rgba(17,15,25,0.38)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain p-4 space-y-5"
            >
              {/* Section 1: Main Quick Navigation (2-col clean icon cards with active highlight) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
                    {isEn ? 'Main Menu' : 'เมนูหลัก'}
                  </p>
                  <span className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Tap to go' : 'เลือกหน้าที่ต้องการ'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {menuItems.map((item) => {
                    const isExternal = item.href.startsWith('http');
                    const isActive =
                      !isExternal &&
                      (item.href === '/'
                        ? currentPath === '/'
                        : currentPath === item.href || currentPath.startsWith(`${item.href}/`));

                    const getNavIcon = () => {
                      if (item.href === '/') return <Home className="w-4 h-4 shrink-0" />;
                      if (item.href === '/news') return <Newspaper className="w-4 h-4 shrink-0" />;
                      if (item.href === '/schedule') return <Calendar className="w-4 h-4 shrink-0" />;
                      if (item.href === '/prize-guide') return <BookOpen className="w-4 h-4 shrink-0" />;
                      if (item.href.startsWith('/works')) return <Disc3 className="w-4 h-4 shrink-0" />;
                      if (item.href.startsWith('/dice')) return <Sparkles className="w-4 h-4 shrink-0" />;
                      if (item.href === '/extension') return <Puzzle className="w-4 h-4 shrink-0" />;
                      if (item.href === '/gallery') return <ImageIcon className="w-4 h-4 shrink-0" />;
                      if (item.href === '/little-galaxy') return <Dices className="w-4 h-4 shrink-0" />;
                      return <Compass className="w-4 h-4 shrink-0" />;
                    };

                    return (
                      <a
                        key={item.id}
                        href={item.href}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noopener noreferrer' : undefined}
                        onClick={(e) => {
                          if (!isExternal && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            handleLinkClick(item.href);
                          } else if (isExternal) {
                            setIsMobileOpen(false);
                          }
                        }}
                        className={`min-h-[46px] px-3 py-2 rounded-2xl border text-left text-xs font-semibold transition-colors flex items-center gap-2.5 min-w-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white shadow-[0_8px_20px_-8px_rgba(109,74,255,0.6)]'
                            : 'bg-[#F8F6FF] dark:bg-[#1C182B] border-[#EAE4FC] dark:border-[#2A2442] text-[#22212A] dark:text-[#F4F3F8] hover:border-[#6D4AFF]/50'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-xl inline-flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-white dark:bg-[#251F3A] text-[#6D4AFF] dark:text-[#B9A7FF]'
                          }`}
                        >
                          {getNavIcon()}
                        </span>
                        <span className="truncate flex-1">{item.label}</span>
                        {isExternal && <ArrowUpRight className="w-3.5 h-3.5 opacity-65 shrink-0" />}
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Organized Category Accordions (Prevents clutter from 20+ links at once) */}
              <div className="space-y-2">
                <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#777584] dark:text-[#A19DB2]">
                  {isEn ? 'All Categories' : 'หมวดหมู่ทั้งหมด'}
                </p>

                <div className="rounded-2xl border border-[#EAE4FC] dark:border-[#2A2442] bg-[#FAF9FD] dark:bg-[#191527] divide-y divide-[#EAE4FC] dark:divide-[#27223B] overflow-hidden">
                  {megaColumns.map((col) => {
                    const visibleLinks = col.links.filter((l) => l.isVisible);
                    if (visibleLinks.length === 0) return null;
                    const isExpanded = openMobileCategory === col.id;

                    const getCatIcon = () => {
                      if (col.href.startsWith('/dice')) return <Users className="w-4 h-4 text-[#6D4AFF] shrink-0" />;
                      if (col.href.startsWith('/works')) return <Disc3 className="w-4 h-4 text-[#6D4AFF] shrink-0" />;
                      if (col.href.startsWith('/extension')) return <Puzzle className="w-4 h-4 text-[#6D4AFF] shrink-0" />;
                      if (col.href.startsWith('/little-galaxy')) return <Dices className="w-4 h-4 text-[#6D4AFF] shrink-0" />;
                      return <Compass className="w-4 h-4 text-[#6D4AFF] shrink-0" />;
                    };

                    return (
                      <div key={col.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMobileCategory((prev) => (prev === col.id ? null : col.id))
                          }
                          aria-expanded={isExpanded}
                          className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3EFFF]/65 dark:hover:bg-[#221C38]/65 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-xl bg-white dark:bg-[#231D38] border border-[#EAE4FC] dark:border-[#322B4E] inline-flex items-center justify-center shrink-0">
                              {getCatIcon()}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] truncate">
                                {col.heading}
                              </p>
                              <p className="text-[10px] text-[#777584] dark:text-[#A19DB2] truncate">
                                {col.englishHeading} · {visibleLinks.length}{' '}
                                {isEn ? 'pages' : 'หน้า'}
                              </p>
                            </div>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-[#777584] dark:text-[#A19DB2] transition-transform duration-200 shrink-0 ${
                              isExpanded ? 'rotate-180 text-[#6D4AFF]' : ''
                            }`}
                          />
                        </button>

                        {isExpanded && (
                          <div className="px-3 pb-3 pt-1 bg-white/75 dark:bg-[#14111F]/70 grid grid-cols-2 gap-1.5">
                            {visibleLinks.map((link) => {
                              const isExternal = link.href.startsWith('http');
                              const isLinkActive =
                                !isExternal &&
                                (link.href === '/'
                                  ? currentPath === '/'
                                  : currentPath === link.href || currentPath.startsWith(`${link.href}/`));
                              return (
                                <a
                                  key={link.id}
                                  href={link.href}
                                  target={isExternal ? '_blank' : undefined}
                                  rel={isExternal ? 'noopener noreferrer' : undefined}
                                  onClick={(e) => {
                                    if (!isExternal && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                                      e.preventDefault();
                                      handleLinkClick(link.href);
                                    } else if (isExternal) {
                                      setIsMobileOpen(false);
                                    }
                                  }}
                                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-left flex items-center justify-between gap-1.5 min-w-0 transition-colors cursor-pointer ${
                                    isLinkActive
                                      ? 'bg-[#EFEAFF] dark:bg-[#271F47] text-[#4930A8] dark:text-[#D5C9FF] font-semibold'
                                      : 'bg-[#F8F6FC] dark:bg-[#1D192B] text-[#22212A] dark:text-[#E8E5F5] hover:text-[#6D4AFF]'
                                  }`}
                                >
                                  <span className="truncate">{link.label}</span>
                                  {isExternal && (
                                    <ArrowUpRight className="w-3.5 h-3.5 opacity-65 shrink-0" />
                                  )}
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Info & Support Accordion */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMobileCategory((prev) =>
                          prev === 'info-support' ? null : 'info-support'
                        )
                      }
                      aria-expanded={openMobileCategory === 'info-support'}
                      className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3EFFF]/65 dark:hover:bg-[#221C38]/65 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-white dark:bg-[#231D38] border border-[#EAE4FC] dark:border-[#322B4E] inline-flex items-center justify-center shrink-0">
                          <Info className="w-4 h-4 text-[#6D4AFF] shrink-0" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] truncate">
                            {isEn ? 'Info & Support' : 'ข้อมูลเว็บและช่วยเหลือ'}
                          </p>
                          <p className="text-[10px] text-[#777584] dark:text-[#A19DB2] truncate">
                            {isEn ? 'About · Contact · Help' : 'เกี่ยวกับเว็บ · ติดต่อ · คู่มือช่วยเหลือ'}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#777584] dark:text-[#A19DB2] transition-transform duration-200 shrink-0 ${
                          openMobileCategory === 'info-support' ? 'rotate-180 text-[#6D4AFF]' : ''
                        }`}
                      />
                    </button>

                    {openMobileCategory === 'info-support' && (
                      <div className="px-3 pb-3 pt-1 bg-white/75 dark:bg-[#14111F]/70 grid grid-cols-3 gap-1.5">
                        <a
                          href="/about"
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              handleLinkClick('/about');
                            }
                          }}
                          className="min-h-[40px] px-2 rounded-xl bg-[#F8F6FC] dark:bg-[#1D192B] text-xs font-medium text-[#22212A] dark:text-[#E8E5F5] hover:text-[#6D4AFF] flex items-center justify-center cursor-pointer truncate"
                        >
                          {isEn ? 'About' : 'เกี่ยวกับ'}
                        </a>
                        <a
                          href="/contact"
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              handleLinkClick('/contact');
                            }
                          }}
                          className="min-h-[40px] px-2 rounded-xl bg-[#F8F6FC] dark:bg-[#1D192B] text-xs font-medium text-[#22212A] dark:text-[#E8E5F5] hover:text-[#6D4AFF] flex items-center justify-center cursor-pointer truncate"
                        >
                          {isEn ? 'Contact' : 'ติดต่อ'}
                        </a>
                        <a
                          href="/help"
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              handleLinkClick('/help');
                            }
                          }}
                          className="min-h-[40px] px-2 rounded-xl bg-[#F8F6FC] dark:bg-[#1D192B] text-xs font-medium text-[#22212A] dark:text-[#E8E5F5] hover:text-[#6D4AFF] flex items-center justify-center cursor-pointer truncate"
                        >
                          {isEn ? 'Help' : 'ช่วยเหลือ'}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 3: Account & Preferences Card */}
              <div className="pt-3 border-t border-[#E6E3EF] dark:border-[#282438] space-y-2.5">
                {memberUser ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleLinkClick('/dashboard')}
                      className="min-h-[44px] px-3 rounded-2xl bg-[#EFEAFF] dark:bg-[#241C42] text-[#4930A8] dark:text-[#DFD5FF] border border-[#DFD6FF] dark:border-[#392E63] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4 shrink-0" />
                      <span className="truncate">{isEn ? 'Dashboard' : 'แดชบอร์ด'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLinkClick('/gallery/upload')}
                      className="min-h-[44px] px-3 rounded-2xl bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span className="truncate">{isEn ? 'Share Media' : 'แบ่งปันสื่อ'}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        window.sessionStorage.setItem('pfd_login_return', currentPath || '/');
                      } catch {
                        // Ignore storage errors
                      }
                      handleLinkClick('/login');
                    }}
                    className="w-full min-h-[44px] px-4 rounded-2xl bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs font-semibold flex items-center justify-between cursor-pointer shadow-xs"
                  >
                    <span className="inline-flex items-center gap-2">
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn
                          ? 'PRIZE Sign In / Sign Up'
                          : 'เข้าสู่ระบบ / สมัครสมาชิก พี่ไพรซ์'}
                      </span>
                    </span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" />
                  </button>
                )}

                <PWAInstallButton
                  variant="mobile-drawer"
                  onAfterClick={() => setIsMobileOpen(false)}
                />

                {/* Clean Theme + Language Row */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={themeLockedDark}
                    onClick={() => {
                      if (!themeLockedDark) onToggleTheme();
                    }}
                    className={`min-h-[42px] px-3 rounded-2xl bg-[#F8F6FC] dark:bg-[#1D192B] border border-[#E6E3EF] dark:border-[#2E2845] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] flex items-center justify-center gap-2 ${
                      themeLockedDark ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    {themeLockedDark ? (
                      <Moon className="w-4 h-4 text-[#B9A7FF] shrink-0" />
                    ) : isDark ? (
                      <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <Moon className="w-4 h-4 text-[#6D4AFF] shrink-0" />
                    )}
                    <span>
                      {themeLockedDark
                        ? isEn
                          ? 'Dark Only'
                          : 'ธีมมืดเท่านั้น'
                        : isDark
                          ? isEn
                            ? 'Light Mode'
                            : 'ธีมสว่าง'
                          : isEn
                            ? 'Dark Mode'
                            : 'ธีมมืด'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsMobileLangOpen((prev) => !prev)}
                    aria-expanded={isMobileLangOpen}
                    className={`min-h-[42px] px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      isMobileLangOpen
                        ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                        : 'bg-[#F8F6FC] dark:bg-[#1D192B] border-[#E6E3EF] dark:border-[#2E2845] text-[#22212A] dark:text-[#F4F3F8]'
                    }`}
                  >
                    <Globe className="w-4 h-4 shrink-0" />
                    <span>
                      {LANGUAGE_OPTIONS.find((opt) => opt.code === lang)?.nativeLabel ||
                        lang.toUpperCase()}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform shrink-0 ${
                        isMobileLangOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isMobileLangOpen && (
                  <div className="grid grid-cols-2 gap-1.5 p-2 rounded-2xl bg-[#F8F6FC] dark:bg-[#1B1729] border border-[#EAE4FC] dark:border-[#2A2442]">
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          setLang(opt.code);
                          setIsMobileLangOpen(false);
                        }}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                          lang === opt.code
                            ? 'bg-[#6D4AFF] text-white'
                            : 'bg-white dark:bg-[#231E36] text-[#22212A] dark:text-[#F4F3F8]'
                        }`}
                      >
                        <span className="truncate">{opt.nativeLabel}</span>
                        <span className="text-[10px] opacity-75">{opt.shortLabel}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
