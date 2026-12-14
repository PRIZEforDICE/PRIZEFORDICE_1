import crypto from 'crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  DEFAULT_FANSUB_VIDEOS,
  extractYouTubeVideoId,
  FANSUB_CATEGORIES,
  FANSUB_MAINTENANCE_ENABLED,
  getYouTubeThumbnailUrl,
} from './src/data/fansubDefaults.ts';
import type {
  FansubCategory,
  FansubSubLang,
  FansubSubtitleTracks,
  FansubVideo,
} from './src/types/fansub.ts';
import { sanitizeSubtitleRawText, toWebVtt } from './src/utils/subtitleParser.ts';

interface FansubStoreData {
  initialized: boolean;
  videos: FansubVideo[];
}

export interface RegisterFansubDeps {
  app: Express;
  fansubFile: string;
  readCloudBackedJson: <T>(
    filePath: string,
    fallback: T,
    options?: { bypassCache?: boolean }
  ) => Promise<T>;
  writeJsonAtomic: (
    filePath: string,
    data: unknown,
    options?: { skipRelay?: boolean; backgroundCloudSync?: boolean }
  ) => Promise<boolean | void>;
  withFileLock: <T>(key: string, fn: () => Promise<T>) => Promise<T>;
  requireAdminRole: RequestHandler;
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean;
  sanitizeText: (raw: unknown, maxLen: number) => string;
}

const VALID_CATEGORIES = new Set<FansubCategory>([
  ...FANSUB_CATEGORIES,
  'LIVE',
  'SPECIAL',
]);

function sanitizeSafeAssetUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeCategory(raw: unknown): FansubCategory {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'SPECIAL') return 'SPECIAL CONTENT';
  return VALID_CATEGORIES.has(val as FansubCategory) ? (val as FansubCategory) : 'VARIETY';
}

function normalizeSubtitles(raw: unknown): FansubSubLang[] {
  if (!Array.isArray(raw)) return ['TH'];
  const set = new Set<FansubSubLang>();
  for (const item of raw) {
    const val = String(item || '').trim().toUpperCase();
    if (val === 'TH' || val === 'THAI' || val === 'THAI SUB') set.add('TH');
    if (val === 'EN' || val === 'ENG' || val === 'ENG SUB' || val === 'ENGLISH') set.add('EN');
  }
  return set.size > 0 ? Array.from(set) : ['TH'];
}

function normalizeDate(raw: unknown): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return new Date().toISOString().slice(0, 10);
}

function slugifyVideoTitle(title: string, idSuffix: string): string {
  const ascii = (title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return ascii ? `${ascii}-${idSuffix}` : `fansub-${idSuffix}`;
}

function sortVideosDesc(videos: FansubVideo[]): FansubVideo[] {
  return [...videos].sort((a, b) => {
    const dateDiff = (b.publishedDate || '').localeCompare(a.publishedDate || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function normalizeSubtitleTracks(raw: unknown): FansubSubtitleTracks | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const th = sanitizeSubtitleRawText(obj.th, 240_000);
  const en = sanitizeSubtitleRawText(obj.en, 240_000);
  if (!th && !en) return undefined;
  const tracks: FansubSubtitleTracks = {};
  if (th) tracks.th = th;
  if (en) tracks.en = en;
  return tracks;
}

function mergeSubtitlesWithTracks(
  subtitles: FansubSubLang[],
  tracks?: FansubSubtitleTracks
): FansubSubLang[] {
  const set = new Set<FansubSubLang>(subtitles);
  if (tracks?.th) set.add('TH');
  if (tracks?.en) set.add('EN');
  return set.size > 0 ? Array.from(set) : ['TH'];
}

function sanitizeStoredVideo(raw: unknown): FansubVideo | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
  const title = typeof r.title === 'string' ? r.title.trim() : '';
  const youtubeId =
    extractYouTubeVideoId(typeof r.youtubeId === 'string' ? r.youtubeId : '') ||
    extractYouTubeVideoId(typeof r.youtubeUrl === 'string' ? r.youtubeUrl : '');
  if (!id || !title || !youtubeId) return null;
  const customThumb = sanitizeSafeAssetUrl(r.thumbnailUrl);
  const subtitleTracks = normalizeSubtitleTracks(r.subtitleTracks);
  return {
    id,
    slug:
      typeof r.slug === 'string' && r.slug.trim()
        ? r.slug.trim()
        : slugifyVideoTitle(title, id.slice(-6)),
    title,
    description: typeof r.description === 'string' ? r.description.trim() : '',
    youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
    youtubeId,
    thumbnailUrl: customThumb || getYouTubeThumbnailUrl(youtubeId, 'hqdefault'),
    publishedDate: normalizeDate(r.publishedDate),
    category: normalizeCategory(r.category),
    subtitles: mergeSubtitlesWithTracks(normalizeSubtitles(r.subtitles), subtitleTracks),
    subtitleTracks,
    translatorNote:
      typeof r.translatorNote === 'string' && r.translatorNote.trim()
        ? r.translatorNote.trim()
        : undefined,
    duration:
      typeof r.duration === 'string' && r.duration.trim() ? r.duration.trim() : undefined,
    isPublished: r.isPublished !== false,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
  };
}

export function registerFansubRoutes({
  app,
  fansubFile,
  readCloudBackedJson,
  writeJsonAtomic,
  withFileLock,
  requireAdminRole,
  checkRateLimit,
  sanitizeText,
}: RegisterFansubDeps): void {
  let memCache: FansubStoreData | null = null;

  async function readStore(bypassCache = false): Promise<FansubStoreData> {
    if (memCache && !bypassCache) return memCache;
    const raw = await readCloudBackedJson<Partial<FansubStoreData>>(
      fansubFile,
      { initialized: false, videos: [] },
      bypassCache ? { bypassCache: true } : undefined
    );

    if (!raw?.initialized && (!Array.isArray(raw?.videos) || raw.videos.length === 0)) {
      const seeded: FansubStoreData = {
        initialized: true,
        videos: sortVideosDesc(DEFAULT_FANSUB_VIDEOS),
      };
      memCache = seeded;
      await writeJsonAtomic(fansubFile, seeded, { backgroundCloudSync: true });
      return seeded;
    }

    const videos = Array.isArray(raw.videos)
      ? raw.videos.map(sanitizeStoredVideo).filter((v): v is FansubVideo => Boolean(v))
      : [];
    const store: FansubStoreData = {
      initialized: true,
      videos: sortVideosDesc(videos),
    };
    memCache = store;
    return store;
  }

  async function saveStore(store: FansubStoreData): Promise<void> {
    const clean: FansubStoreData = {
      initialized: true,
      videos: sortVideosDesc(store.videos),
    };
    memCache = clean;
    await writeJsonAtomic(fansubFile, clean, { backgroundCloudSync: true });
  }

  const requireFansubAccess: RequestHandler = (req, res, next) => {
    if (FANSUB_MAINTENANCE_ENABLED) {
      requireAdminRole(req, res, next);
      return;
    }
    next();
  };

  // Public list of published FANSUB videos (admin-only while under maintenance)
  app.get('/api/fansub/videos', requireFansubAccess, async (req: Request, res: Response) => {
    try {
      const ip = (req.ip || req.socket.remoteAddress || 'anon').slice(0, 64);
      if (!checkRateLimit(`fansub-read:${ip}`, 120, 60_000)) {
        res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many requests.' });
        return;
      }
      const store = await readStore();
      const published = store.videos.filter((v) => v.isPublished);
      res.setHeader(
        'Cache-Control',
        FANSUB_MAINTENANCE_ENABLED ? 'no-store' : 'public, max-age=15'
      );
      res.json({ ok: true, videos: published });
    } catch {
      res.status(500).json({ error: 'FANSUB_READ_ERROR', message: 'Unable to load FANSUB videos.' });
    }
  });

  // Public single published video lookup by id or slug (admin-only while under maintenance)
  app.get('/api/fansub/videos/:idOrSlug', requireFansubAccess, async (req: Request, res: Response) => {
    try {
      const key = decodeURIComponent(String(req.params.idOrSlug || '')).trim();
      if (!key) {
        res.status(400).json({ error: 'INVALID_ID' });
        return;
      }
      const store = await readStore();
      const video = store.videos.find(
        (v) => v.isPublished && (v.id === key || v.slug === key)
      );
      if (!video) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Video not found.' });
        return;
      }
      res.setHeader(
        'Cache-Control',
        FANSUB_MAINTENANCE_ENABLED ? 'no-store' : 'public, max-age=15'
      );
      res.json({ ok: true, video });
    } catch {
      res.status(500).json({ error: 'FANSUB_READ_ERROR', message: 'Unable to load video details.' });
    }
  });

  // Public WebVTT subtitle file endpoint for uploaded TH/EN tracks (admin-only while under maintenance)
  app.get('/api/fansub/videos/:idOrSlug/subtitles/:langFile', requireFansubAccess, async (req: Request, res: Response) => {
    try {
      const key = decodeURIComponent(String(req.params.idOrSlug || '')).trim();
      const rawLang = String(req.params.langFile || '')
        .trim()
        .toLowerCase()
        .replace(/\.vtt$/, '');
      if (!key || (rawLang !== 'th' && rawLang !== 'en')) {
        res.status(404).type('text/plain').send('Subtitle track not found');
        return;
      }
      const store = await readStore();
      const video = store.videos.find(
        (v) => v.isPublished && (v.id === key || v.slug === key)
      );
      const rawTrack = rawLang === 'th' ? video?.subtitleTracks?.th : video?.subtitleTracks?.en;
      if (!video || !rawTrack) {
        res.status(404).type('text/plain').send('Subtitle track not found');
        return;
      }
      const vtt = toWebVtt(rawTrack);
      if (!vtt) {
        res.status(404).type('text/plain').send('Empty subtitle track');
        return;
      }
      res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.send(vtt);
    } catch {
      res.status(500).type('text/plain').send('Unable to load subtitle track');
    }
  });

  // Admin: list all videos (including unpublished drafts)
  app.get('/api/admin/fansub/videos', requireAdminRole, async (_req: Request, res: Response) => {
    try {
      const store = await readStore(true);
      res.json({ ok: true, videos: store.videos });
    } catch {
      res.status(500).json({ error: 'FANSUB_ADMIN_READ_ERROR' });
    }
  });

  // Admin: create new FANSUB video
  app.post('/api/admin/fansub/videos', requireAdminRole, async (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const title = sanitizeText(body.title, 180);
      const description = sanitizeText(body.description, 2000);
      const youtubeUrlRaw = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';
      const youtubeId = extractYouTubeVideoId(youtubeUrlRaw);
      if (!title) {
        res.status(400).json({ error: 'TITLE_REQUIRED', message: 'กรุณาระบุชื่อวิดีโอ' });
        return;
      }
      if (!youtubeId) {
        res.status(400).json({
          error: 'INVALID_YOUTUBE_URL',
          message: 'ลิงก์ YouTube ไม่ถูกต้อง กรุณากรอก URL ของ YouTube หรือ Video ID (11 ตัวอักษร)',
        });
        return;
      }

      const customThumb = sanitizeSafeAssetUrl(body.thumbnailUrl);
      const subtitleTracks = normalizeSubtitleTracks(body.subtitleTracks);
      const nowIso = new Date().toISOString();
      const shortHex = crypto.randomBytes(3).toString('hex');
      const id = `fansub-${Date.now()}-${shortHex}`;

      const created: FansubVideo = {
        id,
        slug: slugifyVideoTitle(title, shortHex),
        title,
        description,
        youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
        youtubeId,
        thumbnailUrl: customThumb || getYouTubeThumbnailUrl(youtubeId, 'hqdefault'),
        publishedDate: normalizeDate(body.publishedDate),
        category: normalizeCategory(body.category),
        subtitles: mergeSubtitlesWithTracks(normalizeSubtitles(body.subtitles), subtitleTracks),
        subtitleTracks,
        translatorNote: sanitizeText(body.translatorNote, 240) || undefined,
        duration: sanitizeText(body.duration, 24) || undefined,
        isPublished: body.isPublished !== false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await withFileLock(fansubFile, async () => {
        const store = await readStore(true);
        store.videos.unshift(created);
        await saveStore(store);
      });

      res.status(201).json({ ok: true, video: created });
    } catch {
      res.status(500).json({ error: 'FANSUB_CREATE_ERROR', message: 'ไม่สามารถบันทึกวิดีโอใหม่ได้' });
    }
  });

  // Admin: update existing FANSUB video
  app.put('/api/admin/fansub/videos/:id', requireAdminRole, async (req: Request, res: Response) => {
    try {
      const targetId = decodeURIComponent(String(req.params.id || '')).trim();
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const title = sanitizeText(body.title, 180);
      const description = sanitizeText(body.description, 2000);
      const youtubeUrlRaw = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';
      const youtubeId = extractYouTubeVideoId(youtubeUrlRaw);
      if (!title) {
        res.status(400).json({ error: 'TITLE_REQUIRED', message: 'กรุณาระบุชื่อวิดีโอ' });
        return;
      }
      if (!youtubeId) {
        res.status(400).json({
          error: 'INVALID_YOUTUBE_URL',
          message: 'ลิงก์ YouTube ไม่ถูกต้อง กรุณากรอก URL ของ YouTube หรือ Video ID',
        });
        return;
      }

      const customThumb = sanitizeSafeAssetUrl(body.thumbnailUrl);
      const hasTracksPayload = Object.prototype.hasOwnProperty.call(body, 'subtitleTracks');
      const parsedTracks = hasTracksPayload
        ? normalizeSubtitleTracks(body.subtitleTracks)
        : undefined;
      const updatedVideo = await withFileLock(fansubFile, async () => {
        const store = await readStore(true);
        const idx = store.videos.findIndex((v) => v.id === targetId);
        if (idx === -1) return null;
        const prev = store.videos[idx];
        const nextTracks = hasTracksPayload ? parsedTracks : prev.subtitleTracks;
        const next: FansubVideo = {
          ...prev,
          title,
          description,
          youtubeUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
          youtubeId,
          thumbnailUrl: customThumb || getYouTubeThumbnailUrl(youtubeId, 'hqdefault'),
          publishedDate: normalizeDate(body.publishedDate),
          category: normalizeCategory(body.category),
          subtitles: mergeSubtitlesWithTracks(normalizeSubtitles(body.subtitles), nextTracks),
          subtitleTracks: nextTracks,
          translatorNote: sanitizeText(body.translatorNote, 240) || undefined,
          duration: sanitizeText(body.duration, 24) || undefined,
          isPublished: body.isPublished !== false,
          updatedAt: new Date().toISOString(),
        };
        store.videos[idx] = next;
        await saveStore(store);
        return next;
      });

      if (!updatedVideo) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'ไม่พบวิดีโอที่ต้องการแก้ไข' });
        return;
      }
      res.json({ ok: true, video: updatedVideo });
    } catch {
      res.status(500).json({ error: 'FANSUB_UPDATE_ERROR', message: 'ไม่สามารถอัปเดตข้อมูลวิดีโอได้' });
    }
  });

  // Admin: delete FANSUB video
  app.delete('/api/admin/fansub/videos/:id', requireAdminRole, async (req: Request, res: Response) => {
    try {
      const targetId = decodeURIComponent(String(req.params.id || '')).trim();
      const removed = await withFileLock(fansubFile, async () => {
        const store = await readStore(true);
        const before = store.videos.length;
        store.videos = store.videos.filter((v) => v.id !== targetId);
        if (store.videos.length === before) return false;
        await saveStore(store);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'ไม่พบวิดีโอที่ต้องการลบ' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'FANSUB_DELETE_ERROR', message: 'ไม่สามารถลบวิดีโอได้' });
    }
  });

  // Admin: reset catalog to default demo samples
  app.post('/api/admin/fansub/reset-defaults', requireAdminRole, async (_req: Request, res: Response) => {
    try {
      const seeded: FansubStoreData = {
        initialized: true,
        videos: sortVideosDesc(DEFAULT_FANSUB_VIDEOS),
      };
      await withFileLock(fansubFile, async () => {
        await saveStore(seeded);
      });
      res.json({ ok: true, videos: seeded.videos });
    } catch {
      res.status(500).json({ error: 'FANSUB_RESET_ERROR', message: 'ไม่สามารถรีเซ็ตข้อมูลตัวอย่างได้' });
    }
  });
}
