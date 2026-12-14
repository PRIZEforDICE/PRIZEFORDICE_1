import { artistMembers, defaultDiceCategoryBlocks, officialArtistFacts } from '../data/artists';
import {
  diceChartEntries,
  diceLiveCounters,
} from '../data/extensions';
import { defaultFaqs } from '../data/faqs';
import { galleryAlbums, galleryItems } from '../data/gallery';
import { megaMenuSpotlights, navMenuItems } from '../data/navigation';
import { newsItems } from '../data/news';
import { scheduleEvents } from '../data/schedules';
import {
  defaultChangelogEntries,
  defaultDicePicks,
  defaultHeroBanners,
  defaultNotificationCenterConfig,
  defaultPrizeGuideConfig,
  defaultSystemNotices,
  defaultTodayUpdates,
  homepageSections,
  siteSettings,
} from '../data/siteSettings';
import { workCategoryBlocks, workItems } from '../data/works';
import {
  ArtistMember,
  ChangelogEntry,
  CmsTranslationsMap,
  DiceCategoryBlock,
  DiceChartEntry,
  DiceLiveCounterItem,
  DiceRollPick,
  FaqItem,
  GalleryAlbum,
  GalleryItem,
  GalleryMediaAsset,
  HeroBannerItem,
  HomepageSectionConfig,
  LOCKED_COPYRIGHT,
  MegaMenuSpotlight,
  NavMenuItem,
  NewsItem,
  NotificationCenterConfig,
  PrizeGuideConfig,
  ScheduleEvent,
  SiteSettings,
  SystemNoticeItem,
  TodayUpdateItem,
  WorkCategoryBlock,
  WorkItem,
} from '../types/cms';

const KEYS = {
  banners: 'pfd_hero_banners_v1',
  todayUpdates: 'pfd_today_updates_v2',
  dicePicks: 'pfd_dice_picks_v3',
  news: 'pfd_news_v2',
  schedules: 'pfd_schedules_v2',
  communitySchedules: 'pfd_community_schedules_v1',
  works: 'pfd_works_v3',
  workCategoryBlocks: 'pfd_work_blocks_v2',
  galleryItems: 'pfd_gallery_items_v2',
  fanGalleryItems: 'pfd_fan_gallery_v1',
  galleryAlbums: 'pfd_gallery_albums_v1',
  artists: 'pfd_artists_v3',
  artistFacts: 'pfd_artist_facts_v3',
  diceCategoryBlocks: 'pfd_dice_blocks_v1',
  charts: 'pfd_ext_charts_v1',
  liveCounters: 'pfd_ext_live_counters_v1',
  menus: 'pfd_nav_menus_v6',
  spotlights: 'pfd_mega_spotlights_v2',
  siteSettings: 'pfd_site_settings_v3',
  homepageSections: 'pfd_homepage_sections_v2',
  prizeGuide: 'pfd_prize_guide_v1',
  faqs: 'pfd_faqs_v1',
  systemNotices: 'pfd_system_notices_v1',
  changelogEntries: 'pfd_changelog_v1',
  notificationCenter: 'pfd_notification_center_v1',
  cmsTranslations: 'pfd_cms_translations_v1',
} as const;

let realtimeSseConnected = false;

type LogicalCmsKey = keyof typeof KEYS;

const LOCAL_META_KEY = 'pfd_cms_local_meta_v1';
const ENGAGEMENT_OVERLAY_KEY = 'pfd_engagement_metrics_v1';
const LIKED_LOCAL_KEY = 'pfd_liked_items_v1';
const LEGACY_BANNER_LOGO_BK = '/assets/aistudio/WEBSITEBK-Photoroom_f41ea50a.png';
const LEGACY_BANNER_LOGO_WT = '/assets/aistudio/WEBSITEWT-Photoroom_3e750556.png';
const NON_THAI_LANGS = new Set(['en', 'zh', 'ja', 'ko', 'id', 'vi', 'ms']);

function isThaiLanguageActive(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const paramLang = new URLSearchParams(window.location.search).get('lang');
    if (paramLang) return !NON_THAI_LANGS.has(paramLang);
    const savedLang = window.localStorage.getItem('pfd_lang');
    if (savedLang) return !NON_THAI_LANGS.has(savedLang);
  } catch {
    // Default to Thai
  }
  return true;
}

function isAdminRouteActive(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname || '/';
  return p === '/admin' || p.startsWith('/admin/');
}

const LEGACY_DEFAULT_GALLERY_IDS = new Set(['gal-1', 'gal-2', 'gal-3', 'gal-4', 'gal-5', 'gal-6']);

function normalizeTopMenus(rawMenus: NavMenuItem[]): NavMenuItem[] {
  const filtered = rawMenus.filter(
    (m) =>
      m.id !== 'nav-dicetube' &&
      m.id !== 'nav-contact' &&
      m.href !== '/contact' &&
      m.id !== 'nav-social-update' &&
      m.href !== '/social-update'
  );
  const hasPrizeGuide = filtered.some(
    (m) => m.id === 'nav-prize-guide' || m.href === '/prize-guide'
  );
  if (!hasPrizeGuide) {
    filtered.push({
      id: 'nav-prize-guide',
      label: 'คู่มือพี่ไพรซ์',
      href: '/prize-guide',
      order: 4,
      isVisible: true,
      hasMegaMenu: false,
    });
  }
  const hasExtension = filtered.some(
    (m) => m.id === 'nav-extension' || m.href === '/extension'
  );
  const ensured = hasExtension
    ? filtered.map((m) =>
        m.id === 'nav-extension' || m.href === '/extension'
          ? { ...m, isVisible: true }
          : m
      )
    : [
        ...filtered,
        {
          id: 'nav-extension',
          label: 'Extension',
          href: '/extension',
          order: 7,
          isVisible: true,
          hasMegaMenu: false,
        },
      ];
  return ensured.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

interface EngagementMetricEntry {
  likesCount: number;
  viewsCount: number;
  sharesCount?: number;
  commentsCount?: number;
}

interface EngagementMetricsStore {
  todayUpdates: Record<string, EngagementMetricEntry>;
  news: Record<string, EngagementMetricEntry>;
  gallery: Record<string, EngagementMetricEntry>;
}

function readEngagementOverlay(): EngagementMetricsStore {
  try {
    const raw = window.localStorage.getItem(ENGAGEMENT_OVERLAY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EngagementMetricsStore>;
      return {
        todayUpdates:
          parsed.todayUpdates && typeof parsed.todayUpdates === 'object' ? parsed.todayUpdates : {},
        news: parsed.news && typeof parsed.news === 'object' ? parsed.news : {},
        gallery: parsed.gallery && typeof parsed.gallery === 'object' ? parsed.gallery : {},
      };
    }
  } catch {
    // Ignore
  }
  return { todayUpdates: {}, news: {}, gallery: {} };
}

function writeEngagementOverlay(next: EngagementMetricsStore) {
  try {
    window.localStorage.setItem(ENGAGEMENT_OVERLAY_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

export function resolveGalleryMediaKind(item: GalleryItem): 'image' | 'video' {
  if (item.mediaKind === 'video' || item.albumId === 'alb-video') return 'video';
  if (item.image) {
    const cleaned = item.image.trim().toLowerCase().split('?')[0].split('#')[0];
    if (
      cleaned.startsWith('data:video/') ||
      cleaned.endsWith('.mp4') ||
      cleaned.endsWith('.webm') ||
      cleaned.endsWith('.mov') ||
      cleaned.endsWith('.m4v')
    ) {
      return 'video';
    }
  }
  return 'image';
}

export function resolveGalleryMediaAssets(item: GalleryItem): GalleryMediaAsset[] {
  if (Array.isArray(item.mediaItems) && item.mediaItems.length > 0) {
    const cleaned = item.mediaItems
      .filter((m) => m && typeof m.url === 'string' && m.url.trim().length > 0)
      .map((m) => {
        const lower = m.url.trim().toLowerCase().split('?')[0].split('#')[0];
        const isVid =
          m.mediaKind === 'video' ||
          lower.startsWith('data:video/') ||
          lower.endsWith('.mp4') ||
          lower.endsWith('.webm') ||
          lower.endsWith('.mov') ||
          lower.endsWith('.m4v');
        return {
          url: m.url,
          mediaKind: (isVid ? 'video' : 'image') as 'image' | 'video',
        };
      });
    if (cleaned.length > 0) return cleaned;
  }
  if (item.image && item.image.trim()) {
    return [{ url: item.image, mediaKind: resolveGalleryMediaKind(item) }];
  }
  return [];
}

let adminAuthToken: string | null = null;
const pendingSyncKeys = new Set<LogicalCmsKey>();
let syncTimer: number | null = null;
let cachedCmsTranslations: CmsTranslationsMap | null = null;
let translationsSyncedThisSession = false;

function invalidateTranslationsCache() {
  cachedCmsTranslations = null;
}

function readLocalMeta(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(LOCAL_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, number>;
      }
    }
  } catch {
    // Ignore
  }
  return {};
}

function writeLocalMeta(meta: Record<string, number>) {
  try {
    window.localStorage.setItem(LOCAL_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore
  }
}

async function pushKeysToServer(keysToPush: LogicalCmsKey[]): Promise<boolean> {
  if (!adminAuthToken || keysToPush.length === 0) return false;

  const payload: Record<string, unknown> = {};
  const meta: Record<string, number> = {};
  const localMeta = readLocalMeta();

  for (const logicalKey of keysToPush) {
    const storageKey = KEYS[logicalKey];
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) continue;
      payload[logicalKey] = JSON.parse(raw);
      meta[logicalKey] = localMeta[logicalKey] || Date.now();
    } catch {
      // Skip corrupted key
    }
  }

  if (Object.keys(payload).length === 0) return true;
  payload._meta = meta;

  try {
    const res = await fetch('/api/admin/cms', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminAuthToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      for (const k of keysToPush) pendingSyncKeys.add(k);
      window.dispatchEvent(new Event('pfd-cms-sync-error'));
      return false;
    }
    const serverResult = (await res.json().catch(() => null)) as { _meta?: Record<string, number> } | null;
    if (serverResult?._meta && typeof serverResult._meta === 'object') {
      writeLocalMeta({ ...readLocalMeta(), ...serverResult._meta });
    }
    window.dispatchEvent(new Event('pfd-cms-sync-ok'));
    return true;
  } catch {
    for (const k of keysToPush) pendingSyncKeys.add(k);
    window.dispatchEvent(new Event('pfd-cms-sync-error'));
    // Local changes stay preserved in localStorage
    return false;
  }
}

function scheduleServerSync(logicalKey: LogicalCmsKey) {
  pendingSyncKeys.add(logicalKey);
  if (!adminAuthToken) return;

  if (syncTimer) {
    window.clearTimeout(syncTimer);
  }
  syncTimer = window.setTimeout(() => {
    const batch = Array.from(pendingSyncKeys);
    pendingSyncKeys.clear();
    syncTimer = null;
    void pushKeysToServer(batch);
  }, 350);
}

function readArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to default dataset
  }
  return fallback;
}

function readObject<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Fallback to default dataset
  }
  return fallback;
}

function writeValue<T>(logicalKey: LogicalCmsKey, value: T): T {
  const storageKey = KEYS[logicalKey];
  if (logicalKey === 'cmsTranslations') {
    invalidateTranslationsCache();
  }
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
    const meta = readLocalMeta();
    meta[logicalKey] = Date.now();
    writeLocalMeta(meta);
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event('pfd-cms-updated'));
  scheduleServerSync(logicalKey);
  return value;
}

function removeKey<T>(key: string, fallback: T): T {
  if (key === KEYS.cmsTranslations) {
    invalidateTranslationsCache();
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
  window.dispatchEvent(new Event('pfd-cms-updated'));
  return fallback;
}

const SERVER_UPDATED_AT_KEY = 'pfd_cms_server_updated_at_v1';

let lastHydrateAt = 0;
let hydrateInFlight: Promise<void> | null = null;
let translationsHydrateInFlight: Promise<boolean> | null = null;
let bootstrapHydrated = false;

function readSavedServerUpdatedAt(): number {
  try {
    const raw = window.localStorage.getItem(SERVER_UPDATED_AT_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeSavedServerUpdatedAt(ts: number): void {
  if (!Number.isFinite(ts) || ts <= 0) return;
  try {
    window.localStorage.setItem(SERVER_UPDATED_AT_KEY, String(ts));
  } catch {
    // Ignore storage errors
  }
}

function applyEngagementMetricsOverlay(rawEng: unknown): boolean {
  if (!rawEng || typeof rawEng !== 'object') return false;
  const srvEng = rawEng as Partial<EngagementMetricsStore>;
  const localEng = readEngagementOverlay();
  const srvToday = srvEng.todayUpdates ?? {};
  const srvNews = srvEng.news ?? {};
  const srvGallery = srvEng.gallery ?? {};
  const hasTodayDiff = Object.entries(srvToday).some(([id, entry]) => {
    const cur = localEng.todayUpdates[id];
    return !cur || cur.likesCount !== entry.likesCount || cur.viewsCount !== entry.viewsCount;
  });
  const hasNewsDiff = Object.entries(srvNews).some(([id, entry]) => {
    const cur = localEng.news[id];
    return !cur || cur.likesCount !== entry.likesCount || cur.viewsCount !== entry.viewsCount;
  });
  const hasGalleryDiff = Object.entries(srvGallery).some(([id, entry]) => {
    const cur = localEng.gallery[id];
    return (
      !cur ||
      cur.likesCount !== entry.likesCount ||
      (cur.sharesCount ?? 0) !== (entry.sharesCount ?? 0) ||
      (cur.commentsCount ?? 0) !== (entry.commentsCount ?? 0)
    );
  });

  if (hasTodayDiff || hasNewsDiff || hasGalleryDiff) {
    writeEngagementOverlay({
      todayUpdates: { ...localEng.todayUpdates, ...srvToday },
      news: { ...localEng.news, ...srvNews },
      gallery: { ...localEng.gallery, ...srvGallery },
    });
    return true;
  }
  return false;
}

// Synchronously hydrate CMS keys embedded in the HTML response before React's first render
(function hydrateBootstrapSnapshot() {
  if (typeof window === 'undefined') return;
  try {
    const boot = (window as unknown as { __PFD_BOOTSTRAP_CMS__?: Record<string, unknown> })
      .__PFD_BOOTSTRAP_CMS__;
    if (!boot || typeof boot !== 'object') return;
    if (typeof boot._updatedAt === 'number' && boot._updatedAt > 0) {
      writeSavedServerUpdatedAt(boot._updatedAt);
    }
    const serverMeta =
      boot._meta && typeof boot._meta === 'object' && !Array.isArray(boot._meta)
        ? (boot._meta as Record<string, number>)
        : {};
    const localMeta = readLocalMeta();
    let changed = false;

    for (const logicalKey of Object.keys(KEYS) as LogicalCmsKey[]) {
      if (!(logicalKey in boot)) continue;
      const storageKey = KEYS[logicalKey];
      const hasLocal = window.localStorage.getItem(storageKey) !== null;
      const serverTs = typeof serverMeta[logicalKey] === 'number' ? serverMeta[logicalKey] : 0;
      const localTs = typeof localMeta[logicalKey] === 'number' ? localMeta[logicalKey] : 0;
      if (!hasLocal || (serverTs > 0 && serverTs !== localTs)) {
        window.localStorage.setItem(storageKey, JSON.stringify(boot[logicalKey]));
        if (logicalKey === 'cmsTranslations') {
          invalidateTranslationsCache();
        }
        localMeta[logicalKey] = serverTs || Date.now();
        changed = true;
      }
    }

    applyEngagementMetricsOverlay(boot.engagementMetrics);
    if (changed) {
      writeLocalMeta(localMeta);
    }
    bootstrapHydrated = true;
    lastHydrateAt = Date.now();
  } catch {
    // Ignore storage/bootstrap errors
  }
})();

export const cmsStore = {
  wasBootstrapped(): boolean {
    return bootstrapHydrated;
  },

  setAuthToken(token: string | null) {
    adminAuthToken = token;
    if (token) {
      void cmsStore.syncLocalToServer();
    }
  },

  async hydrateTranslations(options?: { force?: boolean }): Promise<boolean> {
    if (translationsHydrateInFlight) return translationsHydrateInFlight;
    const localMeta = readLocalMeta();
    let hasLocal = false;
    try {
      hasLocal =
        typeof window !== 'undefined' && window.localStorage.getItem(KEYS.cmsTranslations) !== null;
    } catch {
      hasLocal = false;
    }
    if (hasLocal && !options?.force && translationsSyncedThisSession && (localMeta.cmsTranslations || 0) > 0) {
      return true;
    }

    translationsHydrateInFlight = (async () => {
      try {
        const res = await fetch(
          options?.force ? '/api/cms/translations?fresh=1' : '/api/cms/translations',
          {
            cache: options?.force ? 'no-store' : 'no-cache',
            signal:
              typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
                ? AbortSignal.timeout(8000)
                : undefined,
          }
        );
        if (!res.ok) return false;
        const data = (await res.json()) as {
          _meta?: Record<string, number>;
          cmsTranslations?: CmsTranslationsMap;
        };
        if (!data || typeof data.cmsTranslations !== 'object') return false;
        window.localStorage.setItem(KEYS.cmsTranslations, JSON.stringify(data.cmsTranslations));
        invalidateTranslationsCache();
        translationsSyncedThisSession = true;
        const nextMeta = readLocalMeta();
        nextMeta.cmsTranslations =
          typeof data._meta?.cmsTranslations === 'number' && data._meta.cmsTranslations > 0
            ? data._meta.cmsTranslations
            : Date.now();
        writeLocalMeta(nextMeta);
        window.dispatchEvent(new Event('pfd-cms-updated'));
        return true;
      } catch {
        return false;
      } finally {
        translationsHydrateInFlight = null;
      }
    })();

    return translationsHydrateInFlight;
  },

  async hydrateFromServer(options?: { force?: boolean }): Promise<void> {
    const now = Date.now();
    if (!options?.force && now - lastHydrateAt < 8000) {
      return hydrateInFlight ?? Promise.resolve();
    }
    if (hydrateInFlight) return hydrateInFlight;

    hydrateInFlight = (async () => {
      try {
        lastHydrateAt = Date.now();
        const localMetaSnapshot = readLocalMeta();
        const needsFullPayload = !isThaiLanguageActive() || isAdminRouteActive();

        // Fast lightweight version precheck when local cache is already warm
        if (!options?.force) {
          const hasCoreLocal =
            window.localStorage.getItem(KEYS.siteSettings) !== null &&
            window.localStorage.getItem(KEYS.banners) !== null &&
            window.localStorage.getItem(KEYS.news) !== null &&
            Object.keys(localMetaSnapshot).length >= 5;
          const savedUpdatedAt = readSavedServerUpdatedAt();

          if (hasCoreLocal && savedUpdatedAt > 0) {
            try {
              const verRes = await fetch('/api/cms/version', {
                cache: 'no-cache',
                signal:
                  typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
                    ? AbortSignal.timeout(6000)
                    : undefined,
              });
              const verType = verRes.headers.get('content-type') || '';
              if (verRes.ok && verType.includes('application/json')) {
                const verData = (await verRes.json()) as {
                  _updatedAt?: number;
                  _meta?: Record<string, number>;
                };
                const srvUpdatedAt = typeof verData._updatedAt === 'number' ? verData._updatedAt : 0;
                const srvMeta =
                  verData._meta && typeof verData._meta === 'object' ? verData._meta : {};
                let metaMatches = srvUpdatedAt > 0 && srvUpdatedAt === savedUpdatedAt;
                if (metaMatches) {
                  for (const logicalKey of Object.keys(KEYS) as LogicalCmsKey[]) {
                    if (!needsFullPayload && logicalKey === 'cmsTranslations') continue;
                    const srvTs = typeof srvMeta[logicalKey] === 'number' ? srvMeta[logicalKey] : 0;
                    if (srvTs > 0) {
                      const hasLocal = window.localStorage.getItem(KEYS[logicalKey]) !== null;
                      const locTs =
                        typeof localMetaSnapshot[logicalKey] === 'number'
                          ? localMetaSnapshot[logicalKey]
                          : 0;
                      if (!hasLocal || srvTs !== locTs) {
                        metaMatches = false;
                        break;
                      }
                    }
                  }
                }
                if (metaMatches) {
                  return;
                }
              }
            } catch {
              // Fall through to full fetch or local cache
            }
          }
        }

        const cmsUrl = needsFullPayload
          ? options?.force
            ? '/api/cms?fresh=1'
            : '/api/cms'
          : options?.force
            ? '/api/cms?lite=1&fresh=1'
            : '/api/cms?lite=1';
        const res = await fetch(cmsUrl, {
          cache: options?.force ? 'no-store' : 'no-cache',
          signal:
            typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(20_000)
              : undefined,
        });
        if (!res.ok) return;
        const serverData = (await res.json()) as Record<string, unknown>;
        if (!serverData || typeof serverData !== 'object') return;
        if (typeof serverData._updatedAt === 'number' && serverData._updatedAt > 0) {
          writeSavedServerUpdatedAt(serverData._updatedAt);
        }

        const serverMeta =
          serverData._meta && typeof serverData._meta === 'object' && !Array.isArray(serverData._meta)
            ? (serverData._meta as Record<string, number>)
            : {};
        const localMeta = readLocalMeta();
        let didUpdate = false;

        for (const logicalKey of Object.keys(KEYS) as LogicalCmsKey[]) {
          if (!(logicalKey in serverData)) continue;
          if (pendingSyncKeys.has(logicalKey)) continue;
          const storageKey = KEYS[logicalKey];
          const hasLocal = window.localStorage.getItem(storageKey) !== null;
          const serverTs = typeof serverMeta[logicalKey] === 'number' ? serverMeta[logicalKey] : 0;
          const localTs = typeof localMeta[logicalKey] === 'number' ? localMeta[logicalKey] : 0;

          // Converge to authoritative server state whenever local is missing or server timestamp differs
          const shouldHydrate =
            !hasLocal ||
            (serverTs > 0 && serverTs !== localTs);

          if (shouldHydrate) {
            if (logicalKey === 'fanGalleryItems' && Array.isArray(serverData[logicalKey])) {
              const serverFan = serverData[logicalKey] as GalleryItem[];
              const localFan = readArray<GalleryItem>(KEYS.fanGalleryItems, []);
              const seenIds = new Set(serverFan.map((i) => i.id));
              const recentThreshold = Date.now() - 120_000;
              const pendingLocal = localFan.filter(
                (i) => !seenIds.has(i.id) && typeof i.uploadedAt === 'number' && i.uploadedAt >= recentThreshold
              );
              window.localStorage.setItem(storageKey, JSON.stringify([...pendingLocal, ...serverFan]));
            } else {
              window.localStorage.setItem(storageKey, JSON.stringify(serverData[logicalKey]));
            }
            if (logicalKey === 'cmsTranslations') {
              invalidateTranslationsCache();
            }
            localMeta[logicalKey] = serverTs || Date.now();
            didUpdate = true;
          }
        }

        if (serverData.engagementMetrics && typeof serverData.engagementMetrics === 'object') {
          const srvEng = serverData.engagementMetrics as Partial<EngagementMetricsStore>;
          const localEng = readEngagementOverlay();
          const srvToday = srvEng.todayUpdates ?? {};
          const srvNews = srvEng.news ?? {};
          const srvGallery = srvEng.gallery ?? {};
          const hasTodayDiff = Object.entries(srvToday).some(([id, entry]) => {
            const cur = localEng.todayUpdates[id];
            return !cur || cur.likesCount !== entry.likesCount || cur.viewsCount !== entry.viewsCount;
          });
          const hasNewsDiff = Object.entries(srvNews).some(([id, entry]) => {
            const cur = localEng.news[id];
            return !cur || cur.likesCount !== entry.likesCount || cur.viewsCount !== entry.viewsCount;
          });
          const hasGalleryDiff = Object.entries(srvGallery).some(([id, entry]) => {
            const cur = localEng.gallery[id];
            return (
              !cur ||
              cur.likesCount !== entry.likesCount ||
              (cur.sharesCount ?? 0) !== (entry.sharesCount ?? 0) ||
              (cur.commentsCount ?? 0) !== (entry.commentsCount ?? 0)
            );
          });

          if (hasTodayDiff || hasNewsDiff || hasGalleryDiff) {
            writeEngagementOverlay({
              todayUpdates: { ...localEng.todayUpdates, ...srvToday },
              news: { ...localEng.news, ...srvNews },
              gallery: { ...localEng.gallery, ...srvGallery },
            });
            didUpdate = true;
          }
        }

        if (didUpdate) {
          writeLocalMeta(localMeta);
          window.dispatchEvent(new Event('pfd-cms-updated'));
        }
      } catch {
        // Offline / dev cold boot fallback gracefully to localStorage
      } finally {
        hydrateInFlight = null;
      }
    })();

    return hydrateInFlight;
  },

  async syncLocalToServer(): Promise<void> {
    if (!adminAuthToken) return;
    try {
      const res = await fetch('/api/cms?fresh=1', { cache: 'no-store' });
      const serverData = res.ok
        ? ((await res.json()) as Record<string, unknown>)
        : {};
      const serverMeta =
        serverData._meta && typeof serverData._meta === 'object' && !Array.isArray(serverData._meta)
          ? (serverData._meta as Record<string, number>)
          : {};
      const localMeta = readLocalMeta();

      const keysToUpload: LogicalCmsKey[] = [];
      let didHydrateFromServer = false;

      for (const logicalKey of Object.keys(KEYS) as LogicalCmsKey[]) {
        const storageKey = KEYS[logicalKey];
        const hasLocal = window.localStorage.getItem(storageKey) !== null;
        const hasServer = logicalKey in serverData;
        const serverTs = typeof serverMeta[logicalKey] === 'number' ? serverMeta[logicalKey] : 0;
        const localTs = typeof localMeta[logicalKey] === 'number' ? localMeta[logicalKey] : 0;

        if (pendingSyncKeys.has(logicalKey) || (hasLocal && !hasServer)) {
          keysToUpload.push(logicalKey);
        } else if (hasServer && (!hasLocal || (serverTs > 0 && serverTs !== localTs))) {
          // Pull newer/different server state rather than clobbering cloud with stale browser cache
          window.localStorage.setItem(storageKey, JSON.stringify(serverData[logicalKey]));
          if (logicalKey === 'cmsTranslations') {
            invalidateTranslationsCache();
          }
          localMeta[logicalKey] = serverTs || Date.now();
          didHydrateFromServer = true;
        }
      }

      if (didHydrateFromServer) {
        writeLocalMeta(localMeta);
        window.dispatchEvent(new Event('pfd-cms-updated'));
      }

      pendingSyncKeys.clear();
      if (keysToUpload.length > 0) {
        await pushKeysToServer(keysToUpload);
      }
    } catch {
      // Ignore sync errors
    }
  },

  async flushServerSync(): Promise<boolean> {
    if (!adminAuthToken) return false;
    if (syncTimer) {
      window.clearTimeout(syncTimer);
      syncTimer = null;
    }
    const batch = Array.from(pendingSyncKeys);
    pendingSyncKeys.clear();
    if (batch.length === 0) return true;
    return await pushKeysToServer(batch);
  },

  // 1. Hero Banners
  getHeroBanners: () => readArray<HeroBannerItem>(KEYS.banners, defaultHeroBanners),
  saveHeroBanners: (items: HeroBannerItem[]) => writeValue('banners', items),
  resetHeroBanners: () => removeKey(KEYS.banners, defaultHeroBanners),

  // 2. TODAY UPDATE (merged with persisted likes & views)
  getTodayUpdates: () => {
    const list = readArray<TodayUpdateItem>(KEYS.todayUpdates, defaultTodayUpdates);
    const overlay = readEngagementOverlay().todayUpdates;
    return list.map((item) => {
      const m = overlay[item.id];
      return m
        ? { ...item, likesCount: m.likesCount, viewsCount: m.viewsCount }
        : item;
    });
  },
  saveTodayUpdates: (items: TodayUpdateItem[]) => writeValue('todayUpdates', items),
  resetTodayUpdates: () => removeKey(KEYS.todayUpdates, defaultTodayUpdates),

  // 3. DICE ROLL 3D Gimmick Picks
  getDicePicks: () => readArray<DiceRollPick>(KEYS.dicePicks, defaultDicePicks),
  saveDicePicks: (items: DiceRollPick[]) => writeValue('dicePicks', items),
  resetDicePicks: () => removeKey(KEYS.dicePicks, defaultDicePicks),

  // 4. News (merged with persisted likes & views)
  getNews: () => {
    const list = readArray<NewsItem>(KEYS.news, newsItems);
    const overlay = readEngagementOverlay().news;
    return list.map((item) => {
      const m = overlay[item.id];
      return {
        ...item,
        likesCount: m ? m.likesCount : item.likesCount ?? 0,
        viewsCount: m ? m.viewsCount : item.viewsCount ?? 0,
      };
    });
  },
  saveNews: (items: NewsItem[]) => writeValue('news', items),
  resetNews: () => removeKey(KEYS.news, newsItems),

  // Persisted Engagement Tracking (Likes, Shares & Views)
  getLikedIds(scope: 'today-update' | 'news' | 'gallery'): Record<string, boolean> {
    try {
      const raw = window.localStorage.getItem(LIKED_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, Record<string, boolean>>;
        return parsed[scope] ?? {};
      }
    } catch {
      // Ignore
    }
    return {};
  },
  toggleLikedLocal(scope: 'today-update' | 'news' | 'gallery', id: string): boolean {
    try {
      const raw = window.localStorage.getItem(LIKED_LOCAL_KEY);
      const parsed: Record<string, Record<string, boolean>> = raw ? JSON.parse(raw) : {};
      const nextLiked = !(parsed[scope]?.[id]);
      parsed[scope] = { ...(parsed[scope] ?? {}), [id]: nextLiked };
      window.localStorage.setItem(LIKED_LOCAL_KEY, JSON.stringify(parsed));
      return nextLiked;
    } catch {
      return true;
    }
  },
  setGalleryCommentCount(id: string, commentsCount: number): void {
    const overlay = readEngagementOverlay();
    const prev = overlay.gallery[id] ?? { likesCount: 0, viewsCount: 0, sharesCount: 0 };
    overlay.gallery[id] = {
      ...prev,
      commentsCount: Math.max(0, Math.floor(commentsCount)),
    };
    writeEngagementOverlay(overlay);
    window.dispatchEvent(new Event('pfd-cms-updated'));
  },
  async recordEngagement(params: {
    scope: 'today-update' | 'news' | 'gallery';
    id: string;
    action: 'like' | 'unlike' | 'view' | 'share';
    baselineLikes: number;
    baselineViews: number;
    baselineShares?: number;
    baselineComments?: number;
  }): Promise<void> {
    const {
      scope,
      id,
      action,
      baselineLikes,
      baselineViews,
      baselineShares = 0,
      baselineComments = 0,
    } = params;
    const scopeKey =
      scope === 'today-update' ? 'todayUpdates' : scope === 'news' ? 'news' : 'gallery';
    const overlay = readEngagementOverlay();
    const prev = overlay[scopeKey][id] ?? {
      likesCount: baselineLikes,
      viewsCount: baselineViews,
      sharesCount: baselineShares,
      commentsCount: baselineComments,
    };
    const optimistic: EngagementMetricEntry = {
      likesCount:
        action === 'like'
          ? prev.likesCount + 1
          : action === 'unlike'
            ? Math.max(0, prev.likesCount - 1)
            : prev.likesCount,
      viewsCount: action === 'view' ? prev.viewsCount + 1 : prev.viewsCount,
      sharesCount:
        action === 'share' ? (prev.sharesCount ?? baselineShares) + 1 : prev.sharesCount ?? baselineShares,
      commentsCount: prev.commentsCount ?? baselineComments,
    };
    overlay[scopeKey][id] = optimistic;
    writeEngagementOverlay(overlay);
    window.dispatchEvent(new Event('pfd-cms-updated'));

    try {
      const res = await fetch('/api/engagement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope,
          id,
          action,
          baselineLikes,
          baselineViews,
          baselineShares,
        }),
      });
      if (res.ok) {
        const serverRes = (await res.json()) as {
          likesCount?: number;
          viewsCount?: number;
          sharesCount?: number;
          commentsCount?: number;
        };
        if (typeof serverRes.likesCount === 'number' && typeof serverRes.viewsCount === 'number') {
          const refreshed = readEngagementOverlay();
          const currentLocal = refreshed[scopeKey][id];
          refreshed[scopeKey][id] = {
            likesCount: serverRes.likesCount,
            viewsCount: serverRes.viewsCount,
            sharesCount:
              typeof serverRes.sharesCount === 'number'
                ? serverRes.sharesCount
                : currentLocal?.sharesCount ?? baselineShares,
            commentsCount:
              typeof serverRes.commentsCount === 'number'
                ? serverRes.commentsCount
                : currentLocal?.commentsCount ?? baselineComments,
          };
          writeEngagementOverlay(refreshed);
          window.dispatchEvent(new Event('pfd-cms-updated'));
        }
      }
    } catch {
      // Optimistic local state stays intact
    }
  },

  // 5. Schedules (official & admin-managed schedule events only)
  getSchedules: () => readArray<ScheduleEvent>(KEYS.schedules, scheduleEvents),
  saveSchedules: (items: ScheduleEvent[]) => writeValue('schedules', items),
  resetSchedules: () => removeKey(KEYS.schedules, scheduleEvents),

  // 6. Works & Work Category Blocks
  getWorks: () =>
    readArray<WorkItem>(KEYS.works, workItems).filter(
      (item) => item.categorySlug === 'music' || item.categorySlug === 'albums'
    ),
  saveWorks: (items: WorkItem[]) => writeValue('works', items),
  resetWorks: () => removeKey(KEYS.works, workItems),

  getWorkCategoryBlocks: (): WorkCategoryBlock[] => {
    const saved = readArray<WorkCategoryBlock>(KEYS.workCategoryBlocks, workCategoryBlocks);
    return workCategoryBlocks.map((defBlock) => {
      const match = saved.find((s) => s.slug === defBlock.slug);
      return match
        ? {
            ...defBlock,
            coverImage: match.coverImage ?? defBlock.coverImage,
            images: match.images ?? defBlock.images,
          }
        : defBlock;
    });
  },
  saveWorkCategoryBlocks: (blocks: WorkCategoryBlock[]) =>
    writeValue('workCategoryBlocks', blocks),

  // 7. Gallery (merges fan uploads + admin/default gallery items)
  getFanGalleryItems: () => readArray<GalleryItem>(KEYS.fanGalleryItems, []),
  saveFanGalleryItems: (items: GalleryItem[]) => writeValue('fanGalleryItems', items),
  addFanGalleryItem: (item: GalleryItem) => {
    const existing = readArray<GalleryItem>(KEYS.fanGalleryItems, []);
    const next = [item, ...existing.filter((x) => x.id !== item.id)];
    try {
      window.localStorage.setItem(KEYS.fanGalleryItems, JSON.stringify(next));
      const meta = readLocalMeta();
      meta.fanGalleryItems = item.uploadedAt || Date.now();
      writeLocalMeta(meta);
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new Event('pfd-cms-updated'));
    return next;
  },
  removeFanGalleryItem: (id: string) => {
    const existingFan = readArray<GalleryItem>(KEYS.fanGalleryItems, []);
    const nextFan = existingFan.filter((x) => x.id !== id);
    const existingAdmin = readArray<GalleryItem>(KEYS.galleryItems, galleryItems);
    const nextAdmin = existingAdmin.filter((x) => x.id !== id);
    try {
      window.localStorage.setItem(KEYS.fanGalleryItems, JSON.stringify(nextFan));
      if (nextAdmin.length !== existingAdmin.length) {
        window.localStorage.setItem(KEYS.galleryItems, JSON.stringify(nextAdmin));
      }
      const meta = readLocalMeta();
      meta.fanGalleryItems = Date.now();
      writeLocalMeta(meta);
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new Event('pfd-cms-updated'));
    return nextFan;
  },
  async syncGalleryFromServer(): Promise<GalleryItem[]> {
    try {
      const res = await fetch('/api/gallery/items?fresh=1', { cache: 'no-store' });
      if (!res.ok) return cmsStore.getGalleryItems();
      const data = (await res.json()) as { items?: GalleryItem[] };
      if (Array.isArray(data.items)) {
        const localFan = readArray<GalleryItem>(KEYS.fanGalleryItems, []);
        const seen = new Set(data.items.map((i) => i.id));
        const recentThreshold = Date.now() - 120_000;
        const recentLocalOnly = localFan.filter(
          (i) => !seen.has(i.id) && typeof i.uploadedAt === 'number' && i.uploadedAt >= recentThreshold
        );
        const merged = [...recentLocalOnly, ...data.items];
        window.localStorage.setItem(KEYS.fanGalleryItems, JSON.stringify(merged));
        const meta = readLocalMeta();
        meta.fanGalleryItems = Date.now();
        writeLocalMeta(meta);
        window.dispatchEvent(new Event('pfd-cms-updated'));
      }
    } catch {
      // Keep local items if offline
    }
    return cmsStore.getGalleryItems();
  },
  getGalleryItems: (): GalleryItem[] => {
    const fanItems = readArray<GalleryItem>(KEYS.fanGalleryItems, []);
    const storedBase = readArray<GalleryItem>(KEYS.galleryItems, galleryItems).filter(
      (item) => item && !LEGACY_DEFAULT_GALLERY_IDS.has(item.id)
    );
    const galleryOverlay = readEngagementOverlay().gallery;
    const seen = new Set<string>();
    const combined: GalleryItem[] = [];
    for (const item of [...fanItems, ...storedBase]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        const mediaKind = resolveGalleryMediaKind(item);
        const cleanedTags = (item.tags || []).filter(
          (tag) => tag.trim().toLowerCase() !== '#sonraymusic'
        );
        const metric = galleryOverlay[item.id];
        combined.push({
          ...item,
          tags: cleanedTags.length > 0 ? cleanedTags : ['#DICE_SONRAY'],
          mediaKind,
          albumId: mediaKind === 'video' ? 'alb-video' : 'alb-image',
          albumTitle: mediaKind === 'video' ? 'Video' : 'Image',
          likesCount: metric ? metric.likesCount : item.likesCount ?? 0,
          sharesCount: metric ? metric.sharesCount ?? item.sharesCount ?? 0 : item.sharesCount ?? 0,
          commentsCount: metric ? metric.commentsCount ?? item.commentsCount ?? 0 : item.commentsCount ?? 0,
        });
      }
    }
    return combined;
  },
  saveGalleryItems: (items: GalleryItem[]) => {
    const fanItems = items.filter((i) => i.isFanUpload);
    const adminItems = items.filter((i) => !i.isFanUpload && !LEGACY_DEFAULT_GALLERY_IDS.has(i.id));
    writeValue('fanGalleryItems', fanItems);
    return writeValue('galleryItems', adminItems);
  },
  resetGalleryItems: () => removeKey(KEYS.galleryItems, galleryItems),
  getGalleryAlbums: (): GalleryAlbum[] => galleryAlbums,
  saveGalleryAlbums: (items: GalleryAlbum[]) => writeValue('galleryAlbums', items),

  // 8. Artists, Facts & DICE Category Blocks
  getArtists: () =>
    readArray<ArtistMember>(KEYS.artists, artistMembers).map((member) => {
      const tag = (member?.hashtag || '').trim();
      if (tag === '#OTTOsippavich' || member?.id === 'mem-otto' && !tag) {
        return { ...member, hashtag: '#OTTOsippavitch' };
      }
      if (tag === '#FRAMEthanannat' || tag === '#FRAMEthanapat' || (member?.id === 'mem-frame' && !tag)) {
        return { ...member, hashtag: '#FRAMEtanannat' };
      }
      return member;
    }),
  saveArtists: (items: ArtistMember[]) => writeValue('artists', items),
  resetArtists: () => removeKey(KEYS.artists, artistMembers),
  getArtistFacts: () =>
    readArray<{ label: string; value: string }>(KEYS.artistFacts, officialArtistFacts),
  saveArtistFacts: (items: { label: string; value: string }[]) =>
    writeValue('artistFacts', items),
  getDiceCategoryBlocks: (): DiceCategoryBlock[] => {
    const saved = readArray<DiceCategoryBlock>(KEYS.diceCategoryBlocks, defaultDiceCategoryBlocks);
    return defaultDiceCategoryBlocks.map((defBlock) => {
      const match = saved.find((s) => s.slug === defBlock.slug);
      return match
        ? {
            ...defBlock,
            coverImage: match.coverImage ?? defBlock.coverImage,
            images: match.images ?? defBlock.images,
          }
        : defBlock;
    });
  },
  saveDiceCategoryBlocks: (blocks: DiceCategoryBlock[]) =>
    writeValue('diceCategoryBlocks', blocks),

  // 9. Extensions (Chart / Live Count)
  getCharts: () => readArray<DiceChartEntry>(KEYS.charts, diceChartEntries),
  saveCharts: (items: DiceChartEntry[]) => writeValue('charts', items),
  resetCharts: () => removeKey(KEYS.charts, diceChartEntries),

  getLiveCounters: () => readArray<DiceLiveCounterItem>(KEYS.liveCounters, diceLiveCounters),
  saveLiveCounters: (items: DiceLiveCounterItem[]) => writeValue('liveCounters', items),
  resetLiveCounters: () => removeKey(KEYS.liveCounters, diceLiveCounters),

  // 10. Menus, Mega Menu Spotlights, Site Settings & Homepage Sections Visibility/Order
  getMenus: () => normalizeTopMenus(readArray<NavMenuItem>(KEYS.menus, navMenuItems)),
  saveMenus: (items: NavMenuItem[]) => writeValue('menus', normalizeTopMenus(items)),
  resetMenus: () => removeKey(KEYS.menus, navMenuItems),

  getSpotlights: () => readArray<MegaMenuSpotlight>(KEYS.spotlights, megaMenuSpotlights),
  saveSpotlights: (items: MegaMenuSpotlight[]) => writeValue('spotlights', items),
  resetSpotlights: () => removeKey(KEYS.spotlights, megaMenuSpotlights),

  getSiteSettings: (): SiteSettings => {
    const saved = readObject<SiteSettings>(KEYS.siteSettings, siteSettings);
    const savedSocial = Array.isArray(saved.socialLinks) ? saved.socialLinks : [];
    const isLegacyArtistOnlyLinks =
      savedSocial.length > 0 &&
      savedSocial.every((l) => {
        const h = (l?.handle || '').toLowerCase();
        return h.includes('dice.sonray') || h.includes('dice_sonray');
      });
    const rawLogo = (saved.websiteLogo || '').trim();
    const resolvedWebsiteLogo =
      !rawLogo ||
      rawLogo === LEGACY_BANNER_LOGO_BK ||
      rawLogo === LEGACY_BANNER_LOGO_WT
        ? siteSettings.websiteLogo
        : rawLogo;

    return {
      ...siteSettings,
      ...saved,
      websiteLogo: resolvedWebsiteLogo,
      socialLinks:
        savedSocial.length === 0 || isLegacyArtistOnlyLinks
          ? siteSettings.socialLinks
          : savedSocial,
      copyright: LOCKED_COPYRIGHT,
      aboutWebsite: {
        ...siteSettings.aboutWebsite!,
        ...(saved.aboutWebsite ?? {}),
        highlights: saved.aboutWebsite?.highlights ?? siteSettings.aboutWebsite!.highlights,
      },
      contactPage: {
        ...siteSettings.contactPage!,
        ...(saved.contactPage ?? {}),
        channels: saved.contactPage?.channels ?? siteSettings.contactPage!.channels,
      },
      maintenanceMode: {
        ...siteSettings.maintenanceMode!,
        ...(saved.maintenanceMode ?? {}),
      },
      pageOverrides:
        saved.pageOverrides && typeof saved.pageOverrides === 'object' && !Array.isArray(saved.pageOverrides)
          ? saved.pageOverrides
          : {},
      customBlocks: Array.isArray(saved.customBlocks) ? saved.customBlocks : [],
    };
  },
  saveSiteSettings: (settings: SiteSettings) =>
    writeValue('siteSettings', { ...settings, copyright: LOCKED_COPYRIGHT }),
  resetSiteSettings: () => removeKey(KEYS.siteSettings, siteSettings),

  getHomepageSections: (): HomepageSectionConfig[] => {
    const saved = readArray<HomepageSectionConfig>(KEYS.homepageSections, homepageSections);
    if (!Array.isArray(saved) || saved.length === 0) {
      return homepageSections;
    }
    const existingIds = new Set(saved.map((item) => item.id));
    const missing = homepageSections.filter((def) => !existingIds.has(def.id));
    if (missing.length === 0) {
      return saved;
    }

    const merged = [...saved];
    for (const item of missing) {
      if (item.id === 'little-galaxy') {
        const todayIdx = merged.findIndex((s) => s.id === 'today-update');
        if (todayIdx >= 0) {
          merged.splice(todayIdx + 1, 0, item);
          continue;
        }
      }
      merged.push(item);
    }
    return merged.map((sec, idx) => ({ ...sec, order: idx + 1 }));
  },
  saveHomepageSections: (sections: HomepageSectionConfig[]) =>
    writeValue('homepageSections', sections),
  resetHomepageSections: () => removeKey(KEYS.homepageSections, homepageSections),

  getPrizeGuideConfig: (): PrizeGuideConfig => {
    const saved = readObject<PrizeGuideConfig>(KEYS.prizeGuide, defaultPrizeGuideConfig);
    const rawDocLabel = (saved.documentaryButtonLabel || '').trim();
    const resolvedDocLabel =
      !rawDocLabel || rawDocLabel === 'สารคดีน้องไดซ์'
        ? defaultPrizeGuideConfig.documentaryButtonLabel
        : rawDocLabel;

    return {
      ...defaultPrizeGuideConfig,
      ...saved,
      documentaryButtonLabel: resolvedDocLabel,
      banners:
        Array.isArray(saved.banners) && saved.banners.length > 0
          ? saved.banners
          : defaultPrizeGuideConfig.banners,
      directory: {
        showDirectory: saved.directory?.showDirectory ?? defaultPrizeGuideConfig.directory!.showDirectory,
        groupSocials:
          saved.directory?.groupSocials && saved.directory.groupSocials.length > 0
            ? saved.directory.groupSocials
            : defaultPrizeGuideConfig.directory!.groupSocials,
        youtubeChannels:
          saved.directory?.youtubeChannels && saved.directory.youtubeChannels.length > 0
            ? saved.directory.youtubeChannels
            : defaultPrizeGuideConfig.directory!.youtubeChannels,
        streamingPlatforms:
          saved.directory?.streamingPlatforms && saved.directory.streamingPlatforms.length > 0
            ? saved.directory.streamingPlatforms
            : defaultPrizeGuideConfig.directory!.streamingPlatforms,
        sonrayEmails:
          saved.directory?.sonrayEmails && saved.directory.sonrayEmails.length > 0
            ? saved.directory.sonrayEmails
            : defaultPrizeGuideConfig.directory!.sonrayEmails,
      },
    };
  },
  savePrizeGuideConfig: (config: PrizeGuideConfig) => writeValue('prizeGuide', config),
  resetPrizeGuideConfig: () => removeKey(KEYS.prizeGuide, defaultPrizeGuideConfig),

  getFaqs: (): FaqItem[] => {
    const saved = readArray<FaqItem>(KEYS.faqs, defaultFaqs);
    return [...saved].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  },
  saveFaqs: (items: FaqItem[]) =>
    writeValue(
      'faqs',
      items.map((item, idx) => ({ ...item, order: idx + 1 }))
    ),
  resetFaqs: () => removeKey(KEYS.faqs, defaultFaqs),

  getSystemNotices: (): SystemNoticeItem[] =>
    readArray<SystemNoticeItem>(KEYS.systemNotices, defaultSystemNotices),
  saveSystemNotices: (items: SystemNoticeItem[]) => writeValue('systemNotices', items),
  resetSystemNotices: () => removeKey(KEYS.systemNotices, defaultSystemNotices),

  getChangelogEntries: (): ChangelogEntry[] =>
    readArray<ChangelogEntry>(KEYS.changelogEntries, defaultChangelogEntries),
  saveChangelogEntries: (items: ChangelogEntry[]) => writeValue('changelogEntries', items),
  resetChangelogEntries: () => removeKey(KEYS.changelogEntries, defaultChangelogEntries),

  getNotificationCenterConfig: (): NotificationCenterConfig => {
    const saved = readObject<Partial<NotificationCenterConfig>>(
      KEYS.notificationCenter,
      defaultNotificationCenterConfig
    );
    const clampMax = (v: unknown, fallback: number) => {
      const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
      return Math.max(0, Math.min(5, n));
    };
    return {
      ...defaultNotificationCenterConfig,
      ...saved,
      enabled:
        typeof saved.enabled === 'boolean'
          ? saved.enabled
          : defaultNotificationCenterConfig.enabled,
      headerTitle:
        typeof saved.headerTitle === 'string' && saved.headerTitle.trim()
          ? saved.headerTitle
          : defaultNotificationCenterConfig.headerTitle,
      headerTitleEn:
        typeof saved.headerTitleEn === 'string' && saved.headerTitleEn.trim()
          ? saved.headerTitleEn
          : defaultNotificationCenterConfig.headerTitleEn,
      showTodayUpdates:
        typeof saved.showTodayUpdates === 'boolean'
          ? saved.showTodayUpdates
          : defaultNotificationCenterConfig.showTodayUpdates,
      maxTodayUpdates: clampMax(
        saved.maxTodayUpdates,
        defaultNotificationCenterConfig.maxTodayUpdates
      ),
      showSchedules:
        typeof saved.showSchedules === 'boolean'
          ? saved.showSchedules
          : defaultNotificationCenterConfig.showSchedules,
      maxSchedules: clampMax(
        saved.maxSchedules,
        defaultNotificationCenterConfig.maxSchedules
      ),
      showNews:
        typeof saved.showNews === 'boolean'
          ? saved.showNews
          : defaultNotificationCenterConfig.showNews,
      maxNews: clampMax(saved.maxNews, defaultNotificationCenterConfig.maxNews),
      showSystemNotices:
        typeof saved.showSystemNotices === 'boolean'
          ? saved.showSystemNotices
          : defaultNotificationCenterConfig.showSystemNotices,
      maxSystemNotices: clampMax(
        saved.maxSystemNotices,
        defaultNotificationCenterConfig.maxSystemNotices
      ),
      excludedAutoIds: Array.isArray(saved.excludedAutoIds)
        ? saved.excludedAutoIds.filter((id): id is string => typeof id === 'string')
        : [],
      customItems: Array.isArray(saved.customItems)
        ? saved.customItems.filter((item) => Boolean(item && typeof item === 'object' && item.id))
        : [],
      autoOverrides:
        saved.autoOverrides &&
        typeof saved.autoOverrides === 'object' &&
        !Array.isArray(saved.autoOverrides)
          ? (saved.autoOverrides as NotificationCenterConfig['autoOverrides'])
          : {},
      lastUpdatedOverride:
        typeof saved.lastUpdatedOverride === 'string' ? saved.lastUpdatedOverride : '',
    };
  },
  saveNotificationCenterConfig: (config: NotificationCenterConfig) =>
    writeValue('notificationCenter', config),
  resetNotificationCenterConfig: () =>
    removeKey(KEYS.notificationCenter, defaultNotificationCenterConfig),

  getCmsTranslations: (): CmsTranslationsMap => {
    if (cachedCmsTranslations !== null) return cachedCmsTranslations;
    cachedCmsTranslations = readObject<CmsTranslationsMap>(KEYS.cmsTranslations, {});
    return cachedCmsTranslations;
  },
  saveCmsTranslations: (map: CmsTranslationsMap) =>
    writeValue('cmsTranslations', map),
  resetCmsTranslations: () => removeKey(KEYS.cmsTranslations, {}),

  isRealtimeConnected(): boolean {
    return realtimeSseConnected;
  },

  subscribeRealtimeSync(): () => void {
    let es: EventSource | null = null;
    let pollTimer: number | null = null;
    let startTimer: number | null = null;
    let sseOpenTimer: number | null = null;
    let loadListener: (() => void) | null = null;
    let lastKnownUpdatedAt = 0;
    let lastHeartbeatAt = 0;
    let consecutiveErrors = 0;
    let backendDisabled = false;
    let sseOpenAttempted = false;
    let sseDisabled = false;

    const triggerHydrate = () => {
      void cmsStore.hydrateFromServer({ force: true });
    };

    const clearSseOpenTimer = () => {
      if (sseOpenTimer !== null) {
        window.clearTimeout(sseOpenTimer);
        sseOpenTimer = null;
      }
    };

    const closeSse = () => {
      clearSseOpenTimer();
      realtimeSseConnected = false;
      try {
        es?.close();
      } catch {
        // Ignore
      }
      es = null;
      sseOpenAttempted = false;
    };

    const stopRealtime = () => {
      backendDisabled = true;
      closeSse();
      if (loadListener) {
        window.removeEventListener('load', loadListener);
        loadListener = null;
      }
      if (startTimer !== null) {
        window.clearTimeout(startTimer);
        startTimer = null;
      }
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', closeSse);
    };

    const openSseStream = () => {
      if (!isAdminRouteActive()) return;
      if (sseDisabled || sseOpenAttempted || es || backendDisabled || typeof EventSource === 'undefined') return;
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      sseOpenAttempted = true;
      try {
        es = new EventSource('/api/cms/stream');
        clearSseOpenTimer();
        // If a reverse proxy buffers SSE or hangs open without emitting 'open' within 5s,
        // close SSE cleanly and stay on lightweight version polling.
        sseOpenTimer = window.setTimeout(() => {
          sseOpenTimer = null;
          if (!realtimeSseConnected && !backendDisabled) {
            sseDisabled = true;
            closeSse();
          }
        }, 5000);
        es.addEventListener('open', () => {
          clearSseOpenTimer();
          consecutiveErrors = 0;
          realtimeSseConnected = true;
        });
        es.addEventListener('cms_updated', () => {
          clearSseOpenTimer();
          consecutiveErrors = 0;
          realtimeSseConnected = true;
          triggerHydrate();
        });
        es.onerror = () => {
          clearSseOpenTimer();
          realtimeSseConnected = false;
          consecutiveErrors += 1;
          if (consecutiveErrors >= 2) {
            sseDisabled = true;
            closeSse();
          }
        };
      } catch {
        closeSse();
      }
    };

    const checkVersionHeartbeat = async (forceCheck = false) => {
      if (document.visibilityState !== 'visible' || backendDisabled) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!forceCheck && realtimeSseConnected) return;
      const now = Date.now();
      if (!forceCheck && now - lastHeartbeatAt < 20_000) return;
      lastHeartbeatAt = now;
      try {
        const res = await fetch('/api/cms/version', {
          cache: 'no-cache',
          signal:
            typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(5000)
              : undefined,
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.status === 404 || !contentType.includes('application/json')) {
          stopRealtime();
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { _updatedAt?: number; updatedAt?: number };
        const ts = typeof data._updatedAt === 'number' ? data._updatedAt : data.updatedAt;
        if (typeof ts === 'number' && ts > lastKnownUpdatedAt) {
          if (lastKnownUpdatedAt > 0) {
            triggerHydrate();
          }
          lastKnownUpdatedAt = ts;
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const onVisibilityChange = () => {
      if (backendDisabled) return;
      if (document.visibilityState === 'hidden') {
        closeSse();
        return;
      }
      if (document.visibilityState === 'visible') {
        consecutiveErrors = 0;
        const wasConnected = realtimeSseConnected;
        openSseStream();
        if (!wasConnected) {
          void checkVersionHeartbeat(false);
        }
      }
    };

    const probeAndConnect = async () => {
      if (backendDisabled) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      try {
        const res = await fetch('/api/cms/version', {
          cache: 'no-cache',
          signal:
            typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
              ? AbortSignal.timeout(5000)
              : undefined,
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          stopRealtime();
          return;
        }
        const data = (await res.json()) as { _updatedAt?: number; updatedAt?: number };
        const ts = typeof data._updatedAt === 'number' ? data._updatedAt : data.updatedAt;
        if (typeof ts === 'number') {
          lastKnownUpdatedAt = ts;
          lastHeartbeatAt = Date.now();
        }
      } catch {
        stopRealtime();
        return;
      }

      if (backendDisabled) return;

      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('pagehide', closeSse);
      openSseStream();

      // Fallback polling only runs when SSE stream is unavailable/disconnected
      pollTimer = window.setInterval(() => {
        if (!realtimeSseConnected) {
          void checkVersionHeartbeat(false);
        }
      }, 45_000);
    };

    const scheduleAfterLoad = () => {
      if (backendDisabled) return;
      startTimer = window.setTimeout(() => {
        startTimer = null;
        void probeAndConnect();
      }, 1200);
    };

    if (document.readyState === 'complete') {
      scheduleAfterLoad();
    } else {
      loadListener = () => {
        loadListener = null;
        scheduleAfterLoad();
      };
      window.addEventListener('load', loadListener, { once: true });
    }

    return () => {
      stopRealtime();
    };
  },

  getLastUpdatedTimestamp(): number | null {
    const meta = readLocalMeta();
    let maxTs = 0;
    for (const val of Object.values(meta)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > maxTs) {
        maxTs = val;
      }
    }
    return maxTs > 0 ? maxTs : null;
  },

  // Reset entire CMS back to built-in defaults
  resetAll() {
    invalidateTranslationsCache();
    Object.values(KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
    window.dispatchEvent(new Event('pfd-cms-updated'));
  },
};

export function lookupCmsCustomTranslation(sourceText: string, lang: string): string | null {
  if (!sourceText || !lang || lang === 'th') return null;
  const trimmed = sourceText.trim();
  if (!trimmed) return null;
  const map = cmsStore.getCmsTranslations();
  const langMap = map?.[lang];
  if (!langMap || typeof langMap !== 'object') return null;
  const hit = langMap[trimmed];
  return typeof hit === 'string' && hit.trim() ? hit.trim() : null;
}
