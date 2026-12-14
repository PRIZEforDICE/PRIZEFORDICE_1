import type { Request } from 'express';
import { artistMembers, OFFICIAL_DICE_SOCIAL_LINKS } from './src/data/artists.ts';
import { defaultFaqs } from './src/data/faqs.ts';
import { FANSUB_MAINTENANCE_ENABLED } from './src/data/fansubDefaults.ts';
import { FEATURE_FLAGS } from './src/config/features.ts';
import { newsItems as defaultNewsItems } from './src/data/news.ts';
import { scheduleEvents as defaultSchedules } from './src/data/schedules.ts';
import { siteSettings as defaultSiteSettings } from './src/data/siteSettings.ts';
import { workItems as defaultWorkItems } from './src/data/works.ts';
import {
  buildNewsItemSeoMeta,
  buildScheduleItemSeoMeta,
  getRouteSeoMeta,
  PRIMARY_SITELINK_ITEMS,
  type RouteSeoMeta,
} from './src/utils/seoMeta.ts';

export const CANONICAL_PROD_ORIGIN = 'https://prizefordice.com';
export const DEFAULT_CONTACT_EMAIL = 'contact@prizefordice.com';

const STATIC_KNOWN_PATHS = new Set<string>([
  '/',
  '/about',
  '/contact',
  '/terms',
  '/terms-of-service',
  '/privacy',
  '/privacy-policy',
  '/disclaimer',
  '/copyright',
  '/copyright-policy',
  '/help',
  '/status',
  '/schedule',
  '/news',
  '/works',
  '/works/music',
  '/works/albums',
  '/dice',
  '/dice/members',
  '/dice/about',
  '/dice/information',
  '/dice/history',
  '/dice/meaning',
  '/dice/gallery',
  '/information',
  '/gallery',
  '/gallery/upload',
  '/prize-guide',
  '/fanbase',
  '/fanbases',
  '/roadmap',
  '/search',
  '/extension',
  '/extension/dice-chart',
  '/dice-live-count',
  '/extension/dice-live-count',
  '/dice-mv-counter',
  '/extension/dice-mv-counter',
  '/mv-counter',
  '/extension/fansub',
  '/letter-to-sonray',
  '/dicetube',
  '/little-galaxy',
  '/fansub',
  '/login',
  '/signup',
  '/forgot-password',
  '/dashboard',
  '/account',
  '/admin',
  '/admin/login',
]);

const SITEMAP_PATHS: { path: string; changefreq: string; priority: string }[] = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/schedule', changefreq: 'daily', priority: '0.95' },
  { path: '/news', changefreq: 'daily', priority: '0.95' },
  { path: '/dice', changefreq: 'weekly', priority: '0.9' },
  { path: '/dice/members', changefreq: 'monthly', priority: '0.9' },
  { path: '/dice/about', changefreq: 'monthly', priority: '0.8' },
  { path: '/dice/information', changefreq: 'monthly', priority: '0.8' },
  { path: '/works', changefreq: 'weekly', priority: '0.9' },
  { path: '/works/music', changefreq: 'weekly', priority: '0.8' },
  { path: '/works/albums', changefreq: 'monthly', priority: '0.8' },
  { path: '/gallery', changefreq: 'daily', priority: '0.85' },
  { path: '/prize-guide', changefreq: 'weekly', priority: '0.85' },
  { path: '/little-galaxy', changefreq: 'daily', priority: '0.85' },
  { path: '/about', changefreq: 'monthly', priority: '0.75' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
  { path: '/help', changefreq: 'monthly', priority: '0.7' },
  { path: '/status', changefreq: 'daily', priority: '0.5' },
  { path: '/extension', changefreq: 'weekly', priority: '0.65' },
  { path: '/extension/dice-chart', changefreq: 'weekly', priority: '0.6' },
  { path: '/extension/dice-live-count', changefreq: 'daily', priority: '0.75' },
  { path: '/fansub', changefreq: 'weekly', priority: '0.85' },
  { path: '/letter-to-sonray', changefreq: 'monthly', priority: '0.55' },
  { path: '/roadmap', changefreq: 'monthly', priority: '0.55' },
  { path: '/fanbase', changefreq: 'weekly', priority: '0.55' },
  { path: '/terms', changefreq: 'yearly', priority: '0.4' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.4' },
  { path: '/disclaimer', changefreq: 'yearly', priority: '0.45' },
  { path: '/copyright', changefreq: 'yearly', priority: '0.45' },
];

export function normalizeRoutePath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].trim() || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

interface CmsNewsSnapshot {
  id: string;
  slug: string;
  title: string;
  publishedAt: string;
  displayDate: string;
  description: string;
  content: string[];
  coverImage?: string;
  author: string;
  category: string;
  sourceUrl?: string;
  sourceName?: string;
  seoTitle?: string;
  seoDescription?: string;
}

interface CmsScheduleSnapshot {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime?: string;
  timeDisplay: string;
  timezone?: string;
  location: string;
  eventType: string;
  accessType: string;
  description: string;
  relatedArtist: string;
  posterImage?: string;
  status: string;
  seoTitle?: string;
  seoDescription?: string;
}

interface CmsContentSnapshot {
  websiteName: string;
  description: string;
  contactEmail: string;
  socialUrls: string[];
  members: {
    id: string;
    stageName: string;
    fullName: string;
    thaiName?: string;
    position: string;
    unit?: string;
    hashtag?: string;
    officialUrls: string[];
  }[];
  news: CmsNewsSnapshot[];
  schedules: CmsScheduleSnapshot[];
  works: {
    id: string;
    title: string;
    subtitle: string;
    categorySlug: string;
    releaseDate: string;
    description: string;
    externalUrl: string;
    thumbnail?: string;
  }[];
  faqs: {
    id: string;
    question: string;
    answer: string;
  }[];
}

export function extractCmsSnapshot(cmsState?: Record<string, unknown>): CmsContentSnapshot {
  const rawSettings =
    cmsState?.siteSettings && typeof cmsState.siteSettings === 'object' && !Array.isArray(cmsState.siteSettings)
      ? (cmsState.siteSettings as Record<string, unknown>)
      : {};

  const websiteName =
    typeof rawSettings.websiteName === 'string' && rawSettings.websiteName.trim()
      ? rawSettings.websiteName.trim()
      : defaultSiteSettings.websiteName;

  const description =
    typeof rawSettings.description === 'string' && rawSettings.description.trim()
      ? rawSettings.description.trim()
      : defaultSiteSettings.description;

  const contactEmail =
    typeof rawSettings.contactEmail === 'string' && rawSettings.contactEmail.trim()
      ? rawSettings.contactEmail.trim()
      : DEFAULT_CONTACT_EMAIL;

  const siteSocials = Array.isArray(rawSettings.socialLinks)
    ? (rawSettings.socialLinks as Array<Record<string, unknown>>)
        .map((s) => (typeof s?.url === 'string' ? s.url.trim() : ''))
        .filter((u) => /^https?:\/\//i.test(u))
    : defaultSiteSettings.socialLinks.map((s) => s.url);

  const diceOfficialSocials = OFFICIAL_DICE_SOCIAL_LINKS.map((s) => s.url);
  const socialUrls = Array.from(
    new Set([
      ...siteSocials,
      ...diceOfficialSocials,
      'https://www.youtube.com/@DICE.SONRAY',
      'https://www.youtube.com/@TADALabels',
    ])
  );

  const rawMembers = Array.isArray(cmsState?.artists)
    ? (cmsState?.artists as Array<Record<string, unknown>>)
    : Array.isArray(cmsState?.artistMembers)
    ? (cmsState?.artistMembers as Array<Record<string, unknown>>)
    : artistMembers;
  const members = rawMembers
    .filter((m) => m && typeof m === 'object' && typeof m.stageName === 'string')
    .slice(0, 12)
    .map((m) => ({
      id: String(m.id || ''),
      stageName: String(m.stageName),
      fullName: typeof m.fullName === 'string' ? m.fullName : '',
      thaiName: typeof m.thaiName === 'string' ? m.thaiName : undefined,
      position: typeof m.position === 'string' ? m.position : 'Member',
      unit: typeof m.unit === 'string' ? m.unit : undefined,
      hashtag: typeof m.hashtag === 'string' ? m.hashtag : undefined,
      officialUrls: Array.isArray(m.officialLinks)
        ? (m.officialLinks as Array<Record<string, unknown>>)
            .map((l) => (typeof l?.url === 'string' ? l.url.trim() : ''))
            .filter((u) => /^https?:\/\//i.test(u))
        : [],
    }));

  const rawNews = Array.isArray(cmsState?.news)
    ? (cmsState?.news as Array<Record<string, unknown>>)
    : defaultNewsItems;
  const news: CmsNewsSnapshot[] = rawNews
    .filter((n) => n && typeof n === 'object' && n.status !== 'draft' && typeof n.title === 'string')
    .slice(0, 60)
    .map((n) => ({
      id: String(n.id || ''),
      slug: typeof n.slug === 'string' && n.slug.trim() ? n.slug.trim() : String(n.id || ''),
      title: String(n.title),
      publishedAt: typeof n.publishedAt === 'string' ? n.publishedAt : '',
      displayDate: typeof n.displayDate === 'string' ? n.displayDate : '',
      description: typeof n.description === 'string' ? n.description : '',
      content: Array.isArray(n.content) ? n.content.map((c) => String(c)) : [],
      coverImage: typeof n.coverImage === 'string' && n.coverImage.trim() ? n.coverImage.trim() : undefined,
      author: typeof n.author === 'string' && n.author.trim() ? n.author.trim() : 'PRIZE FOR DICE',
      category: typeof n.category === 'string' ? n.category : 'News',
      sourceUrl: typeof n.sourceUrl === 'string' && n.sourceUrl.trim() ? n.sourceUrl.trim() : undefined,
      sourceName: typeof n.sourceName === 'string' && n.sourceName.trim() ? n.sourceName.trim() : undefined,
      seoTitle: typeof n.seoTitle === 'string' && n.seoTitle.trim() ? n.seoTitle.trim() : undefined,
      seoDescription:
        typeof n.seoDescription === 'string' && n.seoDescription.trim() ? n.seoDescription.trim() : undefined,
    }));

  const rawSchedules = Array.isArray(cmsState?.schedules)
    ? (cmsState?.schedules as Array<Record<string, unknown>>)
    : defaultSchedules;
  const schedules: CmsScheduleSnapshot[] = rawSchedules
    .filter((s) => s && typeof s === 'object' && typeof s.title === 'string')
    .slice(0, 120)
    .map((s) => ({
      id: String(s.id || ''),
      title: String(s.title),
      date: typeof s.date === 'string' ? s.date : '',
      startTime: typeof s.startTime === 'string' ? s.startTime : '',
      endTime: typeof s.endTime === 'string' ? s.endTime : undefined,
      timeDisplay: typeof s.timeDisplay === 'string' ? s.timeDisplay : '',
      timezone: typeof s.timezone === 'string' && s.timezone.trim() ? s.timezone.trim() : undefined,
      location: typeof s.location === 'string' ? s.location : '',
      eventType: typeof s.eventType === 'string' ? s.eventType : 'Onsite',
      accessType: typeof s.accessType === 'string' ? s.accessType : 'Open Event',
      description: typeof s.description === 'string' ? s.description : '',
      relatedArtist: typeof s.relatedArtist === 'string' ? s.relatedArtist : 'DICE',
      posterImage: typeof s.posterImage === 'string' && s.posterImage.trim() ? s.posterImage.trim() : undefined,
      status: typeof s.status === 'string' ? s.status : 'Confirmed',
      seoTitle: typeof s.seoTitle === 'string' && s.seoTitle.trim() ? s.seoTitle.trim() : undefined,
      seoDescription:
        typeof s.seoDescription === 'string' && s.seoDescription.trim() ? s.seoDescription.trim() : undefined,
    }));

  const rawWorks = Array.isArray(cmsState?.works)
    ? (cmsState?.works as Array<Record<string, unknown>>)
    : defaultWorkItems;
  const works = rawWorks
    .filter((w) => w && typeof w === 'object' && typeof w.title === 'string')
    .slice(0, 30)
    .map((w) => ({
      id: String(w.id || ''),
      title: String(w.title),
      subtitle: typeof w.subtitle === 'string' ? w.subtitle : '',
      categorySlug: typeof w.categorySlug === 'string' ? w.categorySlug : 'music',
      releaseDate: typeof w.releaseDate === 'string' ? w.releaseDate : '',
      description: typeof w.description === 'string' ? w.description : '',
      externalUrl: typeof w.externalUrl === 'string' ? w.externalUrl : '',
      thumbnail: typeof w.thumbnail === 'string' && w.thumbnail.trim() ? w.thumbnail.trim() : undefined,
    }));

  const rawFaqs = Array.isArray(cmsState?.faqs)
    ? (cmsState?.faqs as Array<Record<string, unknown>>)
    : (defaultFaqs as unknown as Array<Record<string, unknown>>);
  const faqs = rawFaqs
    .filter(
      (f) =>
        f &&
        typeof f === 'object' &&
        f.isVisible !== false &&
        typeof f.question === 'string' &&
        typeof f.answer === 'string'
    )
    .slice(0, 40)
    .map((f) => ({
      id: String(f.id || ''),
      question: String(f.question),
      answer: String(f.answer),
    }));

  return {
    websiteName,
    description,
    contactEmail,
    socialUrls,
    members:
      members.length > 0
        ? members
        : artistMembers.map((m) => ({
            id: m.id,
            stageName: m.stageName,
            fullName: m.fullName,
            thaiName: m.thaiName,
            position: m.position,
            unit: m.unit,
            hashtag: m.hashtag,
            officialUrls: m.officialLinks.map((l) => l.url),
          })),
    news,
    schedules,
    works,
    faqs,
  };
}

function safeDecodeSegment(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

export function findNewsByRoutePath(pathname: string, snap: CmsContentSnapshot): CmsNewsSnapshot | null {
  if (!pathname.startsWith('/news/')) return null;
  const rawSeg = pathname.slice('/news/'.length).trim();
  if (!rawSeg || rawSeg.includes('/')) return null;
  const decoded = safeDecodeSegment(rawSeg);
  return snap.news.find((n) => n.slug === decoded || n.id === decoded || n.slug === rawSeg || n.id === rawSeg) || null;
}

export function findScheduleByRoutePath(pathname: string, snap: CmsContentSnapshot): CmsScheduleSnapshot | null {
  if (!pathname.startsWith('/schedule/')) return null;
  const rawSeg = pathname.slice('/schedule/'.length).trim();
  if (!rawSeg || rawSeg.includes('/')) return null;
  const decoded = safeDecodeSegment(rawSeg);
  return snap.schedules.find((s) => s.id === decoded || s.id === rawSeg) || null;
}

export function isKnownSpaRoute(rawPath: string, cmsState?: Record<string, unknown>): boolean {
  const pathname = normalizeRoutePath(rawPath);
  if (STATIC_KNOWN_PATHS.has(pathname)) return true;
  if (pathname.startsWith('/gallery/uploader/') && pathname.length > '/gallery/uploader/'.length) {
    return true;
  }
  if (pathname.startsWith('/little-galaxy/') && pathname.length > '/little-galaxy/'.length) {
    return true;
  }
  if (pathname.startsWith('/extension/dice-chart/') && pathname.length > '/extension/dice-chart/'.length) {
    return true;
  }
  if (pathname.startsWith('/extension/fansub/') && pathname.length > '/extension/fansub/'.length) {
    return true;
  }
  if (pathname.startsWith('/fansub/') && pathname.length > '/fansub/'.length) {
    return true;
  }
  if (pathname.startsWith('/admin/') && pathname.length > '/admin/'.length) {
    return true;
  }
  if (pathname.startsWith('/news/') || pathname.startsWith('/schedule/')) {
    const snap = extractCmsSnapshot(cmsState);
    if (pathname.startsWith('/news/')) return Boolean(findNewsByRoutePath(pathname, snap));
    if (pathname.startsWith('/schedule/')) return Boolean(findScheduleByRoutePath(pathname, snap));
  }
  return false;
}

export function isStaticFileLikePath(rawPath: string): boolean {
  const pathname = normalizeRoutePath(rawPath);
  if (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/uploads/') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/__') ||
    pathname.startsWith('/node_modules/')
  ) {
    return true;
  }
  const lastSeg = pathname.split('/').pop() || '';
  return /\.[a-z0-9]{1,15}$/i.test(lastSeg);
}

export function resolveSiteOrigin(req?: Request): string {
  const envOrigin = (process.env.APP_URL || process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (req) {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const hostLower = rawHost.toLowerCase();
    if (hostLower.includes('prizefordice.com')) {
      return CANONICAL_PROD_ORIGIN;
    }
    if (rawHost) {
      const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
      const proto = protoHeader || req.protocol || 'http';
      return `${proto}://${rawHost}`;
    }
  }
  if (envOrigin && /^https?:\/\//i.test(envOrigin)) {
    return envOrigin;
  }
  return CANONICAL_PROD_ORIGIN;
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonLdStringify(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function acceptsMarkdown(req: Request): boolean {
  const accept = String(req.headers['accept'] || '').toLowerCase();
  if (!accept || !accept.includes('text/markdown')) return false;
  if (!accept.includes('text/html')) return true;

  let mdQ = 0;
  let htmlQ = 0;
  for (const rawPart of accept.split(',')) {
    const part = rawPart.trim();
    const [mediaType, ...params] = part.split(';').map((s) => s.trim());
    let q = 1.0;
    for (const param of params) {
      const m = param.match(/^q=([0-9.]+)$/);
      if (m) {
        const parsed = Number(m[1]);
        if (!Number.isNaN(parsed)) q = parsed;
      }
    }
    if (mediaType === 'text/markdown') mdQ = Math.max(mdQ, q);
    if (mediaType === 'text/html' || mediaType === 'application/xhtml+xml') htmlQ = Math.max(htmlQ, q);
  }
  return mdQ > 0 && mdQ >= htmlQ;
}

function isVideoExt(url: string): boolean {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.m4v');
}

function resolvePublicAbsoluteImageUrl(origin: string, candidate?: string | null): string {
  const fallback = `${origin}/pwa-512x512.png`;
  const raw = typeof candidate === 'string' ? candidate.trim() : '';
  if (!raw || raw.startsWith('data:') || isVideoExt(raw)) return fallback;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${origin}${raw}`;
  return fallback;
}

function toScheduleStartIso(dateStr: string, startTimeStr?: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const hm = (startTimeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!hm) return dateStr;
  const hh = hm[1].padStart(2, '0');
  const mm = hm[2];
  return `${dateStr}T${hh}:${mm}:00+07:00`;
}

function mapEventStatusSchema(status: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'cancelled') return 'https://schema.org/EventCancelled';
  if (s === 'postponed') return 'https://schema.org/EventPostponed';
  return 'https://schema.org/EventScheduled';
}

export function getRouteMeta(
  pathname: string,
  isNotFound = false,
  cmsState?: Record<string, unknown>
): RouteSeoMeta {
  if (!isNotFound && (pathname.startsWith('/news/') || pathname.startsWith('/schedule/'))) {
    const snap = extractCmsSnapshot(cmsState);
    if (pathname.startsWith('/news/')) {
      const item = findNewsByRoutePath(pathname, snap);
      if (item) return buildNewsItemSeoMeta(item);
    }
    if (pathname.startsWith('/schedule/')) {
      const ev = findScheduleByRoutePath(pathname, snap);
      if (ev) return buildScheduleItemSeoMeta(ev);
    }
  }
  return getRouteSeoMeta(pathname, isNotFound);
}

const HELP_FAQ_SCHEMA_ITEMS = [
  {
    q: 'PRIZE FOR DICE (prizefordice.com) คือเว็บไซต์อะไร?',
    a: 'PRIZE FOR DICE เป็นเว็บไซต์แฟนคลับอิสระที่จัดทำขึ้นโดยแฟนคลับเพื่อรวบรวมข่าวสาร ตารางงาน #DICESCHEDULE ผลงานเพลง คลังภาพ และประวัติสมาชิกวง DICE (SONRAY MUSIC) ทั้ง 10 คน ไม่ใช่เว็บไซต์ทางการของค่ายเพลง',
  },
  {
    q: 'สามารถดูตารางงานวง DICE (#DICESCHEDULE) และบันทึกลงปฏิทินมือถือได้อย่างไร?',
    a: 'สามารถเปิดหน้า /schedule เพื่อดูปฏิทินตารางงาน DICE แบบรายเดือน กรองงานแบบ Online / Onsite และกดบันทึกกำหนดการลง Google Calendar หรือไฟล์ .ics ได้โดยตรง',
  },
  {
    q: 'สมาชิกวง DICE ค่าย SONRAY MUSIC มีทั้งหมดกี่คน?',
    a: 'วง DICE มีสมาชิกทั้งหมด 10 คน ได้แก่ MIN (มิน), ALEX (อเล็กซ์), JAY (เจย์), APO (อาโป), JISANG (จีซัง), OBO (โอโบ), CHEESE (ชีส), MADDOC (แมดดอค), OTTO (อ๊อตโต้) และ FRAME (เฟรม)',
  },
  {
    q: 'วิธีติดตั้งเว็บไซต์ PRIZE FOR DICE เป็นแอปบน iPhone, Android และคอมพิวเตอร์',
    a: 'บน iPhone ให้เปิดผ่าน Safari แล้วกดปุ่มแชร์ด้านล่าง เลือก เพิ่มลงในหน้าจอโฮม ส่วน Android (Chrome) สามารถกดติดตั้งแอปจากเมนูมุมขวาบนได้ทันที',
  },
];

export function buildStructuredDataGraph(
  origin: string,
  pathname: string,
  cmsState?: Record<string, unknown>,
  isNotFound = false
) {
  const snap = extractCmsSnapshot(cmsState);
  const meta = getRouteMeta(pathname, isNotFound, cmsState);
  const canonicalUrl = `${origin}${meta.canonicalPath}`;
  const logoUrl = `${origin}/favicon-192x192.png`;

  const breadcrumbItems: Array<{ '@type': 'ListItem'; position: number; name: string; item: string }> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'PRIZE FOR DICE',
      item: `${origin}/`,
    },
  ];
  if (meta.parentPath && meta.parentPath !== '/') {
    const parentMeta = getRouteSeoMeta(meta.parentPath, false);
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: parentMeta.breadcrumbLabel,
      item: `${origin}${parentMeta.canonicalPath}`,
    });
  }
  if (meta.canonicalPath !== '/' && !isNotFound) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: breadcrumbItems.length + 1,
      name: meta.breadcrumbLabel,
      item: canonicalUrl,
    });
  }

  const hasBreadcrumbs = !isNotFound && !meta.noIndex && meta.canonicalPath !== '/';
  const matchedNews = !isNotFound ? findNewsByRoutePath(pathname, snap) : null;
  const matchedSchedule = !isNotFound ? findScheduleByRoutePath(pathname, snap) : null;

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: snap.websiteName,
      alternateName: ['PRIZEFORDICE', 'prizefordice.com'],
      url: `${origin}/`,
      logo: {
        '@type': 'ImageObject',
        url: logoUrl,
        width: 192,
        height: 192,
      },
      description:
        'Independent fan-operated website dedicated to sharing DICE (SONRAY MUSIC) news, schedules (#DICESCHEDULE), discography, member profiles, and fan gallery.',
      email: snap.contactEmail,
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: snap.contactEmail,
          url: `${origin}/contact`,
          availableLanguage: ['Thai', 'English'],
        },
      ],
      sameAs: snap.socialUrls,
    },
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: `${origin}/`,
      name: snap.websiteName,
      alternateName: ['PRIZEFORDICE', 'prizefordice.com'],
      description: snap.description,
      inLanguage: ['th', 'en'],
      publisher: {
        '@id': `${origin}/#organization`,
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'MusicGroup',
      '@id': `${origin}/#musicgroup`,
      name: 'DICE',
      alternateName: ['DICE (SONRAY MUSIC)', 'วง DICE', 'วงไดซ์', 'ไดซ์'],
      description:
        '10-member T-Pop boy group under SONRAY MUSIC (TADA Entertainment), formed from 789 SURVIVAL and debuted on March 19, 2024 with digital single Mona Lisa.',
      genre: ['T-Pop', 'Pop', 'Dance', 'R&B'],
      foundingDate: '2024-03-19',
      url: `${origin}/dice`,
      recordLabel: {
        '@type': 'Organization',
        name: 'SONRAY MUSIC',
      },
      sameAs: [
        ...OFFICIAL_DICE_SOCIAL_LINKS.map((s) => s.url),
        'https://www.youtube.com/@DICE.SONRAY',
        'https://www.youtube.com/@TADALabels',
      ],
      member: snap.members.map((m) => ({
        '@type': 'Person',
        name: m.fullName || m.stageName,
        alternateName: m.thaiName ? [m.stageName, m.thaiName] : m.stageName,
        jobTitle: m.position,
        ...(m.officialUrls.length > 0 ? { sameAs: m.officialUrls } : {}),
      })),
    },
    {
      '@type': matchedNews ? 'WebPage' : meta.pageType,
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: meta.title,
      description: meta.description,
      inLanguage: 'th',
      isPartOf: {
        '@id': `${origin}/#website`,
      },
      about: {
        '@id': `${origin}/#musicgroup`,
      },
      publisher: {
        '@id': `${origin}/#organization`,
      },
      ...(hasBreadcrumbs ? { breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` } } : {}),
    },
  ];

  if (hasBreadcrumbs) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: breadcrumbItems,
    });
  }

  if (meta.canonicalPath === '/') {
    graph.push({
      '@type': 'ItemList',
      '@id': `${origin}/#sitenav`,
      name: 'PRIZE FOR DICE Primary Navigation',
      itemListElement: PRIMARY_SITELINK_ITEMS.map((item, idx) => ({
        '@type': 'SiteNavigationElement',
        position: idx + 1,
        name: item.schemaName,
        description: item.description,
        url: `${origin}${item.path}`,
      })),
    });
  }

  if (matchedNews) {
    graph.push({
      '@type': 'NewsArticle',
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: `${canonicalUrl}#webpage`,
      headline: matchedNews.title,
      description: matchedNews.seoDescription || matchedNews.description || matchedNews.title,
      datePublished: matchedNews.publishedAt || undefined,
      inLanguage: 'th',
      image: [resolvePublicAbsoluteImageUrl(origin, matchedNews.coverImage)],
      author: {
        '@type': 'Organization',
        name: matchedNews.author || snap.websiteName,
      },
      publisher: {
        '@id': `${origin}/#organization`,
      },
      about: {
        '@id': `${origin}/#musicgroup`,
      },
    });
  } else if (meta.canonicalPath === '/news' && snap.news.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${origin}/news#itemlist`,
      name: 'ข่าวสารวง DICE ล่าสุด',
      itemListElement: snap.news.slice(0, 15).map((n, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'NewsArticle',
          headline: n.title,
          description: n.seoDescription || n.description || n.title,
          datePublished: n.publishedAt || undefined,
          url: `${origin}/news/${encodeURIComponent(n.slug || n.id)}`,
          image: resolvePublicAbsoluteImageUrl(origin, n.coverImage),
          publisher: { '@id': `${origin}/#organization` },
        },
      })),
    });
  }

  if (matchedSchedule) {
    const isOnline = matchedSchedule.eventType.toLowerCase() === 'online' || matchedSchedule.eventType.toLowerCase() === 'broadcast';
    graph.push({
      '@type': 'MusicEvent',
      '@id': `${canonicalUrl}#event`,
      name: matchedSchedule.title,
      description: matchedSchedule.seoDescription || matchedSchedule.description || matchedSchedule.title,
      startDate: toScheduleStartIso(matchedSchedule.date, matchedSchedule.startTime),
      eventStatus: mapEventStatusSchema(matchedSchedule.status),
      eventAttendanceMode: isOnline
        ? 'https://schema.org/OnlineEventAttendanceMode'
        : 'https://schema.org/OfflineEventAttendanceMode',
      location: isOnline
        ? {
            '@type': 'VirtualLocation',
            name: matchedSchedule.location || 'Online Broadcast',
          }
        : {
            '@type': 'Place',
            name: matchedSchedule.location && matchedSchedule.location !== '-' ? matchedSchedule.location : 'TBA',
          },
      image: resolvePublicAbsoluteImageUrl(origin, matchedSchedule.posterImage),
      performer: { '@id': `${origin}/#musicgroup` },
      organizer: {
        '@type': 'Organization',
        name: 'SONRAY MUSIC',
      },
      url: canonicalUrl,
    });
  } else if (meta.canonicalPath === '/schedule' && snap.schedules.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${origin}/schedule#itemlist`,
      name: 'ตารางงานวง DICE (#DICESCHEDULE)',
      itemListElement: snap.schedules.slice(0, 15).map((s, idx) => {
        const isOnline = s.eventType.toLowerCase() === 'online' || s.eventType.toLowerCase() === 'broadcast';
        return {
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'MusicEvent',
            name: s.title,
            startDate: toScheduleStartIso(s.date, s.startTime),
            eventStatus: mapEventStatusSchema(s.status),
            eventAttendanceMode: isOnline
              ? 'https://schema.org/OnlineEventAttendanceMode'
              : 'https://schema.org/OfflineEventAttendanceMode',
            location: isOnline
              ? { '@type': 'VirtualLocation', name: s.location || 'Online' }
              : { '@type': 'Place', name: s.location && s.location !== '-' ? s.location : 'TBA' },
            performer: { '@id': `${origin}/#musicgroup` },
            url: `${origin}/schedule/${encodeURIComponent(s.id)}`,
          },
        };
      }),
    });
  }

  if (meta.canonicalPath === '/works' || meta.canonicalPath === '/works/music' || meta.canonicalPath === '/works/albums') {
    const filteredWorks =
      meta.canonicalPath === '/works/music'
        ? snap.works.filter((w) => w.categorySlug === 'music')
        : meta.canonicalPath === '/works/albums'
        ? snap.works.filter((w) => w.categorySlug === 'albums')
        : snap.works;
    if (filteredWorks.length > 0) {
      graph.push({
        '@type': 'ItemList',
        '@id': `${canonicalUrl}#works`,
        name: 'ผลงานเพลงและอัลบั้มของ DICE (SONRAY MUSIC)',
        itemListElement: filteredWorks.slice(0, 20).map((w, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': w.categorySlug === 'albums' ? 'MusicAlbum' : 'MusicRecording',
            name: w.title,
            description: w.description || w.subtitle,
            datePublished: w.releaseDate || undefined,
            byArtist: { '@id': `${origin}/#musicgroup` },
            ...(w.externalUrl ? { url: w.externalUrl } : {}),
          },
        })),
      });
    }
  }

  if (meta.canonicalPath === '/dice/members') {
    graph.push({
      '@type': 'ItemList',
      '@id': `${origin}/dice/members#members`,
      name: 'DICE 10 Members (SONRAY MUSIC)',
      itemListElement: snap.members.map((m, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Person',
          name: m.fullName || m.stageName,
          alternateName: m.thaiName ? [m.stageName, m.thaiName] : m.stageName,
          jobTitle: m.position,
          memberOf: { '@id': `${origin}/#musicgroup` },
          ...(m.officialUrls.length > 0 ? { sameAs: m.officialUrls } : {}),
        },
      })),
    });
  }

  if (meta.canonicalPath === '/help') {
    const faqSchemaItems =
      snap.faqs.length > 0
        ? snap.faqs.map((f) => ({ q: f.question, a: f.answer }))
        : HELP_FAQ_SCHEMA_ITEMS;
    graph.push({
      '@type': 'FAQPage',
      '@id': `${origin}/help#faq`,
      mainEntity: faqSchemaItems.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildLinkHeader(origin: string, rawPath: string): string {
  const pathname = normalizeRoutePath(rawPath);
  return [
    `<${origin}/llms.txt>; rel="alternate"; type="text/plain"; title="LLMs.txt"`,
    `<${origin}${pathname}>; rel="alternate"; type="text/markdown"; title="Markdown version"`,
    `<${origin}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
  ].join(', ');
}

export function buildRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /api/media/',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'Content-Signal: search=yes, ai-train=no',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(origin: string, cmsState?: Record<string, unknown>): string {
  const snap = extractCmsSnapshot(cmsState);
  const updatedMs = typeof cmsState?._updatedAt === 'number' && cmsState._updatedAt > 0 ? cmsState._updatedAt : Date.now();
  const defaultLastmod = new Date(updatedMs).toISOString().slice(0, 10);

  const entries: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = SITEMAP_PATHS
    .filter(
      (entry) =>
        !(FANSUB_MAINTENANCE_ENABLED && entry.path === '/fansub') &&
        !(!FEATURE_FLAGS.galleryEnabled && entry.path === '/gallery') &&
        !(!FEATURE_FLAGS.littleGalaxyEnabled && entry.path === '/little-galaxy')
    )
    .map(
      (entry) => ({
        loc: `${origin}${entry.path}`,
        lastmod: defaultLastmod,
        changefreq: entry.changefreq,
        priority: entry.priority,
      })
    );

  for (const item of snap.news) {
    const slugOrId = (item.slug || item.id).trim();
    if (!slugOrId) continue;
    const itemMod = /^\d{4}-\d{2}-\d{2}/.test(item.publishedAt)
      ? item.publishedAt.slice(0, 10)
      : defaultLastmod;
    entries.push({
      loc: `${origin}/news/${encodeURIComponent(slugOrId)}`,
      lastmod: itemMod,
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  for (const ev of snap.schedules) {
    if (!ev.id) continue;
    entries.push({
      loc: `${origin}/schedule/${encodeURIComponent(ev.id)}`,
      lastmod: defaultLastmod,
      changefreq: 'weekly',
      priority: '0.75',
    });
  }

  const seenLocs = new Set<string>();
  const urlNodes = entries
    .filter((entry) => {
      if (seenLocs.has(entry.loc)) return false;
      seenLocs.add(entry.loc);
      return true;
    })
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeHtml(entry.loc)}</loc>\n    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;
}

export function buildLlmsTxt(origin: string, cmsState?: Record<string, unknown>): string {
  const snap = extractCmsSnapshot(cmsState);
  return [
    `# ${snap.websiteName}`,
    '',
    `> Independent fan-operated information platform for T-Pop boy group DICE (SONRAY MUSIC), providing live #DICESCHEDULE updates, complete discography and studio albums, news, high-resolution fan gallery, and profiles for all 10 DICE members.`,
    '',
    `Contact: ${snap.contactEmail}`,
    '',
    '## Main Sections',
    `- [Home](${origin}/): Platform overview, TODAY UPDATE highlights, interactive 3D Dice Roll stage, schedule, news, works, and artist overview`,
    `- [DICE Artist Hub](${origin}/dice): Complete overview of DICE, unit concepts (DICEBLUE / DICERED), and fandom PRIZE`,
    `- [All 10 DICE Members](${origin}/dice/members): Detailed profiles of MIN, ALEX, JAY, APO, JISANG, OBO, CHEESE, MADDOC, OTTO, and FRAME`,
    `- [Schedule (#DICESCHEDULE)](${origin}/schedule): Calendar of upcoming open events, closed events, and broadcasts`,
    `- [News & Announcements](${origin}/news): Latest news, recaps, and event announcements`,
    `- [Music & Discography](${origin}/works): Complete catalog of singles, POSSIBILITIES (1st Studio Album), and unit releases`,
    ...(FEATURE_FLAGS.galleryEnabled
      ? [`- [Fan Gallery](${origin}/gallery): Photo and video gallery curated with PRIZE fandom`]
      : []),
    ...(FEATURE_FLAGS.littleGalaxyEnabled
      ? [
          `- [A Little Galaxy for DICE](${origin}/little-galaxy): Standalone interactive galaxy where fans leave heartfelt star messages for the 10 DICE members`,
        ]
      : []),
    `- [P'PRIZE Guide](${origin}/prize-guide): Starter guide and official SONRAY MUSIC / DICE links`,
    '',
    '## Organization, Support & Legal',
    `- [About Website](${origin}/about): About prizefordice.com and platform mission`,
    `- [Contact](${origin}/contact): Contact channels and support email (${snap.contactEmail})`,
    `- [Help & FAQ](${origin}/help): Usage guide and frequently asked questions`,
    `- [System Status](${origin}/status): Live service availability and content summary`,
    `- [Terms of Service](${origin}/terms): Platform terms of use`,
    `- [Privacy Policy](${origin}/privacy): Data handling and privacy policy`,
    `- [Disclaimer](${origin}/disclaimer): Independent fan-site status, copyright notice, and limitations`,
    '',
    '## Machine-Readable Endpoints',
    `- [Sitemap](${origin}/sitemap.xml): XML sitemap of all indexable routes`,
    `- [Robots Policy](${origin}/robots.txt): Crawler rules and Content-Signal directives`,
    `- [MCP Server Card](${origin}/.well-known/mcp/server-card.json): Model Context Protocol SEP-1649 capability manifest`,
    '',
  ].join('\n');
}

export function buildMcpServerCard(origin: string) {
  return {
    name: 'prizefordice-mcp',
    title: 'PRIZE FOR DICE Knowledge Server',
    version: '1.0.0',
    description:
      'Read-only Model Context Protocol metadata and information server for PRIZE FOR DICE (prizefordice.com), covering DICE (SONRAY MUSIC) artist profiles, discography, schedules, and fan platform documentation.',
    protocolVersion: '2025-03-26',
    endpoint: `${origin}/api/mcp`,
    url: `${origin}/api/mcp`,
    homepage: `${origin}/`,
    contactEmail: DEFAULT_CONTACT_EMAIL,
    authentication: {
      required: false,
      type: 'none',
    },
    capabilities: {
      tools: {
        listChanged: false,
      },
      resources: {
        subscribe: false,
        listChanged: false,
      },
    },
    tools: [
      {
        name: 'get_dice_overview',
        description: 'Return DICE group overview, debut info, all 10 member names, units, and official links.',
      },
      {
        name: 'get_schedules',
        description: 'Return upcoming DICE schedule events (#DICESCHEDULE).',
      },
      {
        name: 'get_works',
        description: 'Return DICE albums and singles discography with official streaming links.',
      },
      {
        name: 'get_news',
        description: 'Return latest published news and announcements on prizefordice.com.',
      },
    ],
  };
}

export function renderMarkdownForRoute(
  origin: string,
  pathname: string,
  cmsState?: Record<string, unknown>,
  isNotFound = false
): string {
  const snap = extractCmsSnapshot(cmsState);
  const meta = getRouteMeta(pathname, isNotFound, cmsState);
  const lines: string[] = [
    `# ${meta.h1}`,
    '',
    `> ${meta.lead}`,
    '',
    `- Canonical URL: ${origin}${meta.canonicalPath}`,
    `- Fan-Made Platform Disclaimer: Independent fan website for DICE (SONRAY MUSIC)`,
    `- Contact: mailto:${snap.contactEmail}`,
    '',
  ];

  if (isNotFound) {
    lines.push('## Available Pages');
    lines.push(`- [Home](${origin}/)`);
    lines.push(`- [About](${origin}/about)`);
    lines.push(`- [Schedule](${origin}/schedule)`);
    lines.push(`- [News](${origin}/news)`);
    lines.push(`- [DICE Members](${origin}/dice/members)`);
    lines.push(`- [Works](${origin}/works)`);
    lines.push(`- [Contact](${origin}/contact)`);
    return lines.join('\n') + '\n';
  }

  const matchedNews = findNewsByRoutePath(pathname, snap);
  if (matchedNews) {
    lines.push(`- Published: ${matchedNews.displayDate || matchedNews.publishedAt}`);
    lines.push(`- Author: ${matchedNews.author}`);
    lines.push('');
    for (const para of matchedNews.content) {
      lines.push(para);
      lines.push('');
    }
    if (matchedNews.sourceUrl) {
      lines.push(`- Source: [${matchedNews.sourceName || matchedNews.sourceUrl}](${matchedNews.sourceUrl})`);
    }
    return lines.join('\n') + '\n';
  }

  const matchedSchedule = findScheduleByRoutePath(pathname, snap);
  if (matchedSchedule) {
    lines.push(`- Date: ${matchedSchedule.date}`);
    lines.push(`- Time: ${matchedSchedule.timeDisplay || 'TBA'} (${matchedSchedule.timezone || 'ICT'})`);
    lines.push(`- Location: ${matchedSchedule.location || '-'}`);
    lines.push(`- Participating: ${matchedSchedule.relatedArtist}`);
    lines.push('');
    lines.push(matchedSchedule.description);
    return lines.join('\n') + '\n';
  }

  if (pathname === '/' || pathname.startsWith('/dice') || pathname === '/information' || pathname === '/prize-guide') {
    lines.push('## DICE (SONRAY MUSIC) — 10 Members');
    for (const m of snap.members) {
      lines.push(
        `- **${m.stageName}** (${m.thaiName ? `${m.thaiName} / ` : ''}${m.fullName}) — ${m.position}${m.unit ? ` · ${m.unit}` : ''}`
      );
    }
    lines.push('');
  }

  if (pathname === '/' || pathname === '/schedule') {
    lines.push('## Recent & Upcoming Schedule (#DICESCHEDULE)');
    for (const s of snap.schedules.slice(0, 20)) {
      lines.push(
        `- **${s.date}** (${s.timeDisplay || 'TBA'}): [${s.title}](${origin}/schedule/${encodeURIComponent(s.id)})${s.location ? ` — ${s.location}` : ''}`
      );
    }
    lines.push('');
  }

  if (pathname === '/' || pathname.startsWith('/works')) {
    lines.push('## Discography & Releases');
    for (const w of snap.works) {
      lines.push(`- **${w.title}** (${w.subtitle}) — ${w.externalUrl || `${origin}/works/${w.categorySlug}`}`);
    }
    lines.push('');
  }

  if (pathname === '/' || pathname === '/news') {
    lines.push('## Latest News');
    for (const n of snap.news.slice(0, 20)) {
      lines.push(
        `- **[${n.title}](${origin}/news/${encodeURIComponent(n.slug || n.id)})** (${n.displayDate}): ${n.description}`
      );
    }
    lines.push('');
  }

  lines.push('## Site Navigation & Policies');
  lines.push(
    `- [About](${origin}/about) | [Contact](${origin}/contact) | [Help](${origin}/help) | [Terms of Service](${origin}/terms) | [Privacy Policy](${origin}/privacy) | [Disclaimer](${origin}/disclaimer)`
  );
  lines.push(`- Official Email: ${snap.contactEmail}`);
  return lines.join('\n') + '\n';
}

export function renderCompactSsrBody(
  origin: string,
  pathname: string,
  cmsState?: Record<string, unknown>,
  isNotFound = false
): string {
  const snap = extractCmsSnapshot(cmsState);
  const meta = getRouteMeta(pathname, isNotFound, cmsState);

  const navHtml = [
    ['/', 'Home | หน้าหลัก'],
    ...PRIMARY_SITELINK_ITEMS.map((item) => [item.path, item.navLabel]),
  ]
    .map(([href, label]) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`)
    .join(' · ');

  const matchedNews = !isNotFound ? findNewsByRoutePath(pathname, snap) : null;
  const matchedSchedule = !isNotFound ? findScheduleByRoutePath(pathname, snap) : null;

  let mainSectionHtml = '';
  if (isNotFound) {
    mainSectionHtml = `<section><h2>Navigation</h2><p>ไม่พบเส้นทาง <code>${escapeHtml(pathname)}</code> บนเว็บไซต์ สามารถกลับไปยัง <a href="/">หน้าหลัก</a>, <a href="/news">ข่าว DICE</a>, <a href="/schedule">ตารางงาน DICE</a> หรือ <a href="/dice/members">สมาชิกวง DICE</a></p></section>`;
  } else if (matchedNews) {
    const paragraphs = matchedNews.content
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('');
    const sourceHtml = matchedNews.sourceUrl
      ? `<p>แหล่งอ้างอิง: <a href="${escapeHtml(matchedNews.sourceUrl)}" rel="noopener noreferrer">${escapeHtml(matchedNews.sourceName || matchedNews.sourceUrl)}</a></p>`
      : '';
    mainSectionHtml = `<article><p>วันที่: ${escapeHtml(matchedNews.displayDate || matchedNews.publishedAt)} · โดย ${escapeHtml(matchedNews.author)}</p>${paragraphs}${sourceHtml}<p><a href="/news">← กลับไปหน้าข่าวสาร DICE ทั้งหมด</a></p></article>`;
  } else if (matchedSchedule) {
    mainSectionHtml = `<article><dl><dt>วันที่</dt><dd>${escapeHtml(matchedSchedule.date)}</dd><dt>เวลา</dt><dd>${escapeHtml(matchedSchedule.timeDisplay || 'TBA')} (${escapeHtml(matchedSchedule.timezone || 'ICT')})</dd><dt>สถานที่ / ช่องทาง</dt><dd>${escapeHtml(matchedSchedule.location || '-')}</dd><dt>สมาชิก / ยูนิต</dt><dd>${escapeHtml(matchedSchedule.relatedArtist)}</dd></dl><p>${escapeHtml(matchedSchedule.description)}</p><p><a href="/schedule">← กลับไปปฏิทินตารางงาน DICE ทั้งหมด</a></p></article>`;
  } else if (pathname === '/contact') {
    mainSectionHtml = `<section><h2>Contact Channels</h2><p>เว็บไซต์แฟนคลับ PRIZE FOR DICE — ติดต่อผู้ดูแลเว็บไซต์ทางอีเมล: <a href="mailto:${escapeHtml(snap.contactEmail)}">${escapeHtml(snap.contactEmail)}</a></p></section>`;
  } else if (pathname === '/about') {
    mainSectionHtml = `<section><h2>เกี่ยวกับ PRIZE FOR DICE (Fan Website)</h2><p>${escapeHtml(snap.description)}</p><p>เว็บไซต์นี้จัดทำขึ้นโดยแฟนคลับเพื่อรวบรวมข่าวสาร ตารางงาน #DICESCHEDULE ผลงาน และข้อมูลวง DICE (SONRAY MUSIC) อย่างเป็นระบบ ไม่ใช่เว็บไซต์ทางการของศิลปินหรือค่ายเพลง</p></section>`;
  } else if (pathname === '/help') {
    const faqList =
      snap.faqs.length > 0
        ? snap.faqs.map((f) => ({ q: f.question, a: f.answer }))
        : HELP_FAQ_SCHEMA_ITEMS;
    const faqHtml = faqList
      .map((f) => `<article><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></article>`)
      .join('');
    mainSectionHtml = `<section><h2>คำถามที่พบบ่อย (FAQ)</h2>${faqHtml}</section>`;
  } else if (pathname === '/status') {
    mainSectionHtml = `<section><h2>สถานะเว็บไซต์ PRIZE FOR DICE (System Status)</h2><p>${escapeHtml(meta.lead)}</p></section>`;
  } else if (pathname === '/disclaimer') {
    mainSectionHtml = `<section><h2>ข้อจำกัดความรับผิดชอบ (Disclaimer)</h2><p>PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระที่จัดทำขึ้นเพื่อสนับสนุนวง DICE โดยไม่มีความเกี่ยวข้อง ไม่ได้เป็นตัวแทน และไม่ได้อยู่ภายใต้การบริหารของ SONRAY MUSIC หรือศิลปินอย่างเป็นทางการ ไม่มีการแสวงหากำไรหรือหารายได้ส่วนบุคคลในทุกกรณี</p><p>อ่านเพิ่มเติม: <a href="/terms">Terms of Service</a> · <a href="/privacy">Privacy Policy</a> · <a href="/copyright">Copyright Policy</a> · <a href="/contact">แจ้งปัญหา / ติดต่อผู้ดูแลเว็บไซต์</a></p></section>`;
  } else if (pathname === '/copyright' || pathname === '/copyright-policy') {
    mainSectionHtml = `<section><h2>นโยบายลิขสิทธิ์และทรัพย์สินทางปัญญา (Copyright Policy)</h2><p>PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระที่ไม่แสวงหากำไร ไม่มีการเปิดรับบริจาคหรือจำหน่ายสินค้า และไม่มีความเกี่ยวข้องอย่างเป็นทางการกับศิลปินหรือต้นสังกัด ลิขสิทธิ์ของภาพถ่าย วิดีโอ เพลง และเครื่องหมายการค้าทั้งหมดเป็นของเจ้าของสิทธิ์โดยชอบธรรม หากเจ้าของสิทธิ์ประสงค์ขอให้ตรวจสอบ แก้ไขเครดิต หรือนำเนื้อหาออก สามารถติดต่อได้ที่ <a href="mailto:${escapeHtml(snap.contactEmail)}">${escapeHtml(snap.contactEmail)}</a> หรือผ่าน <a href="/contact">/contact</a></p></section>`;
  } else if (pathname === '/terms' || pathname === '/terms-of-service' || pathname === '/privacy' || pathname === '/privacy-policy') {
    mainSectionHtml = `<section><h2>Platform Policy</h2><p>${escapeHtml(meta.lead)}</p><p><a href="/disclaimer">Disclaimer</a> · <a href="/copyright">Copyright Policy</a> · Contact: <a href="mailto:${escapeHtml(snap.contactEmail)}">${escapeHtml(snap.contactEmail)}</a></p></section>`;
  } else if (pathname === '/schedule') {
    const list = snap.schedules
      .slice(0, 30)
      .map(
        (s) =>
          `<li><strong>${escapeHtml(s.date)}</strong> ${escapeHtml(s.timeDisplay)}: <a href="/schedule/${escapeHtml(encodeURIComponent(s.id))}">${escapeHtml(s.title)}</a> (${escapeHtml(s.location)}) · ${escapeHtml(s.relatedArtist)}</li>`
      )
      .join('');
    mainSectionHtml = `<section><h2>ตารางงาน DICE (#DICESCHEDULE)</h2><ul>${list}</ul></section>`;
  } else if (pathname.startsWith('/works')) {
    const filteredWorks =
      pathname === '/works/music'
        ? snap.works.filter((w) => w.categorySlug === 'music')
        : pathname === '/works/albums'
        ? snap.works.filter((w) => w.categorySlug === 'albums')
        : snap.works;
    const list = filteredWorks
      .map(
        (w) =>
          `<li><a href="${escapeHtml(w.externalUrl || `/works/${w.categorySlug}`)}">${escapeHtml(w.title)}</a> — ${escapeHtml(w.subtitle)} (${escapeHtml(w.releaseDate)})</li>`
      )
      .join('');
    mainSectionHtml = `<section><h2>ผลงานเพลงและอัลบั้มของ DICE</h2><p><a href="/works/music">รวมเพลงทั้งหมด (All Songs)</a> · <a href="/works/albums">อัลบั้มและยูนิต (Albums &amp; Units)</a></p><ul>${list}</ul></section>`;
  } else if (pathname === '/news') {
    const list = snap.news
      .slice(0, 30)
      .map(
        (n) =>
          `<li><a href="/news/${escapeHtml(encodeURIComponent(n.slug || n.id))}"><strong>${escapeHtml(n.title)}</strong></a> (${escapeHtml(n.displayDate)}) — ${escapeHtml(n.description)}</li>`
      )
      .join('');
    mainSectionHtml = `<section><h2>ข่าว DICE ล่าสุด (Latest News)</h2><ul>${list}</ul></section>`;
  } else if (pathname.startsWith('/dice') || pathname === '/information') {
    const memberList = snap.members
      .map(
        (m) =>
          `<li><strong>${escapeHtml(m.stageName)}</strong> — ${escapeHtml(m.thaiName || '')} (${escapeHtml(m.fullName)}) · ${escapeHtml(m.position)}${m.unit ? ` · ${escapeHtml(m.unit)}` : ''}${m.hashtag ? ` · ${escapeHtml(m.hashtag)}` : ''}</li>`
      )
      .join('');
    mainSectionHtml = `<section><h2>สมาชิกวง DICE ทั้ง 10 คน (SONRAY MUSIC)</h2><p><a href="/dice">ภาพรวมวง DICE</a> · <a href="/dice/members">สมาชิก 10 คน</a> · <a href="/dice/about">ความหมายชื่อวงและยูนิต</a> · <a href="/dice/information">ประวัติและเส้นทางเดบิวต์</a></p><ul>${memberList}</ul></section>`;
  } else if (pathname.startsWith('/gallery')) {
    mainSectionHtml = FEATURE_FLAGS.galleryEnabled
      ? `<section><h2>คลังภาพและวิดีโอวง DICE (PRIZE Gallery)</h2><p>พื้นที่รวบรวมภาพถ่าย วิดีโอสเตจ และโมเมนต์ของสมาชิกวง DICE ทั้ง 10 คนจากแฟนคลับ PRIZE</p><p><a href="/dice/members">รู้จักสมาชิก DICE</a> · <a href="/schedule">ตารางงาน DICE</a> · <a href="/news">ข่าว DICE</a></p></section>`
      : `<section><h2>Gallery — ขออภัยในความไม่สะดวก อยู่ในระหว่างการปรับปรุง</h2><p>หน้าคลังภาพ Gallery ขออภัยในความไม่สะดวก อยู่ในระหว่างการปรับปรุง</p><p><a href="/">กลับหน้าหลัก PRIZE FOR DICE</a></p></section>`;
  } else if (pathname === '/little-galaxy' || pathname.startsWith('/little-galaxy/') || pathname === '/memory-chain' || pathname.startsWith('/memory-chain/')) {
    mainSectionHtml = FEATURE_FLAGS.littleGalaxyEnabled
      ? `<section><h2>A Little Galaxy for DICE</h2><p><a href="/">PRIZE FOR DICE Home</a></p></section>`
      : `<section><h2>A Little Galaxy — ขออภัยในความไม่สะดวก อยู่ในระหว่างการปรับปรุง</h2><p>หน้า A Little Galaxy ขออภัยในความไม่สะดวก อยู่ในระหว่างการปรับปรุง</p><p><a href="/">กลับหน้าหลัก PRIZE FOR DICE</a></p></section>`;
  } else if (
    pathname === '/extension/fansub' ||
    pathname.startsWith('/extension/fansub/') ||
    pathname === '/fansub' ||
    pathname.startsWith('/fansub/')
  ) {
    mainSectionHtml = FANSUB_MAINTENANCE_ENABLED
      ? `<section><h2>FANSUB — ปิดปรับปรุงชั่วคราว</h2><p>หน้า FANSUB อยู่ระหว่างปิดปรับปรุงชั่วคราว (เปิดให้เฉพาะผู้ดูแลระบบเข้าชมได้เท่านั้น)</p><p><a href="/">PRIZE FOR DICE Home</a></p></section>`
      : `<section><h2>FANSUB BY PRIZE FOR DICE</h2><p>Enjoy PRIZE FOR DICE contents with Thai and English subtitles (THAI SUB / ENG SUB).</p><p><a href="/fansub">Browse FANSUB Video Library</a> · <a href="/">PRIZE FOR DICE Home</a></p></section>`;
  } else {
    const newsList = snap.news
      .slice(0, 5)
      .map(
        (n) =>
          `<li><a href="/news/${escapeHtml(encodeURIComponent(n.slug || n.id))}"><strong>${escapeHtml(n.title)}</strong></a> (${escapeHtml(n.displayDate)})</li>`
      )
      .join('');
    const schedList = snap.schedules
      .slice(0, 5)
      .map(
        (s) =>
          `<li>${escapeHtml(s.date)} · <a href="/schedule/${escapeHtml(encodeURIComponent(s.id))}">${escapeHtml(s.title)}</a></li>`
      )
      .join('');
    const worksList = snap.works
      .slice(0, 6)
      .map((w) => `<li><a href="${escapeHtml(w.externalUrl || '/works')}">${escapeHtml(w.title)}</a></li>`)
      .join('');
    const membersSummary = snap.members
      .map((m) => `${escapeHtml(m.stageName)}${m.thaiName ? ` (${escapeHtml(m.thaiName)})` : ''}`)
      .join(', ');

    const worksExtraLinks = [
      '<a href="/works">ดูผลงานเพลงและอัลบั้มทั้งหมด →</a>',
      ...(FEATURE_FLAGS.galleryEnabled ? ['<a href="/gallery">เปิดคลังภาพ Gallery</a>'] : []),
      ...(FEATURE_FLAGS.littleGalaxyEnabled
        ? ['<a href="/little-galaxy">A Little Galaxy for DICE</a>']
        : []),
    ].join(' · ');

    mainSectionHtml = [
      `<section><h2>วง DICE (ไดซ์) — SONRAY MUSIC</h2><p>DICE is a 10-member T-Pop boy group under SONRAY MUSIC (debuted March 19, 2024): ${membersSummary}. <a href="/dice/members">ดูประวัติสมาชิกทั้ง 10 คน</a> · <a href="/dice/about">ความหมายชื่อวงและยูนิต</a></p></section>`,
      `<section><h2>ตารางงาน DICE ล่าสุด (#DICESCHEDULE)</h2><ul>${schedList}</ul><p><a href="/schedule">ดูปฏิทินตารางงาน DICE ทั้งหมด →</a></p></section>`,
      `<section><h2>ข่าว DICE ล่าสุด (Latest News)</h2><ul>${newsList}</ul><p><a href="/news">อ่านข่าวสารวง DICE ทั้งหมด →</a></p></section>`,
      `<section><h2>ผลงานเพลงและอัลบั้มของ DICE</h2><ul>${worksList}</ul><p>${worksExtraLinks}</p></section>`,
    ].join('');
  }

  return `<div style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:sans-serif;line-height:1.6">
<header><nav aria-label="Primary">${navHtml}</nav></header>
<main>
<h1>${escapeHtml(meta.h1)}</h1>
<p>${escapeHtml(meta.lead)}</p>
${mainSectionHtml}
</main>
<footer>
<p>เว็บไซต์แฟนคลับอิสระ PRIZE FOR DICE สำหรับติดตามวง DICE (SONRAY MUSIC)</p>
<p>Contact: <a href="mailto:${escapeHtml(snap.contactEmail)}">${escapeHtml(snap.contactEmail)}</a></p>
<p><a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/help">Help</a> · <a href="/terms">Terms of Service</a> · <a href="/privacy">Privacy Policy</a> · <a href="/disclaimer">Disclaimer</a> · <a href="/sitemap.xml">Sitemap</a></p>
<p>Copyright &copy; 2026 prizefordice.com. Canonical: <a href="${escapeHtml(origin)}/">${escapeHtml(origin)}/</a></p>
</footer>
</div>`;
}

export interface PublicRuntimeClientConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

export interface InjectSeoOptions {
  includeVisibleSsrBody?: boolean;
}

const CRAWLER_OR_BOT_UA_RE =
  /bot\b|crawler|spider|slurp|googlebot|adsbot-google|mediapartners-google|google-inspectiontool|googleother|google-extended|bingbot|bingpreview|msnbot|applebot|duckduckbot|baiduspider|yandex(?:bot|images|video|media)|sogou|exabot|ia_archiver|facebookexternalhit|facebot|twitterbot|linkedinbot|pinterestbot|whatsapp|line-poker|discordbot|telegrambot|slackbot|skypeuripreview|vkshare|embedly|quora link preview|outbrain|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-web|anthropic-ai|perplexitybot|perplexity-user|ccbot|bytespider|amazonbot|petalbot|semrushbot|ahrefsbot|mj12bot|dotbot|rogerbot|screaming frog|lighthouse|pagespeed|chrome-lighthouse|gtmetrix|headlesschrome|\bcurl\/|\bwget\/|python-requests|python-urllib|httpx|aiohttp|node-fetch|undici|axios\/|go-http-client|okhttp|postmanruntime|insomnia/i;

export function isCrawlerOrBotUserAgent(userAgentHeader?: string | string[]): boolean {
  const ua = Array.isArray(userAgentHeader)
    ? userAgentHeader.join(' ')
    : typeof userAgentHeader === 'string'
    ? userAgentHeader
    : '';
  if (!ua.trim()) return true;
  if (CRAWLER_OR_BOT_UA_RE.test(ua)) return true;
  if (/mozilla\/5\.0/i.test(ua) && /applewebkit|gecko\//i.test(ua)) {
    return false;
  }
  return true;
}

function buildCompactBootstrapCms(
  cmsState?: Record<string, unknown>,
  pathname = '/'
): Record<string, unknown> | null {
  if (!cmsState || typeof cmsState !== 'object') return null;
  const includePrizeGuide = pathname === '/prize-guide';
  const keys = [
    '_updatedAt',
    '_meta',
    'siteSettings',
    'menus',
    'spotlights',
    'homepageSections',
    'banners',
    'todayUpdates',
    'dicePicks',
    'news',
    'schedules',
    'artists',
    'artistFacts',
    'diceCategoryBlocks',
    'works',
    'workCategoryBlocks',
    ...(includePrizeGuide ? ['prizeGuide'] : []),
    'engagementMetrics',
  ];
  const out: Record<string, unknown> = {};
  let hasAny = false;
  for (const k of keys) {
    if (k in cmsState && cmsState[k] !== undefined) {
      out[k] = cmsState[k];
      hasAny = true;
    }
  }
  return hasAny ? out : null;
}

function resolveHeroPreloadHref(cmsState?: Record<string, unknown>): string | null {
  const banners = Array.isArray(cmsState?.banners)
    ? (cmsState.banners as Array<{ image?: string; isActive?: boolean; order?: number }>)
    : [];
  const active = banners
    .filter((b) => b && b.isActive !== false && typeof b.image === 'string' && b.image.trim())
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  if (active.length === 0) return null;
  const raw = active[0].image!.trim();
  const clean = raw.split('?')[0].split('#')[0].toLowerCase();
  if (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.m4v')
  ) {
    return null;
  }
  if (
    clean.startsWith('/assets/aistudio/') ||
    clean.startsWith('/uploads/') ||
    clean.startsWith('/src/assets/images/')
  ) {
    if (
      clean.endsWith('.png') ||
      clean.endsWith('.jpg') ||
      clean.endsWith('.jpeg') ||
      clean.endsWith('.webp')
    ) {
      return `/api/media/opt?src=${encodeURIComponent(raw.split('#')[0])}&w=1280`;
    }
  }
  return raw;
}

export function injectSeoAndSsrIntoHtml(
  templateHtml: string,
  origin: string,
  pathname: string,
  cmsState?: Record<string, unknown>,
  isNotFound = false,
  runtimeClientConfig?: PublicRuntimeClientConfig | null,
  options?: InjectSeoOptions
): string {
  const meta = getRouteMeta(pathname, isNotFound, cmsState);
  const canonicalUrl = `${origin}${meta.canonicalPath}`;
  const ogImageUrl = resolvePublicAbsoluteImageUrl(origin, meta.ogImage);
  const ogType = meta.ogType || 'website';
  const jsonLd = safeJsonLdStringify(buildStructuredDataGraph(origin, pathname, cmsState, isNotFound));
  const includeSsrBody = Boolean(options?.includeVisibleSsrBody);
  const ssrBody = includeSsrBody
    ? renderCompactSsrBody(origin, pathname, cmsState, isNotFound)
    : '';

  const runtimeConfigScript =
    runtimeClientConfig?.supabaseUrl && runtimeClientConfig?.supabaseAnonKey
      ? `<script>window.__PFD_RUNTIME_CONFIG__=${JSON.stringify({
          supabaseUrl: runtimeClientConfig.supabaseUrl,
          supabaseAnonKey: runtimeClientConfig.supabaseAnonKey,
        })
          .replace(/</g, '\\u003c')
          .replace(/>/g, '\\u003e')
          .replace(/&/g, '\\u0026')};</script>`
      : '';

  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');
  const compactBootstrap = !isAdminPath ? buildCompactBootstrapCms(cmsState, pathname) : null;
  const bootstrapCmsScript = compactBootstrap
    ? `<script>window.__PFD_BOOTSTRAP_CMS__=${JSON.stringify(compactBootstrap)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')};</script>`
    : '';
  const heroPreloadHref = pathname === '/' ? resolveHeroPreloadHref(cmsState) : null;
  const heroPreloadTag = heroPreloadHref
    ? `<link rel="preload" as="image" href="${escapeHtml(heroPreloadHref)}" fetchpriority="high" />`
    : '';

  const headTags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    isNotFound || meta.noIndex ? `<meta name="robots" content="noindex, nofollow" />` : '',
    `<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png" />`,
    `<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png" />`,
    `<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />`,
    `<link rel="shortcut icon" href="/favicon.ico" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta name="application-name" content="PRIZE FOR DICE" />`,
    `<meta property="og:site_name" content="PRIZE FOR DICE" />`,
    `<meta property="og:locale" content="th_TH" />`,
    `<meta property="og:locale:alternate" content="en_US" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<link rel="alternate" type="text/plain" title="LLMs.txt" href="/llms.txt" />`,
    `<link rel="alternate" type="text/markdown" title="Markdown" href="${escapeHtml(meta.canonicalPath)}" />`,
    `<link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />`,
    runtimeConfigScript,
    bootstrapCmsScript,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  let html = templateHtml;
  // Strip existing default title/description/icons/og/twitter/canonical/json-ld so we replace cleanly without duplicates
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '');
  html = html.replace(/<meta\s+name="(?:description|application-name|robots)"[^>]*>/gi, '');
  html = html.replace(/<meta\s+property="og:(?:site_name|locale|locale:alternate|title|description|url|image|type)"[^>]*>/gi, '');
  html = html.replace(/<meta\s+name="twitter:(?:card|title|description|image)"[^>]*>/gi, '');
  html = html.replace(/<link\s+rel="(?:icon|shortcut icon|apple-touch-icon|canonical|sitemap)"[^>]*>/gi, '');
  html = html.replace(/<link\s+rel="alternate"\s+type="text\/(?:plain|markdown)"[^>]*>/gi, '');
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');
  if (heroPreloadTag) {
    html = html.replace(/(<meta\s+name="viewport"[^>]*>)/i, `$1\n    ${heroPreloadTag}`);
  }
  html = html.replace('</head>', `    ${headTags}\n  </head>`);
  const rootReplacement = includeSsrBody
    ? `<div id="root">${ssrBody}</div>`
    : `<div id="root"></div>\n    <noscript>PRIZE FOR DICE — เว็บไซต์แฟนคลับวง DICE (SONRAY MUSIC)</noscript>`;
  html = html.replace(/<div\s+id=["']root["']\s*>\s*<\/div>/i, rootReplacement);
  return html;
}

export function handleMcpJsonRpc(
  origin: string,
  body: Record<string, unknown>,
  cmsState?: Record<string, unknown>
): Record<string, unknown> {
  const id = body.id ?? null;
  const method = typeof body.method === 'string' ? body.method : '';
  const snap = extractCmsSnapshot(cmsState);
  const card = buildMcpServerCard(origin);

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: card.protocolVersion,
        serverInfo: { name: card.name, version: card.version },
        capabilities: card.capabilities,
      },
    };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: card.tools.map((t) => ({
          ...t,
          inputSchema: { type: 'object', properties: {} },
        })),
      },
    };
  }

  if (method === 'tools/call') {
    const params = body.params && typeof body.params === 'object' ? (body.params as Record<string, unknown>) : {};
    const toolName = typeof params.name === 'string' ? params.name : '';
    let payload: unknown = null;
    if (toolName === 'get_dice_overview') {
      payload = { websiteName: snap.websiteName, description: snap.description, members: snap.members, socialUrls: snap.socialUrls };
    } else if (toolName === 'get_schedules') {
      payload = { schedules: snap.schedules };
    } else if (toolName === 'get_works') {
      payload = { works: snap.works };
    } else if (toolName === 'get_news') {
      payload = { news: snap.news };
    } else {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      },
    };
  }

  if (method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          { uri: `${origin}/llms.txt`, name: 'LLMs.txt', mimeType: 'text/plain' },
          { uri: `${origin}/sitemap.xml`, name: 'Sitemap XML', mimeType: 'application/xml' },
        ],
      },
    };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}
