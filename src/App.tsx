/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Dices } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import {
  Component,
  ComponentType,
  ErrorInfo,
  lazy,
  ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DiceBackgroundDecor } from './components/DiceBackgroundDecor';
import type { DiceSubPage } from './components/DicePages';
import { FloatingHeader } from './components/FloatingHeader';
import { HeroBanner } from './components/HeroBanner';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|chunkloaderror|outdated optimize dep/i.test(
    msg
  );
}

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (!isChunkLoadError(err) || attempt === 2) {
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
    if (typeof window !== 'undefined' && isChunkLoadError(lastError)) {
      try {
        const key = 'pfd_chunk_reload_once';
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Ignore sessionStorage errors
      }
    }
    throw lastError;
  });
}

const AdminMaintenancePreviewBar = lazyWithRetry(() =>
  import('./components/MaintenanceScreen').then((m) => ({
    default: m.AdminMaintenancePreviewBar,
  }))
);
const MaintenanceScreen = lazyWithRetry(() =>
  import('./components/MaintenanceScreen').then((m) => ({
    default: m.MaintenanceScreen,
  }))
);
import { OfflineIndicator, PWAInstallGuideModal } from './components/PWAInstallControls';
import { TodayUpdateSection } from './components/TodayUpdateSection';
import { ProtectedAdminRoute } from './components/admin/ProtectedAdminRoute';
import { FEATURE_FLAGS, isGalleryRoutePath, isLittleGalaxyRoutePath } from './config/features';
import { useAdminAuth } from './context/AdminAuthContext';
import { PWAInstallProvider } from './context/PWAInstallContext';

const FeatureMaintenancePage = lazyWithRetry(() =>
  import('./components/FeatureMaintenancePage').then((m) => ({
    default: m.FeatureMaintenancePage,
  }))
);
import {
  buildNewsItemSeoMeta,
  buildScheduleItemSeoMeta,
  getRouteSeoMeta,
} from './utils/seoMeta';

const ArtistInfoSection = lazyWithRetry(() =>
  import('./components/ArtistInfoSection').then((m) => ({ default: m.ArtistInfoSection }))
);
const AutoTranslateEngine = lazyWithRetry(() =>
  import('./components/AutoTranslateEngine').then((m) => ({ default: m.AutoTranslateEngine }))
);
const CookieConsentBanner = lazyWithRetry(() =>
  import('./components/CookieConsentBanner').then((m) => ({ default: m.CookieConsentBanner }))
);
const DiceRollGimmick = lazyWithRetry(() =>
  import('./components/DiceRollGimmick').then((m) => ({ default: m.DiceRollGimmick }))
);
const LittleGalaxyShowcase = lazyWithRetry(() =>
  import('./components/LittleGalaxyShowcase').then((m) => ({ default: m.LittleGalaxyShowcase }))
);
const Footer = lazyWithRetry(() =>
  import('./components/Footer').then((m) => ({ default: m.Footer }))
);
const NewsSection = lazyWithRetry(() =>
  import('./components/NewsSection').then((m) => ({ default: m.NewsSection }))
);
const ScheduleSection = lazyWithRetry(() =>
  import('./components/ScheduleSection').then((m) => ({ default: m.ScheduleSection }))
);
const WorksSection = lazyWithRetry(() =>
  import('./components/WorksSection').then((m) => ({ default: m.WorksSection }))
);

const AboutWebsitePage = lazyWithRetry(() =>
  import('./components/AboutWebsitePage').then((m) => ({ default: m.AboutWebsitePage }))
);
const ContactPage = lazyWithRetry(() =>
  import('./components/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const DicePages = lazyWithRetry(() =>
  import('./components/DicePages').then((m) => ({ default: m.DicePages }))
);
const FanbasePage = lazyWithRetry(() =>
  import('./components/FanbasePage').then((m) => ({ default: m.FanbasePage }))
);
const GallerySection = lazyWithRetry(() =>
  import('./components/GallerySection').then((m) => ({ default: m.GallerySection }))
);
const HelpPage = lazyWithRetry(() =>
  import('./components/HelpPage').then((m) => ({ default: m.HelpPage }))
);
const LegalDocumentPage = lazyWithRetry(() =>
  import('./components/LegalDocumentPage').then((m) => ({ default: m.LegalDocumentPage }))
);
const LetterToSonrayPage = lazyWithRetry(() =>
  import('./components/LetterToSonrayPage').then((m) => ({ default: m.LetterToSonrayPage }))
);
const MemberDashboardPage = lazyWithRetry(() =>
  import('./components/MemberDashboardPage').then((m) => ({ default: m.MemberDashboardPage }))
);
const MemberLoginPage = lazyWithRetry(() =>
  import('./components/MemberLoginPage').then((m) => ({ default: m.MemberLoginPage }))
);
const MemberPortalModal = lazyWithRetry(() =>
  import('./components/MemberPortalModal').then((m) => ({ default: m.MemberPortalModal }))
);
const PrizeGuidePage = lazyWithRetry(() =>
  import('./components/PrizeGuidePage').then((m) => ({ default: m.PrizeGuidePage }))
);
const RoadmapPage = lazyWithRetry(() =>
  import('./components/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);
const SearchModal = lazyWithRetry(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);
const SearchPage = lazyWithRetry(() =>
  import('./components/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const SystemStatusPage = lazyWithRetry(() =>
  import('./components/SystemStatusPage').then((m) => ({ default: m.SystemStatusPage }))
);
const AdminDashboardPage = lazyWithRetry(() =>
  import('./components/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminLoginPage = lazyWithRetry(() =>
  import('./components/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const DiceChartPage = lazyWithRetry(() =>
  import('./components/extensions/DiceChartPage').then((m) => ({ default: m.DiceChartPage }))
);
const DiceMvViewCounterPage = lazyWithRetry(() =>
  import('./components/extensions/DiceMvViewCounterPage').then((m) => ({
    default: m.DiceMvViewCounterPage,
  }))
);
const ExtensionHubPage = lazyWithRetry(() =>
  import('./components/extensions/ExtensionHubPage').then((m) => ({
    default: m.ExtensionHubPage,
  }))
);
const LittleGalaxyPage = lazyWithRetry(() =>
  import('./components/galaxy/LittleGalaxyPage').then((m) => ({
    default: m.LittleGalaxyPage,
  }))
);
const FansubPage = lazyWithRetry(() =>
  import('./components/fansub/FansubPage').then((m) => ({
    default: m.FansubPage,
  }))
);
import { AdminAuthProvider } from './context/AdminAuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { MemberAuthProvider } from './context/MemberAuthContext';
import { OFFICIAL_DICE_SOCIAL_LINKS } from './data/artists';
import { cmsStore } from './services/cmsStore';
import { prefetchGalaxyMessages } from './services/galaxyApi';
import {
  contentRepository,
  getLoadedEnTranslations,
  loadEnTranslationsModule,
} from './services/contentRepository';
import { GalleryItem, NewsItem, ScheduleEvent, WorkItem, WorkSectionSlug } from './types/cms';

const WORK_SECTION_SLUGS: WorkSectionSlug[] = ['music', 'albums'];
const DICETUBE_EXTERNAL_URL = 'https://dicetube.prizefordice.com';

function getAppBasePrefix(): string {
  const rawBase = import.meta.env.BASE_URL || '/';
  if (/^https?:\/\//i.test(rawBase)) {
    try {
      const p = new URL(rawBase).pathname.replace(/\/+$/, '');
      return p === '/' ? '' : p;
    } catch {
      return '';
    }
  }
  return rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');
}

function normalizePath(pathname: string): string {
  let clean = pathname || '/';
  const basePrefix = getAppBasePrefix();
  if (basePrefix && (clean === basePrefix || clean.startsWith(`${basePrefix}/`))) {
    clean = clean.slice(basePrefix.length) || '/';
  }
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean || '/';
}

function toBrowserHistoryPath(appPath: string): string {
  const basePrefix = getAppBasePrefix();
  if (!basePrefix) return appPath;
  return appPath === '/' ? `${basePrefix}/` : `${basePrefix}${appPath}`;
}

let clientErrorCountThisSession = 0;

function reportClientError(message: string, stack?: string, source = 'runtime') {
  try {
    if (typeof window === 'undefined' || !message) return;
    if (clientErrorCountThisSession >= 5) return;
    clientErrorCountThisSession += 1;
    void fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        message: message.slice(0, 400),
        stack: stack ? stack.slice(0, 1200) : undefined,
        path: window.location.pathname || '/',
        source,
      }),
    }).catch(() => {});
  } catch {
    // Non-blocking error telemetry
  }
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PRIZE FOR DICE runtime boundary caught:', error, info);
    const msg = error?.message || '';
    if (
      typeof window !== 'undefined' &&
      /reading 'use(?:State|Effect|Context|Ref|Memo|Callback|Reducer)'|invalid hook call|outdated optimize dep/i.test(
        msg
      )
    ) {
      try {
        const key = 'pfd_chunk_reload_once';
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          window.location.reload();
          return;
        }
      } catch {
        // Ignore sessionStorage errors
      }
    }
    reportClientError(
      msg || 'AppErrorBoundary caught runtime error',
      error?.stack || info?.componentStack || undefined,
      'app-boundary'
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F6FC] dark:bg-[#0D0C12] text-[#22212A] dark:text-[#F4F3F8] px-4">
          <div className="max-w-md w-full rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-7 text-center space-y-4 shadow-xl">
            <h1 className="text-xl font-bold">เกิดข้อผิดพลาดชั่วคราว</h1>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
              ระบบตรวจพบปัญหาการแสดงผลชั่วคราว กรุณากดโหลดหน้าใหม่หรือกลับไปหน้าหลัก
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-full bg-[#6D4AFF] text-white text-xs font-semibold cursor-pointer"
              >
                โหลดหน้าใหม่
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.assign(toBrowserHistoryPath('/'));
                }}
                className="px-5 py-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C42] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold cursor-pointer"
              >
                กลับหน้าหลัก
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

class RouteErrorBoundary extends Component<
  { resetKey: string; onResetHome: () => void; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { resetKey: string; onResetHome: () => void; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route boundary caught error:', error, info);
    reportClientError(
      error?.message || 'RouteErrorBoundary caught error',
      error?.stack || info?.componentStack || undefined,
      'route-boundary'
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="pt-32 pb-24 px-4 sm:px-6 max-w-xl mx-auto text-center space-y-4">
          <h2 className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
            ไม่สามารถโหลดหน้านี้ได้ชั่วคราว
          </h2>
          <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
            กรุณากดลองใหม่อีกครั้งหรือกลับไปยังหน้าหลัก
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-5 py-2.5 rounded-full bg-[#6D4AFF] text-white text-xs font-semibold cursor-pointer"
            >
              ลองใหม่
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onResetHome();
              }}
              className="px-5 py-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C42] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold cursor-pointer"
            >
              กลับหน้าหลัก
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const { lang } = useLanguage();
  const { status: adminStatus, adminUser } = useAdminAuth();
  const [pathname, setPathname] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );
  const [isDark, setIsDark] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [cmsVersion, setCmsVersion] = useState(0);
  const [galaxyPortalPhase, setGalaxyPortalPhase] = useState<'idle' | 'entering' | 'revealing'>('idle');
  const galaxyPortalTimersRef = useRef<number[]>([]);
  const galaxyPortalSeqRef = useRef(0);
  const hasNavigatedRef = useRef(false);
  const [adminPreviewPref, setAdminPreviewPref] = useState<'preview' | 'maintenance' | null>(() => {
    try {
      const stored = window.sessionStorage.getItem('pfd_admin_preview_pref');
      return stored === 'preview' || stored === 'maintenance' ? stored : null;
    } catch {
      return null;
    }
  });

  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(null);
  const [selectedWork, setSelectedWork] = useState<WorkItem | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryItem | null>(null);
  const [pendingGalleryItemId, setPendingGalleryItemId] = useState<string | null>(() => {
    try {
      const p = normalizePath(window.location.pathname);
      if (p !== '/gallery' && p !== '/dice/gallery') return null;
      return new URLSearchParams(window.location.search).get('item');
    } catch {
      return null;
    }
  });

  const [enTranslatorMod, setEnTranslatorMod] = useState<Awaited<
    ReturnType<typeof loadEnTranslationsModule>
  > | null>(() => getLoadedEnTranslations());

  // Lazy-load non-Thai translations only when a non-Thai language is active
  useEffect(() => {
    if (lang === 'th') return;
    let active = true;
    if (!enTranslatorMod) {
      void loadEnTranslationsModule().then((mod) => {
        if (active) setEnTranslatorMod(mod);
      });
    }
    void cmsStore.hydrateTranslations();
    return () => {
      active = false;
    };
  }, [lang, enTranslatorMod]);

  // Trigger re-read whenever Admin CMS updates, hydrate server state on mount, and re-sync when SSE is offline
  useEffect(() => {
    let lastTabSyncAt = Date.now();
    const triggerCoalescedTabSync = () => {
      if (document.visibilityState === 'hidden') return;
      if (cmsStore.isRealtimeConnected()) return;
      const now = Date.now();
      if (now - lastTabSyncAt < 25_000) return;
      lastTabSyncAt = now;
      void cmsStore.hydrateFromServer();
    };
    const onCmsUpdated = () => setCmsVersion((prev) => prev + 1);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerCoalescedTabSync();
      }
    };
    window.addEventListener('pfd-cms-updated', onCmsUpdated);
    window.addEventListener('online', triggerCoalescedTabSync);
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!cmsStore.wasBootstrapped()) {
      void cmsStore.hydrateFromServer();
    }
    const unsubscribeRealtime = cmsStore.subscribeRealtimeSync();
    return () => {
      unsubscribeRealtime();
      window.removeEventListener('pfd-cms-updated', onCmsUpdated);
      window.removeEventListener('online', triggerCoalescedTabSync);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (pathname !== '/') return;
    let cancelled = false;
    let idleId: number | undefined;
    let timer: number | undefined;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const warmHomepageChunks = () => {
      if (cancelled) return;
      void import('./components/DiceRollGimmick').catch(() => null);
      void import('./components/ScheduleSection').catch(() => null);
      void import('./components/NewsSection').catch(() => null);
      void import('./components/WorksSection').catch(() => null);
      void import('./components/ArtistInfoSection').catch(() => null);
      void import('./components/Footer').catch(() => null);
    };

    const scheduleWarmup = () => {
      if (cancelled) return;
      if (typeof w.requestIdleCallback === 'function') {
        idleId = w.requestIdleCallback(warmHomepageChunks, { timeout: 3500 });
      } else {
        timer = window.setTimeout(warmHomepageChunks, 2500);
      }
    };

    if (document.readyState === 'complete') {
      scheduleWarmup();
      return () => {
        cancelled = true;
        if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
        if (timer !== undefined) window.clearTimeout(timer);
      };
    }

    const onLoad = () => scheduleWarmup();
    window.addEventListener('load', onLoad, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', onLoad);
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      void cmsStore.hydrateFromServer({ force: true });
    }
  }, [pathname]);

  const lastTrackedPathRef = useRef<string>('');
  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin') || pathname.startsWith('/api')) return;
    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;
    void fetch('/api/analytics/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: pathname }),
    }).catch(() => {});
  }, [pathname]);


  const {
    siteSettings,
    navigation,
    homepage,
    news,
    schedules,
    workBlocks,
    works,
    gallery,
    diceBlocks,
    artistInfo,
    notificationConfig,
    systemNotices,
  } = useMemo(() => {
    void cmsVersion;
    const rawSettings = contentRepository.getSiteSettings();
    const rawNavigation = contentRepository.getNavigation();
    const rawHomepage = contentRepository.getHomepageConfig();
    const rawNews = contentRepository.getPublishedNews();
    const rawSchedules = contentRepository.getSchedules();
    const rawWorkBlocks = contentRepository.getWorkCategoryBlocks();
    const rawWorks = contentRepository.getWorks();
    const rawGallery = contentRepository.getGallery();
    const rawDiceBlocks = contentRepository.getDiceCategoryBlocks();
    const rawArtistInfo = contentRepository.getArtistInformation();
    const rawNotificationConfig = cmsStore.getNotificationCenterConfig();
    const rawSystemNotices = cmsStore.getSystemNotices();

    if (lang === 'th' || !enTranslatorMod) {
      return {
        siteSettings: rawSettings,
        navigation: rawNavigation,
        homepage: rawHomepage,
        news: rawNews,
        schedules: rawSchedules,
        workBlocks: rawWorkBlocks,
        works: rawWorks,
        gallery: rawGallery,
        diceBlocks: rawDiceBlocks,
        artistInfo: rawArtistInfo,
        notificationConfig: rawNotificationConfig,
        systemNotices: rawSystemNotices,
      };
    }

    const tr = enTranslatorMod;
    return {
      siteSettings: tr.localizeSiteSettings(rawSettings, lang),
      navigation: {
        menuItems: tr.localizeMenuItems(rawNavigation.menuItems, lang),
        megaMenuColumns: tr.localizeMegaColumns(rawNavigation.megaMenuColumns, lang),
        megaMenuSpotlights: tr.localizeSpotlights(rawNavigation.megaMenuSpotlights, lang),
      },
      homepage: {
        ...rawHomepage,
        todayUpdates: tr.localizeTodayUpdates(rawHomepage.todayUpdates, lang),
        dicePicks: tr.localizeDicePicks(rawHomepage.dicePicks, lang),
      },
      news: tr.localizeNewsItems(rawNews, lang),
      schedules: tr.localizeSchedules(rawSchedules, lang),
      workBlocks: tr.localizeWorkBlocks(rawWorkBlocks, lang),
      works: tr.localizeWorkItems(rawWorks, lang),
      gallery: tr.localizeGallery(rawGallery, lang),
      diceBlocks: tr.localizeDiceBlocks(rawDiceBlocks, lang),
      artistInfo: {
        members: tr.localizeMembers(rawArtistInfo.members, lang),
        facts: tr.localizeFacts(rawArtistInfo.facts, lang),
      },
      notificationConfig: rawNotificationConfig,
      systemNotices: rawSystemNotices,
    };
  }, [cmsVersion, lang, enTranslatorMod]);

  // Title, OpenGraph, Twitter, canonical, and robots meta are kept synced in the pathname effect above.

  // Resolve active modals from current localized datasets or direct item URLs (/news/:slug, /schedule/:id)
  const routeArticle = useMemo(() => {
    if (!pathname.startsWith('/news/')) return null;
    const raw = pathname.slice('/news/'.length).trim();
    if (!raw || raw.includes('/')) return null;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    return news.find((n) => n.slug === decoded || n.id === decoded || n.slug === raw || n.id === raw) ?? null;
  }, [pathname, news]);

  const routeScheduleEvent = useMemo(() => {
    if (!pathname.startsWith('/schedule/')) return null;
    const raw = pathname.slice('/schedule/'.length).trim();
    if (!raw || raw.includes('/')) return null;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    return schedules.find((s) => s.id === decoded || s.id === raw) ?? null;
  }, [pathname, schedules]);

  const activeArticle = selectedArticle
    ? news.find((n) => n.id === selectedArticle.id) ?? selectedArticle
    : routeArticle;
  const activeEvent = selectedEvent
    ? schedules.find((s) => s.id === selectedEvent.id) ?? selectedEvent
    : routeScheduleEvent;
  const activeWork = selectedWork
    ? works.find((w) => w.id === selectedWork.id) ?? selectedWork
    : null;
  const activePhoto = selectedPhoto
    ? gallery.items.find((g) => g.id === selectedPhoto.id) ?? selectedPhoto
    : null;

  useEffect(() => {
    const normalizePathSeg = (p: string, prefix: string) => {
      if (!p.startsWith(prefix)) return null;
      const raw = p.slice(prefix.length).trim();
      if (!raw || raw.includes('/')) return null;
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    };

    const newsRouteSeg = normalizePathSeg(pathname, '/news/');
    const routeNewsMatch = newsRouteSeg
      ? news.find(
          (n) =>
            n.slug === newsRouteSeg ||
            n.id === newsRouteSeg ||
            encodeURIComponent(n.slug || n.id) === newsRouteSeg
        ) ?? null
      : null;

    const scheduleRouteSeg = normalizePathSeg(pathname, '/schedule/');
    const routeScheduleMatch = scheduleRouteSeg
      ? schedules.find(
          (s) => s.id === scheduleRouteSeg || encodeURIComponent(s.id) === scheduleRouteSeg
        ) ?? null
      : null;

    const knownStaticOrPrefix =
      pathname === '/' ||
      pathname === '/about' ||
      pathname === '/contact' ||
      pathname === '/terms' ||
      pathname === '/terms-of-service' ||
      pathname === '/privacy' ||
      pathname === '/privacy-policy' ||
      pathname === '/disclaimer' ||
      pathname === '/help' ||
      pathname === '/status' ||
      pathname === '/schedule' ||
      pathname === '/news' ||
      pathname === '/works' ||
      pathname === '/works/music' ||
      pathname === '/works/albums' ||
      pathname === '/dice' ||
      pathname.startsWith('/dice/') ||
      pathname === '/information' ||
      pathname === '/gallery' ||
      pathname === '/gallery/upload' ||
      pathname.startsWith('/gallery/uploader/') ||
      pathname === '/prize-guide' ||
      pathname === '/fanbase' ||
      pathname === '/fanbases' ||
      pathname === '/roadmap' ||
      pathname === '/search' ||
      pathname === '/extension' ||
      pathname === '/extension/dice-chart' ||
      pathname.startsWith('/extension/dice-chart/') ||
      pathname === '/dice-mv-counter' ||
      pathname === '/extension/dice-mv-counter' ||
      pathname === '/mv-counter' ||
      pathname === '/dice-live-count' ||
      pathname === '/extension/dice-live-count' ||
      pathname === '/letter-to-sonray' ||
      pathname === '/dicetube' ||
      pathname === '/little-galaxy' ||
      pathname.startsWith('/little-galaxy/') ||
      pathname === '/extension/fansub' ||
      pathname.startsWith('/extension/fansub/') ||
      pathname === '/fansub' ||
      pathname.startsWith('/fansub/') ||
      pathname === '/login' ||
      pathname === '/signup' ||
      pathname === '/forgot-password' ||
      pathname === '/dashboard' ||
      pathname === '/account' ||
      pathname === '/admin' ||
      pathname.startsWith('/admin/');

    const isUnknownRoute = !knownStaticOrPrefix && !routeNewsMatch && !routeScheduleMatch;

    const seoMeta =
      activeArticle && (pathname === '/news' || pathname.startsWith('/news/'))
        ? buildNewsItemSeoMeta(activeArticle)
        : routeNewsMatch
          ? buildNewsItemSeoMeta(routeNewsMatch)
          : activeEvent && (pathname === '/schedule' || pathname.startsWith('/schedule/'))
            ? buildScheduleItemSeoMeta(activeEvent)
            : routeScheduleMatch
              ? buildScheduleItemSeoMeta(routeScheduleMatch)
              : getRouteSeoMeta(pathname, isUnknownRoute);

    document.title = seoMeta.title;

    const origin =
      window.location.hostname.includes('prizefordice.com')
        ? 'https://prizefordice.com'
        : window.location.origin;
    const canonicalUrl = `${origin}${seoMeta.canonicalPath}`;
    const rawOgImg = seoMeta.ogImage?.trim() || '';
    const isVideoOgImg = /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(rawOgImg);
    const resolvedOgImg =
      rawOgImg && !rawOgImg.startsWith('data:') && !isVideoOgImg
        ? /^https?:\/\//i.test(rawOgImg)
          ? rawOgImg
          : rawOgImg.startsWith('/')
            ? `${origin}${rawOgImg}`
            : `${origin}/pwa-512x512.png`
        : `${origin}/pwa-512x512.png`;

    const setMeta = (selector: string, attrName: 'name' | 'property', attrKey: string, val: string) => {
      let el = document.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrKey);
        document.head.appendChild(el);
      }
      el.setAttribute('content', val);
    };

    setMeta('meta[name="description"]', 'name', 'description', seoMeta.description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', seoMeta.title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', seoMeta.description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMeta('meta[property="og:type"]', 'property', 'og:type', seoMeta.ogType || 'website');
    setMeta('meta[property="og:image"]', 'property', 'og:image', resolvedOgImg);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', seoMeta.title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', seoMeta.description);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', resolvedOgImg);

    const existingRobots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (seoMeta.noIndex) {
      if (existingRobots) {
        existingRobots.setAttribute('content', 'noindex, nofollow');
      } else {
        const robotsEl = document.createElement('meta');
        robotsEl.name = 'robots';
        robotsEl.content = 'noindex, nofollow';
        document.head.appendChild(robotsEl);
      }
    } else if (existingRobots) {
      existingRobots.remove();
    }

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = canonicalUrl;
  }, [pathname, activeArticle, activeEvent, news, schedules]);

  const isFansubRoute =
    pathname === '/extension/fansub' ||
    pathname.startsWith('/extension/fansub/') ||
    pathname === '/fansub' ||
    pathname.startsWith('/fansub/');

  useEffect(() => {
    const root = document.documentElement;
    if (isDark || isFansubRoute) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark, isFansubRoute]);

  useEffect(() => {
    const onPopState = () => {
      const nextPath = normalizePath(window.location.pathname);
      setPathname(nextPath);
      if (nextPath === '/gallery' || nextPath === '/dice/gallery') {
        const itemParam = new URLSearchParams(window.location.search).get('item');
        if (itemParam) {
          const matched = gallery.items.find((g) => g.id === itemParam);
          if (matched) {
            setSelectedPhoto(matched);
            setPendingGalleryItemId(null);
          } else {
            setPendingGalleryItemId(itemParam);
          }
        } else {
          setSelectedPhoto(null);
          setPendingGalleryItemId(null);
        }
      } else {
        setPendingGalleryItemId(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [gallery.items]);

  useEffect(() => {
    if (!pendingGalleryItemId) return;
    if (pathname !== '/gallery' && pathname !== '/dice/gallery') return;
    const matched = gallery.items.find((g) => g.id === pendingGalleryItemId);
    if (matched) {
      setSelectedPhoto(matched);
      setPendingGalleryItemId(null);
    }
  }, [pendingGalleryItemId, pathname, gallery.items]);

  useEffect(() => {
    if (pathname === '/dicetube') {
      window.location.replace(DICETUBE_EXTERNAL_URL);
    }
  }, [pathname]);

  useEffect(() => {
    const onWindowError = (event: ErrorEvent) => {
      if (!event?.message) return;
      reportClientError(event.message, event.error?.stack, 'window-error');
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      const msg =
        typeof reason === 'string'
          ? reason
          : reason instanceof Error
            ? reason.message
            : 'Unhandled Promise Rejection';
      const stack = reason instanceof Error ? reason.stack : undefined;
      reportClientError(msg, stack, 'unhandled-rejection');
    };
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => {
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  const handleSelectGalleryPhoto = useCallback(
    (photo: GalleryItem | null) => {
      setSelectedPhoto(photo);
      setPendingGalleryItemId(null);
      if (pathname === '/gallery' || pathname === '/dice/gallery') {
        try {
          const nextUrl = new URL(window.location.href);
          if (photo) {
            nextUrl.searchParams.set('item', photo.id);
          } else {
            nextUrl.searchParams.delete('item');
          }
          const relativeNext = `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`;
          if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== relativeNext) {
            window.history.replaceState({}, '', relativeNext);
          }
        } catch {
          // Ignore URL sync failure
        }
      }
    },
    [pathname]
  );

  const handleSelectNewsArticle = useCallback(
    (article: NewsItem | null) => {
      setSelectedArticle(article);
      if (pathname === '/news' || pathname.startsWith('/news/')) {
        const nextPath = article
          ? toBrowserHistoryPath(`/news/${encodeURIComponent(article.slug || article.id)}`)
          : toBrowserHistoryPath('/news');
        if (window.location.pathname !== nextPath) {
          window.history.replaceState({}, '', nextPath);
        }
        setPathname(article ? `/news/${article.slug || article.id}` : '/news');
      }
    },
    [pathname]
  );

  const handleSelectScheduleEvent = useCallback(
    (event: ScheduleEvent | null) => {
      setSelectedEvent(event);
      if (pathname === '/schedule' || pathname.startsWith('/schedule/')) {
        const nextPath = event
          ? toBrowserHistoryPath(`/schedule/${encodeURIComponent(event.id)}`)
          : toBrowserHistoryPath('/schedule');
        if (window.location.pathname !== nextPath) {
          window.history.replaceState({}, '', nextPath);
        }
        setPathname(event ? `/schedule/${event.id}` : '/schedule');
      }
    },
    [pathname]
  );

  useEffect(() => {
    return () => {
      for (const timerId of galaxyPortalTimersRef.current) {
        window.clearTimeout(timerId);
      }
      galaxyPortalTimersRef.current = [];
    };
  }, []);

  const navigateTo = useCallback(
    (nextTarget: string, targetItemId?: string) => {
      const trimmed = nextTarget.trim();
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        const a = document.createElement('a');
        a.href = trimmed;
        a.target = '_blank';
        a.rel = 'noreferrer';
        a.click();
        return;
      }

      const target = trimmed.startsWith('#') ? `/${trimmed.slice(1)}` : trimmed;
      const [targetPathOnly, targetSearchRaw] = target.split('?');
      const normalized = normalizePath(targetPathOnly || '/');
      if (normalized === '/dicetube') {
        const a = document.createElement('a');
        a.href = DICETUBE_EXTERNAL_URL;
        a.target = '_blank';
        a.rel = 'noreferrer';
        a.click();
        return;
      }

      const queryItemId = targetSearchRaw
        ? new URLSearchParams(targetSearchRaw).get('item') || undefined
        : undefined;
      const effectiveItemId = targetItemId || queryItemId;

      const browserPath = toBrowserHistoryPath(normalized);
      const nextUrlWithQuery =
        (normalized === '/gallery' || normalized === '/dice/gallery') && effectiveItemId
          ? `${browserPath}?item=${encodeURIComponent(effectiveItemId)}`
          : targetSearchRaw
            ? `${browserPath}?${targetSearchRaw}`
            : browserPath;

      const commitNavigation = () => {
        hasNavigatedRef.current = true;
        if (`${window.location.pathname}${window.location.search}` !== nextUrlWithQuery) {
          window.history.pushState({}, '', nextUrlWithQuery);
        }
        setPathname((prev) => (prev === normalized ? prev : normalized));
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });

        if (effectiveItemId) {
          const matchedNews = news.find((n) => n.id === effectiveItemId);
          if (matchedNews) setSelectedArticle(matchedNews);
          const matchedEvent = schedules.find((s) => s.id === effectiveItemId);
          if (matchedEvent) setSelectedEvent(matchedEvent);
          const matchedWork = works.find((w) => w.id === effectiveItemId);
          if (matchedWork) setSelectedWork(matchedWork);
          const matchedPhoto = gallery.items.find((g) => g.id === effectiveItemId);
          if (matchedPhoto) {
            setSelectedPhoto(matchedPhoto);
            setPendingGalleryItemId(null);
          } else if (normalized === '/gallery' || normalized === '/dice/gallery') {
            setPendingGalleryItemId(effectiveItemId);
          }
        }
      };

      const isEnteringGalaxy =
        FEATURE_FLAGS.littleGalaxyEnabled &&
        normalized === '/little-galaxy' &&
        normalizePath(window.location.pathname) !== '/little-galaxy';
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (isEnteringGalaxy && !prefersReducedMotion) {
        const seq = ++galaxyPortalSeqRef.current;
        for (const timerId of galaxyPortalTimersRef.current) {
          window.clearTimeout(timerId);
        }
        galaxyPortalTimersRef.current = [];

        setGalaxyPortalPhase('entering');

        const preloadPromise = Promise.all([
          import('./components/galaxy/LittleGalaxyPage').catch(() => null),
          prefetchGalaxyMessages(150).catch(() => null),
        ]);
        const minDelayPromise = new Promise<void>((resolve) => {
          const t = window.setTimeout(resolve, 120);
          galaxyPortalTimersRef.current.push(t);
        });

        void Promise.all([preloadPromise, minDelayPromise]).then(() => {
          if (seq !== galaxyPortalSeqRef.current) return;
          commitNavigation();
          setGalaxyPortalPhase('revealing');
          const doneTimer = window.setTimeout(() => {
            if (seq === galaxyPortalSeqRef.current) {
              setGalaxyPortalPhase('idle');
            }
          }, 220);
          galaxyPortalTimersRef.current.push(doneTimer);
        });
        return;
      }

      commitNavigation();
    },
    [news, schedules, works, gallery.items]
  );

  const handleToggleTheme = useCallback(() => setIsDark((prev) => !prev), []);
  const handleNavigateHome = useCallback(() => navigateTo('/'), [navigateTo]);
  const handleNavigateAdmin = useCallback(() => navigateTo('/admin'), [navigateTo]);
  const handleNavigateAdminLogin = useCallback(() => navigateTo('/admin/login'), [navigateTo]);

  const updateAdminPreviewPref = useCallback((pref: 'preview' | 'maintenance') => {
    setAdminPreviewPref(pref);
    try {
      window.sessionStorage.setItem('pfd_admin_preview_pref', pref);
    } catch {
      // Ignore sessionStorage errors
    }
  }, []);

  const [adminBypassFeatureMaintenance, setAdminBypassFeatureMaintenance] = useState<{
    littleGalaxy: boolean;
    gallery: boolean;
  }>({ littleGalaxy: false, gallery: false });

  const isMaintenanceEnabled = Boolean(siteSettings.maintenanceMode?.enabled);
  const isAdminAuthenticated =
    adminStatus === 'authenticated' &&
    adminUser !== null &&
    (adminUser.role === 'Admin' || adminUser.role === 'Super Admin');
  const isAdminPreviewActive = isAdminAuthenticated && adminPreviewPref !== 'maintenance';
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const shouldShowMaintenanceScreen =
    !isAdminRoute && isMaintenanceEnabled && !isAdminPreviewActive;

  const showLittleGalaxyMaintenance =
    isLittleGalaxyRoutePath(pathname) &&
    !FEATURE_FLAGS.littleGalaxyEnabled &&
    !(isAdminAuthenticated && adminBypassFeatureMaintenance.littleGalaxy);
  const showGalleryMaintenance =
    isGalleryRoutePath(pathname) &&
    !FEATURE_FLAGS.galleryEnabled &&
    !(isAdminAuthenticated && adminBypassFeatureMaintenance.gallery);

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );
      if (!isEditable && (e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        navigateTo('/admin');
        return;
      }
      if (pathname.startsWith('/admin')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [pathname, navigateTo]);

  const renderPublicPage = () => {
    if (pathname === '/search') {
      return (
        <SearchPage
          onSelectNews={(item) => navigateTo('/news', item.id)}
          onSelectSchedule={(item) => navigateTo('/schedule', item.id)}
          onSelectWork={(item) => navigateTo(`/works/${item.categorySlug}`, item.id)}
          onSelectGallery={(item) => navigateTo('/gallery', item.id)}
          onNavigate={(path) => navigateTo(path)}
        />
      );
    }

    if (pathname === '/prize-guide') {
      return <PrizeGuidePage onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/fanbase' || pathname === '/fanbases') {
      return <FanbasePage onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/roadmap') {
      return <RoadmapPage onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/about') {
      return <AboutWebsitePage settings={siteSettings} onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/contact') {
      return <ContactPage settings={siteSettings} onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/help') {
      return <HelpPage settings={siteSettings} onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/status') {
      return <SystemStatusPage onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/login') {
      return <MemberLoginPage initialMode="signin" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/signup') {
      return <MemberLoginPage initialMode="signup" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/forgot-password') {
      return <MemberLoginPage initialMode="forgot" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/terms' || pathname === '/terms-of-service') {
      return <LegalDocumentPage docType="terms" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/privacy' || pathname === '/privacy-policy') {
      return <LegalDocumentPage docType="privacy" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/disclaimer') {
      return <LegalDocumentPage docType="disclaimer" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/copyright' || pathname === '/copyright-policy') {
      return <LegalDocumentPage docType="copyright" onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/letter-to-sonray') {
      return <LetterToSonrayPage onNavigate={(path) => navigateTo(path)} />;
    }

    if (isLittleGalaxyRoutePath(pathname)) {
      if (showLittleGalaxyMaintenance) {
        return (
          <FeatureMaintenancePage
            feature="little-galaxy"
            onNavigateHome={handleNavigateHome}
            isAdminAuthenticated={isAdminAuthenticated}
            onAdminPreviewFeature={() =>
              setAdminBypassFeatureMaintenance((prev) => ({ ...prev, littleGalaxy: true }))
            }
          />
        );
      }
      return null;
    }

    if (pathname === '/extension') {
      return <ExtensionHubPage onNavigate={(path) => navigateTo(path)} />;
    }
    if (pathname === '/extension/dice-chart' || pathname.startsWith('/extension/dice-chart/')) {
      return <DiceChartPage pathname={pathname} onNavigate={(path) => navigateTo(path)} />;
    }
    if (
      pathname === '/extension/dice-live-count' ||
      pathname === '/dice-live-count' ||
      pathname === '/dice-mv-counter' ||
      pathname === '/extension/dice-mv-counter' ||
      pathname === '/mv-counter'
    ) {
      return <DiceMvViewCounterPage onNavigate={(path) => navigateTo(path)} />;
    }

    if (pathname === '/news' || (pathname.startsWith('/news/') && routeArticle)) {
      return (
        <NewsSection
          items={news}
          selectedArticle={activeArticle}
          onSelectArticle={handleSelectNewsArticle}
          isFullPage
        />
      );
    }

    if (pathname === '/schedule' || (pathname.startsWith('/schedule/') && routeScheduleEvent)) {
      return (
        <ScheduleSection
          events={schedules}
          selectedEvent={activeEvent}
          onSelectEvent={handleSelectScheduleEvent}
          isFullPage
        />
      );
    }

    if (pathname === '/works' || pathname.startsWith('/works/')) {
      const slugCandidate = pathname.replace('/works/', '') as WorkSectionSlug;
      const activeSlug =
        pathname !== '/works' && WORK_SECTION_SLUGS.includes(slugCandidate)
          ? slugCandidate
          : undefined;

      return (
        <WorksSection
          blocks={workBlocks}
          items={works}
          activeSlug={activeSlug}
          selectedWork={activeWork}
          onSelectWork={setSelectedWork}
          onNavigateWorks={(path) => navigateTo(path)}
          isFullPage
        />
      );
    }

    if (pathname === '/dashboard' || pathname === '/account') {
      return <MemberDashboardPage onNavigate={navigateTo} />;
    }

    if (pathname === '/dicetube') {
      return null;
    }

    if (isGalleryRoutePath(pathname)) {
      if (showGalleryMaintenance) {
        return (
          <FeatureMaintenancePage
            feature="gallery"
            onNavigateHome={handleNavigateHome}
            isAdminAuthenticated={isAdminAuthenticated}
            onAdminPreviewFeature={() =>
              setAdminBypassFeatureMaintenance((prev) => ({ ...prev, gallery: true }))
            }
          />
        );
      }
      let uploaderKeyFromRoute: string | null = null;
      if (pathname.startsWith('/gallery/uploader/')) {
        const rawKey = pathname.replace('/gallery/uploader/', '');
        try {
          uploaderKeyFromRoute = decodeURIComponent(rawKey);
        } catch {
          uploaderKeyFromRoute = rawKey;
        }
      }
      return (
        <GallerySection
          albums={gallery.albums}
          items={gallery.items}
          selectedPhoto={activePhoto}
          onSelectPhoto={handleSelectGalleryPhoto}
          isFullPage
          initialUploadMode={pathname === '/gallery/upload'}
          uploaderKeyFromRoute={uploaderKeyFromRoute}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onNavigate={(path) => navigateTo(path)}
        />
      );
    }

    if (
      pathname === '/dice' ||
      pathname.startsWith('/dice/') ||
      pathname === '/information'
    ) {
      let subPage: DiceSubPage = 'hub';
      if (pathname === '/dice/members') subPage = 'members';
      else if (pathname === '/dice/information' || pathname === '/dice/history' || pathname === '/information')
        subPage = 'information';
      else if (pathname === '/dice/about' || pathname === '/dice/meaning') subPage = 'about';

      return (
        <DicePages
          subPage={subPage}
          diceBlocks={diceBlocks}
          members={artistInfo.members}
          facts={artistInfo.facts}
          socialLinks={OFFICIAL_DICE_SOCIAL_LINKS}
          artistLogo={siteSettings.artistLogo}
          onNavigate={(path) => navigateTo(path)}
        />
      );
    }

    if (pathname !== '/') {
      return (
        <section className="pt-32 pb-24 px-4 sm:px-6 max-w-3xl mx-auto text-center space-y-5">
          <p className="text-xs font-bold tracking-[0.22em] uppercase text-[#6D4AFF] dark:text-[#B9A7FF]">
            HTTP 404 · PAGE NOT FOUND
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
            {lang === 'th' ? 'ไม่พบหน้าที่คุณต้องการ' : 'Page Not Found'}
          </h1>
          <p className="text-sm text-[#777584] dark:text-[#A19DB2]">
            {lang === 'th'
              ? `ไม่มีหน้า "${pathname}" บนเว็บไซต์ PRIZE FOR DICE กรุณาเลือกกลับไปยังหน้าหลักหรือค้นหาข้อมูล`
              : `No page exists at "${pathname}". Return to the homepage or use search.`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="px-6 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              {lang === 'th' ? 'กลับหน้าหลัก' : 'Back to Home'}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/search')}
              className="px-6 py-2.5 rounded-full border border-[#DFD6FF] dark:border-[#342C54] bg-[#EFEAFF] dark:bg-[#221B3A] text-[#4930A8] dark:text-[#D5C9FF] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
            >
              {lang === 'th' ? 'ค้นหาข้อมูลในเว็บ' : 'Search Platform'}
            </button>
          </div>
        </section>
      );
    }

    return (
      <>
        {homepage.sections.map((section) => {
          switch (section.id) {
            case 'hero':
              return (
                <HeroBanner
                  key="hero"
                  banners={homepage.heroBanners}
                  onNavigateInternal={(path) => navigateTo(path)}
                />
              );
            case 'today-update':
              return (
                <TodayUpdateSection
                  key="today-update"
                  items={homepage.todayUpdates}
                  websiteLogo={siteSettings.websiteLogo}
                  onNavigate={(path) => navigateTo(path)}
                />
              );
            case 'little-galaxy':
              return (
                <Suspense key="little-galaxy" fallback={<div className="min-h-[260px]" />}>
                  <LittleGalaxyShowcase onEnterGalaxy={() => navigateTo('/little-galaxy')} />
                </Suspense>
              );
            case 'dice-roll':
              return (
                <Suspense key="dice-roll" fallback={<div className="min-h-[220px]" />}>
                  <DiceRollGimmick
                    picks={homepage.dicePicks}
                    onNavigate={(path) => navigateTo(path)}
                  />
                </Suspense>
              );
            case 'schedule':
              return (
                <Suspense key="schedule" fallback={<div className="min-h-[260px]" />}>
                  <ScheduleSection
                    events={schedules}
                    selectedEvent={activeEvent}
                    onSelectEvent={setSelectedEvent}
                    onOpenFullPage={() => navigateTo('/schedule')}
                  />
                </Suspense>
              );
            case 'news':
              return (
                <Suspense key="news" fallback={<div className="min-h-[260px]" />}>
                  <NewsSection
                    items={news}
                    selectedArticle={activeArticle}
                    onSelectArticle={setSelectedArticle}
                    onOpenFullPage={() => navigateTo('/news')}
                  />
                </Suspense>
              );
            case 'works':
              return (
                <Suspense key="works" fallback={<div className="min-h-[260px]" />}>
                  <WorksSection
                    blocks={workBlocks}
                    items={works}
                    selectedWork={activeWork}
                    onSelectWork={setSelectedWork}
                    onNavigateWorks={(path) => navigateTo(path)}
                  />
                </Suspense>
              );
            case 'information':
              return (
                <Suspense key="information" fallback={<div className="min-h-[260px]" />}>
                  <ArtistInfoSection
                    members={artistInfo.members}
                    facts={artistInfo.facts}
                    socialLinks={OFFICIAL_DICE_SOCIAL_LINKS}
                    artistLogo={siteSettings.artistLogo}
                    onOpenFullPage={() => navigateTo('/dice/members')}
                  />
                </Suspense>
              );
            default:
              return null;
          }
        })}
      </>
    );
  };

  return (
    <>
      {pathname === '/admin/login' ? (
        <Suspense fallback={<div className="min-h-screen bg-[#0D0C12]" />}>
          <AdminLoginPage
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
            onNavigateHome={handleNavigateHome}
            onNavigateDashboard={handleNavigateAdmin}
          />
        </Suspense>
      ) : pathname === '/admin' || pathname.startsWith('/admin/') ? (
        <ProtectedAdminRoute onRedirectToLogin={handleNavigateAdminLogin}>
          <Suspense fallback={<div className="min-h-screen bg-[#F7F6FC] dark:bg-[#0D0C12]" />}>
            <AdminDashboardPage
              isDark={isDark}
              onToggleTheme={handleToggleTheme}
              onNavigateHome={handleNavigateHome}
            />
          </Suspense>
        </ProtectedAdminRoute>
      ) : shouldShowMaintenanceScreen ? (
        <Suspense fallback={<div className="min-h-screen bg-[#0D0C12]" />}>
          <MaintenanceScreen
            settings={siteSettings}
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
            onEnterAdminPreview={() => updateAdminPreviewPref('preview')}
            onNavigateAdmin={handleNavigateAdmin}
            onNavigateAdminLogin={handleNavigateAdminLogin}
          />
        </Suspense>
      ) : isLittleGalaxyRoutePath(pathname) && !showLittleGalaxyMaintenance ? (
        <Suspense fallback={<div className="min-h-screen bg-[#050311]" />}>
          <LittleGalaxyPage onNavigateHome={handleNavigateHome} />
        </Suspense>
      ) : isFansubRoute ? (
        <div className="relative min-h-screen bg-[#0D0C12] text-[#F4F3F8] flex flex-col">
          <Suspense fallback={<div className="min-h-screen bg-[#0D0C12]" />}>
            <RouteErrorBoundary resetKey={pathname} onResetHome={handleNavigateHome}>
              <FansubPage
                pathname={pathname}
                settings={siteSettings}
                onNavigate={(path) => navigateTo(path)}
              />
            </RouteErrorBoundary>
          </Suspense>
        </div>
      ) : isGalleryRoutePath(pathname) && !showGalleryMaintenance ? (
        <div
          key="gallery-shell"
          className="relative min-h-screen bg-[#FFFFFF] dark:bg-[#0D0C12] text-[#22212A] dark:text-[#F4F3F8]"
        >
          <Suspense fallback={<div className="min-h-screen bg-[#FFFFFF] dark:bg-[#0D0C12]" />}>
            <RouteErrorBoundary resetKey={pathname} onResetHome={handleNavigateHome}>
              <motion.div
                initial={hasNavigatedRef.current ? { opacity: 0.72, y: 6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {renderPublicPage()}
              </motion.div>
            </RouteErrorBoundary>
          </Suspense>
          <Suspense fallback={null}>
            <CookieConsentBanner onNavigate={(path) => navigateTo(path)} />
          </Suspense>
          <Suspense fallback={null}>
            <MemberPortalModal onNavigate={(path) => navigateTo(path)} />
          </Suspense>
        </div>
      ) : (
        <div className="relative min-h-screen bg-[#FFFFFF] dark:bg-[#0D0C12] text-[#22212A] dark:text-[#F4F3F8] flex flex-col">
          <DiceBackgroundDecor />

          <FloatingHeader
            currentPath={pathname}
            websiteLogo={siteSettings.websiteLogo}
            menuItems={navigation.menuItems}
            megaColumns={navigation.megaMenuColumns}
            spotlights={navigation.megaMenuSpotlights}
            todayUpdates={homepage.todayUpdates}
            news={news}
            schedules={schedules}
            systemNotices={systemNotices}
            notificationConfig={notificationConfig}
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
            onOpenSearch={() => navigateTo('/search')}
            onNavigatePage={navigateTo}
          />

          <main className="relative flex-1">
            <Suspense fallback={<div className="min-h-[60vh]" />}>
              <RouteErrorBoundary resetKey={pathname} onResetHome={handleNavigateHome}>
                <motion.div
                  key={pathname}
                  initial={hasNavigatedRef.current ? { opacity: 0.72, y: 4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                >
                  {renderPublicPage()}
                </motion.div>
              </RouteErrorBoundary>
            </Suspense>
          </main>

          <Suspense fallback={null}>
            <Footer
              settings={siteSettings}
              columns={navigation.megaMenuColumns}
              lastUpdatedOverride={notificationConfig.lastUpdatedOverride}
              onNavigate={(href) => navigateTo(href)}
              onOpenAdmin={() => navigateTo('/admin')}
            />
          </Suspense>

          <Suspense fallback={null}>
            <CookieConsentBanner onNavigate={(path) => navigateTo(path)} />
          </Suspense>

          {isSearchOpen && (
            <Suspense fallback={null}>
              <SearchModal
                isOpen={isSearchOpen}
                onClose={() => setIsSearchOpen(false)}
                onSelectNews={(item) => {
                  navigateTo('/news', item.id);
                }}
                onSelectSchedule={(item) => {
                  navigateTo('/schedule', item.id);
                }}
                onSelectWork={(item) => {
                  navigateTo(`/works/${item.categorySlug}`, item.id);
                }}
                onSelectGallery={(item) => {
                  navigateTo('/gallery', item.id);
                }}
                onJumpToSection={(target) => navigateTo(target)}
              />
            </Suspense>
          )}

          <Suspense fallback={null}>
            <MemberPortalModal onNavigate={(path) => navigateTo(path)} />
          </Suspense>
        </div>
      )}

      {!isAdminRoute && isMaintenanceEnabled && isAdminPreviewActive && (
        <Suspense fallback={null}>
          <AdminMaintenancePreviewBar
            onShowMaintenanceScreen={() => updateAdminPreviewPref('maintenance')}
            onNavigateAdmin={handleNavigateAdmin}
          />
        </Suspense>
      )}

      {galaxyPortalPhase !== 'idle' && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[120] flex items-center justify-center bg-[radial-gradient(circle_at_center,#1E1148_0%,#09041D_56%,#04020D_100%)] text-white transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            galaxyPortalPhase === 'revealing'
              ? 'opacity-0 scale-105 pointer-events-none'
              : 'opacity-100 scale-100'
          }`}
        >
          <div className="relative flex flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="relative flex items-center justify-center w-24 h-24">
              <span className="galaxy-portal-ring-a absolute inset-0 rounded-full border border-[#C4B5FD]/55 shadow-[0_0_28px_rgba(167,139,250,0.45)]" />
              <span className="galaxy-portal-ring-b absolute inset-2 rounded-full border border-dashed border-[#DDD6FE]/40" />
              <div className="galaxy-portal-core relative w-14 h-14 rounded-2xl border border-[#DDD6FE]/45 bg-gradient-to-br from-[#7C5CFF]/60 to-[#2D1A66]/85 flex items-center justify-center shadow-[0_0_40px_rgba(109,74,255,0.68)]">
                <Dices className="w-7 h-7 text-[#F8F6FF]" />
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-medium tracking-[0.26em] uppercase text-[#C4B5FD]/90">
                A Little Galaxy for DICE
              </p>
              <p className="text-xs sm:text-sm text-[#EDE9FE]/85">
                {lang === 'en' ? 'Entering Little Galaxy...' : 'กำลังพาเข้าสู่ Little Galaxy...'}
              </p>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
      <PWAInstallGuideModal />
    </>
  );
}

function AutoTranslateGate() {
  const { lang } = useLanguage();
  const [hasActivated, setHasActivated] = useState(() => lang !== 'th');

  useEffect(() => {
    if (lang !== 'th' && !hasActivated) {
      setHasActivated(true);
    }
  }, [lang, hasActivated]);

  if (!hasActivated && lang === 'th') return null;
  return (
    <Suspense fallback={null}>
      <AutoTranslateEngine />
    </Suspense>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <LanguageProvider>
          <AutoTranslateGate />
          <PWAInstallProvider>
            <MemberAuthProvider>
              <AdminAuthProvider>
                <AppContent />
              </AdminAuthProvider>
            </MemberAuthProvider>
          </PWAInstallProvider>
        </LanguageProvider>
      </MotionConfig>
    </AppErrorBoundary>
  );
}
