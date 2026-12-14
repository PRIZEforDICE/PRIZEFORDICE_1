import crypto from 'crypto';
import type { Express, Request, RequestHandler, Response as ExpressResponse } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  DiceChartAdminStateResponse,
  DiceChartApiConnectionInfo,
  DiceChartArtist,
  DiceChartEntryType,
  DiceChartExternalChartEntry,
  DiceChartExternalChartFeed,
  DiceChartHistoryPoint,
  DiceChartOverviewResponse,
  DiceChartPlatformConfig,
  DiceChartPlatformResponse,
  DiceChartPlatformSlug,
  DiceChartRankingRecord,
  DiceChartResolvedRankingRow,
  DiceChartSong,
  DiceChartSongDetailResponse,
  DiceChartStreamingStatRecord,
  DiceChartSyncItemResult,
  DiceChartSyncLog,
} from './src/types/diceChart';

interface StoredDiceChartPlatform {
  platform: DiceChartPlatformSlug;
  displayName: string;
  subtitle: string;
  enabled: boolean;
  syncIntervalMinutes: number;
  countryScope: string;
  lastSyncedAt: string | null;
  lastStatus: 'connected' | 'not_connected' | 'error' | 'disabled';
  lastError: string | null;
}

interface DiceChartStoreData {
  seededStarter?: boolean;
  lastUpdated: string | null;
  platforms: StoredDiceChartPlatform[];
  artists: DiceChartArtist[];
  songs: DiceChartSong[];
  rankings: DiceChartRankingRecord[];
  stats: DiceChartStreamingStatRecord[];
  history: DiceChartHistoryPoint[];
  syncLogs: DiceChartSyncLog[];
  externalCharts?: DiceChartExternalChartFeed[];
}

export interface RegisterDiceChartDeps {
  app: Express;
  diceChartFile: string;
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
  getSupabaseAdminClient: () => SupabaseClient | null;
  requireAdminRole: RequestHandler;
  getAdminFromReq: (req: Request) => { id: string; email: string; role: string; displayName?: string } | undefined;
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean;
  sanitizeText: (raw: unknown, maxLen: number) => string;
}

const VALID_PLATFORMS: DiceChartPlatformSlug[] = ['youtube', 'spotify'];

const ALLOWED_EXTERNAL_CHART_IDS = new Set([
  'spotify-th-daily',
  'spotify-th-weekly',
  'youtube-th-weekly',
]);

const EXTERNAL_CHART_ORDER = new Map<string, number>([
  ['spotify-th-daily', 0],
  ['spotify-th-weekly', 1],
  ['youtube-th-weekly', 2],
]);

function sortExternalFeeds(feeds: DiceChartExternalChartFeed[]): DiceChartExternalChartFeed[] {
  return [...feeds].sort(
    (a, b) => (EXTERNAL_CHART_ORDER.get(a.id) ?? 99) - (EXTERNAL_CHART_ORDER.get(b.id) ?? 99)
  );
}

const DEFAULT_PLATFORMS: StoredDiceChartPlatform[] = [
  {
    platform: 'youtube',
    displayName: 'YouTube / YouTube Music',
    subtitle: 'YouTube Music Charts · Top Songs Thailand (Weekly)',
    enabled: true,
    syncIntervalMinutes: 60,
    countryScope: 'TH',
    lastSyncedAt: null,
    lastStatus: 'not_connected',
    lastError: null,
  },
  {
    platform: 'spotify',
    displayName: 'Spotify',
    subtitle: 'Spotify Charts · Thailand Daily & Weekly Top Songs',
    enabled: true,
    syncIntervalMinutes: 60,
    countryScope: 'TH',
    lastSyncedAt: null,
    lastStatus: 'not_connected',
    lastError: null,
  },
];

const STARTER_ARTISTS: DiceChartArtist[] = [
  {
    id: 'art-dice',
    name: 'DICE',
    unitName: 'ALL 10 MEMBERS · SONRAY MUSIC',
    youtubeChannelId: '@DICE.SONRAY',
    spotifyArtistId: '',
    isPrimary: true,
    createdAt: '2024-03-19T00:00:00.000Z',
  },
  {
    id: 'art-diceblue',
    name: 'DICEBLUE',
    unitName: 'ALEX · JAY · JISANG · OBO · CHEESE',
    youtubeChannelId: '@DICE.SONRAY',
    spotifyArtistId: '',
    isPrimary: false,
    createdAt: '2026-07-22T00:00:00.000Z',
  },
  {
    id: 'art-dicered',
    name: 'DICERED',
    unitName: 'MIN · APO · MADDOC · OTTO · FRAME',
    youtubeChannelId: '@DICE.SONRAY',
    spotifyArtistId: '',
    isPrimary: false,
    createdAt: '2026-07-29T00:00:00.000Z',
  },
];

const STARTER_SONGS: DiceChartSong[] = [
  {
    id: 'song-mona-lisa',
    slug: 'mona-lisa',
    title: 'Mona Lisa',
    subtitle: 'DICE Debut Digital Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2024-03-19',
    coverUrl: '/src/assets/images/work_mv_twilight_1795877649422.jpg',
    description: 'ซิงเกิลเดบิวต์แรกของ DICE กับสมาชิกทั้ง 10 คน ภายใต้สังกัด SONRAY MUSIC',
    youtubeVideoId: '',
    youtubeUrl: 'https://www.youtube.com/@DICE.SONRAY',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2024-03-19T00:00:00.000Z',
    updatedAt: '2024-03-19T00:00:00.000Z',
  },
  {
    id: 'song-hey-i-like-you',
    slug: 'hey-i-like-you',
    title: 'โคตรชอบเลยอ่ะ (Hey! I Like You)',
    subtitle: 'DICE 2nd Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2024-05-20',
    coverUrl: '/src/assets/images/work_album_vinyl_1795877649867.jpg',
    description: 'ซิงเกิลลำดับที่ 2 จากอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2024-05-20T00:00:00.000Z',
    updatedAt: '2024-05-20T00:00:00.000Z',
  },
  {
    id: 'song-trap-u',
    slug: 'trap-u',
    title: 'TRAP U',
    subtitle: 'DICE 3rd Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2024-08-22',
    coverUrl: '/src/assets/images/hero_concert_stage_1795877648971.jpg',
    description: 'ซิงเกิลแดนซ์ป็อปลำดับที่ 3 จากอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2024-08-22T00:00:00.000Z',
    updatedAt: '2024-08-22T00:00:00.000Z',
  },
  {
    id: 'song-yes-man',
    slug: 'yes-man',
    title: 'YES MAN',
    subtitle: 'DICE 4th Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2024-11-12',
    coverUrl: '/src/assets/images/news_lead_showcase_1795877650029.jpg',
    description: 'ซิงเกิลลำดับที่ 4 จากสตูดิโออัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2024-11-12T00:00:00.000Z',
    updatedAt: '2024-11-12T00:00:00.000Z',
  },
  {
    id: 'song-comeback-no-comeback',
    slug: 'comeback-no-comeback',
    title: 'พูดไม่ฟัง (Comeback No Comeback)',
    subtitle: 'DICE 5th Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2025-02-14',
    coverUrl: '/src/assets/images/work_mv_twilight_1795877649422.jpg',
    description: 'ซิงเกิลลำดับที่ 5 จากอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2025-02-14T00:00:00.000Z',
    updatedAt: '2025-02-14T00:00:00.000Z',
  },
  {
    id: 'song-why',
    slug: 'why',
    title: 'ยิ่งคบยิ่งไม่รัก (Why?)',
    subtitle: 'DICE 6th Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2025-04-28',
    coverUrl: '/src/assets/images/gallery_fan_ocean_1795877650776.jpg',
    description: 'ซิงเกิลอารมณ์ลึกซึ้งลำดับที่ 6 จากอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2025-04-28T00:00:00.000Z',
    updatedAt: '2025-04-28T00:00:00.000Z',
  },
  {
    id: 'song-bang',
    slug: 'bang',
    title: 'BANG!',
    subtitle: 'DICE 7th Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2025-06-19',
    coverUrl: '/src/assets/images/hero_concert_stage_1795877648971.jpg',
    description: 'ซิงเกิลจังหวะหนักแน่นทรงพลังจากอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2025-06-19T00:00:00.000Z',
    updatedAt: '2025-06-19T00:00:00.000Z',
  },
  {
    id: 'song-your-song',
    slug: 'your-song',
    title: 'อยากแชร์เพลงรักทุกเพลงให้เธอ อยากแชร์เพลงรักให้เธอทุกวัน y(our) song',
    subtitle: 'DICE 8th Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2025-08-05',
    coverUrl: '/src/assets/images/work_album_vinyl_1795877649867.jpg',
    description: 'ซิงเกิลลำดับที่ 8 จากอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2025-08-05T00:00:00.000Z',
    updatedAt: '2025-08-05T00:00:00.000Z',
  },
  {
    id: 'song-billionaire',
    slug: 'billionaire',
    title: 'BILLIONAIRE',
    subtitle: 'DICE 9th Single',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'POSSIBILITIES (1st Studio Album)',
    releaseDate: '2025-09-01',
    coverUrl: '/src/assets/images/news_lead_showcase_1795877650029.jpg',
    description: 'ซิงเกิลลำดับที่ 9 ปิดท้ายอัลบั้ม POSSIBILITIES',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2025-09-01T00:00:00.000Z',
    updatedAt: '2025-09-01T00:00:00.000Z',
  },
  {
    id: 'song-swipe-up',
    slug: 'swipe-up',
    title: 'SWIPE UP',
    subtitle: 'DICE 1st Single Album 2 · Track 01',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'DICE 1st Single Album 2',
    releaseDate: '2026-01-15',
    coverUrl: '/src/assets/images/hero_concert_stage_1795877648971.jpg',
    description: 'เพลงเปิดจาก DICE 1st Single Album 2',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-01-15T00:00:00.000Z',
    updatedAt: '2026-01-15T00:00:00.000Z',
  },
  {
    id: 'song-not-that-bad',
    slug: 'not-that-bad',
    title: 'แค่อกยังไม่เท่าไหล่ (Not That Bad)',
    subtitle: 'DICE 1st Single Album 2 · Track 02',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'DICE 1st Single Album 2',
    releaseDate: '2026-02-10',
    coverUrl: '/src/assets/images/work_mv_twilight_1795877649422.jpg',
    description: 'ผลงานจาก DICE 1st Single Album 2',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-02-10T00:00:00.000Z',
    updatedAt: '2026-02-10T00:00:00.000Z',
  },
  {
    id: 'song-so-dern',
    slug: 'so-dern',
    title: 'โซ๊ะ เดิ้น (SO DERN)',
    subtitle: 'DICE 1st Single Album 2 · Track 03',
    artistId: 'art-dice',
    artistName: 'DICE',
    albumName: 'DICE 1st Single Album 2',
    releaseDate: '2026-03-08',
    coverUrl: '/src/assets/images/gallery_fan_ocean_1795877650776.jpg',
    description: 'เพลงจังหวะสนุกจาก DICE 1st Single Album 2',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-03-08T00:00:00.000Z',
    updatedAt: '2026-03-08T00:00:00.000Z',
  },
  {
    id: 'song-smoke',
    slug: 'smoke',
    title: 'ลองกอด (smoke)',
    subtitle: 'DICEBLUE Unit Debut Single',
    artistId: 'art-diceblue',
    artistName: 'DICEBLUE',
    albumName: 'DICEBLUE UNIT DEBUT SINGLE',
    releaseDate: '2026-07-22',
    coverUrl: '/src/assets/images/work_album_vinyl_1795877649867.jpg',
    description: 'ซิงเกิลเปิดตัวยูนิต DICEBLUE (อเล็กซ์, เจย์, จีซัง, โอโบ, ชีส)',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-07-22T00:00:00.000Z',
    updatedAt: '2026-07-22T00:00:00.000Z',
  },
  {
    id: 'song-ter',
    slug: 'ter',
    title: 'รอ SIS (TER)',
    subtitle: 'DICEBLUE Unit Single',
    artistId: 'art-diceblue',
    artistName: 'DICEBLUE',
    albumName: 'DICEBLUE UNIT DEBUT SINGLE',
    releaseDate: '2026-08-18',
    coverUrl: '/src/assets/images/news_lead_showcase_1795877650029.jpg',
    description: 'ซิงเกิลจากยูนิต DICEBLUE',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-08-18T00:00:00.000Z',
    updatedAt: '2026-08-18T00:00:00.000Z',
  },
  {
    id: 'song-lock-pao',
    slug: 'lock-pao',
    title: 'ล็อกเป้า (LOCK PAO)',
    subtitle: 'DICERED Unit Debut Single',
    artistId: 'art-dicered',
    artistName: 'DICERED',
    albumName: 'DICERED UNIT DEBUT SINGLE',
    releaseDate: '2026-07-29',
    coverUrl: '/src/assets/images/hero_concert_stage_1795877648971.jpg',
    description: 'ซิงเกิลเปิดตัวยูนิต DICERED (มิน, อาโป, แมดดอค, อ๊อตโต้, เฟรม)',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-07-29T00:00:00.000Z',
    updatedAt: '2026-07-29T00:00:00.000Z',
  },
  {
    id: 'song-teach-me',
    slug: 'teach-me',
    title: 'สอนที (Teach Me) ft. GALCHANIE',
    subtitle: 'DICERED Collaboration Single',
    artistId: 'art-dicered',
    artistName: 'DICERED ft. GALCHANIE',
    albumName: 'DICERED UNIT DEBUT SINGLE',
    releaseDate: '2026-08-25',
    coverUrl: '/src/assets/images/work_mv_twilight_1795877649422.jpg',
    description: 'ผลงานคอลแลบส์ของยูนิต DICERED ร่วมกับ GALCHANIE',
    youtubeVideoId: '',
    youtubeUrl: '',
    spotifyTrackId: '',
    spotifyUrl: '',
    createdAt: '2026-08-25T00:00:00.000Z',
    updatedAt: '2026-08-25T00:00:00.000Z',
  },
];

function createDefaultStore(): DiceChartStoreData {
  return {
    seededStarter: true,
    lastUpdated: null,
    platforms: DEFAULT_PLATFORMS.map((p) => ({ ...p })),
    artists: STARTER_ARTISTS.map((a) => ({ ...a })),
    songs: STARTER_SONGS.map((s) => ({ ...s })),
    rankings: [],
    stats: [],
    history: [],
    syncLogs: [],
    externalCharts: [],
  };
}

function sanitizeSafeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function extractYouTubeVideoId(raw: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      const seg = url.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const vParam = url.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live' || p === 'v');
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    // Not a URL
  }
  return '';
}

export function extractSpotifyTrackId(raw: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9]{22}$/.test(input)) return input;
  if (input.startsWith('spotify:track:')) {
    const id = input.slice('spotify:track:'.length);
    return /^[a-zA-Z0-9]{22}$/.test(id) ? id : '';
  }
  try {
    const url = new URL(input);
    if (url.hostname.toLowerCase().includes('spotify.com')) {
      const parts = url.pathname.split('/').filter(Boolean);
      const trackIdx = parts.findIndex((p) => p === 'track');
      if (trackIdx >= 0 && parts[trackIdx + 1] && /^[a-zA-Z0-9]{22}$/.test(parts[trackIdx + 1])) {
        return parts[trackIdx + 1];
      }
    }
  } catch {
    // Not a URL
  }
  return '';
}

function makeSlug(raw: string): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || `song-${Date.now()}`;
}

function getEnvConnectionState(platform: DiceChartPlatformSlug): {
  isConnected: boolean;
  connectionNote: string;
} {
  if (platform === 'youtube') {
    const key = (process.env.YOUTUBE_API_KEY || '').trim();
    return {
      isConnected: Boolean(key),
      connectionNote: key
        ? 'Connected via YouTube Data API v3'
        : 'Not Connected (ต้องตั้งค่า YOUTUBE_API_KEY ใน Secrets)',
    };
  }
  return {
    isConnected: true,
    connectionNote: 'Connected via Spotify Public Thailand & Global Charts (No Key Required)',
  };
}

function enrichPlatformConfigs(stored: StoredDiceChartPlatform[]): DiceChartPlatformConfig[] {
  const map = new Map(stored.map((p) => [p.platform, p]));
  return VALID_PLATFORMS.map((slug) => {
    const def = DEFAULT_PLATFORMS.find((d) => d.platform === slug)!;
    const raw = map.get(slug) || def;
    const env = getEnvConnectionState(slug);
    let lastStatus: DiceChartPlatformConfig['lastStatus'] = raw.lastStatus;
    if (!raw.enabled) {
      lastStatus = 'disabled';
    } else if (!env.isConnected) {
      lastStatus = 'not_connected';
    } else if (raw.lastStatus === 'not_connected') {
      lastStatus = 'connected';
    }
    const rawSubtitle = raw.subtitle || def.subtitle;
    const subtitle =
      slug === 'spotify' && /Spotify Web API/i.test(rawSubtitle) ? def.subtitle : rawSubtitle;
    const cleanLastError =
      env.isConnected && raw.lastError && !/SPOTIFY_CREDENTIALS_MISSING/i.test(raw.lastError)
        ? raw.lastError
        : null;
    return {
      platform: slug,
      displayName: raw.displayName || def.displayName,
      subtitle,
      enabled: raw.enabled,
      isConnected: env.isConnected,
      connectionNote: env.connectionNote,
      syncIntervalMinutes: Math.max(5, Math.min(1440, raw.syncIntervalMinutes || 60)),
      countryScope: raw.countryScope || 'TH',
      lastSyncedAt: raw.lastSyncedAt || null,
      lastStatus,
      lastError: cleanLastError,
    };
  });
}

async function fetchWithRetry(url: string, init?: RequestInit, retries = 2): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(8500),
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network error');
}

function computePeriodGrowth(
  historyPoints: DiceChartHistoryPoint[],
  latestValue: number | null
): {
  dailyGrowth: number | null;
  weeklyGrowth: number | null;
  monthlyGrowth: number | null;
} {
  if (latestValue === null || historyPoints.length === 0) {
    return { dailyGrowth: null, weeklyGrowth: null, monthlyGrowth: null };
  }
  const now = Date.now();
  const findClosestBefore = (msAgo: number): number | null => {
    const target = now - msAgo;
    let best: DiceChartHistoryPoint | null = null;
    for (const pt of historyPoints) {
      if (pt.metricValue === null) continue;
      const t = new Date(pt.recordedAt).getTime();
      if (!Number.isFinite(t)) continue;
      if (t <= target && (!best || t > new Date(best.recordedAt).getTime())) {
        best = pt;
      }
    }
    return best?.metricValue ?? null;
  };

  const dayAgo = findClosestBefore(24 * 3600_000);
  const weekAgo = findClosestBefore(7 * 24 * 3600_000);
  const monthAgo = findClosestBefore(30 * 24 * 3600_000);

  return {
    dailyGrowth: dayAgo !== null ? latestValue - dayAgo : null,
    weeklyGrowth: weekAgo !== null ? latestValue - weekAgo : null,
    monthlyGrowth: monthAgo !== null ? latestValue - monthAgo : null,
  };
}

export function registerDiceChartRoutes(deps: RegisterDiceChartDeps): void {
  const {
    app,
    diceChartFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    getSupabaseAdminClient,
    requireAdminRole,
    getAdminFromReq,
    checkRateLimit,
    sanitizeText,
  } = deps;

  let overviewCache: { expiresAt: number; payload: DiceChartOverviewResponse } | null = null;
  let syncInFlight: Promise<{
    ok: boolean;
    syncedAt: string;
    results: DiceChartSyncItemResult[];
    resultsByPlatform: Record<string, DiceChartSyncItemResult>;
  }> | null = null;
  let supabaseTablesVerified: boolean | null = null;
  let lastAutoDiscoverAttemptMs = 0;
  const sseClients = new Set<ExpressResponse>();

  const computeLatestTimestamp = (
    platforms: StoredDiceChartPlatform[],
    rankings: DiceChartRankingRecord[],
    stats: DiceChartStreamingStatRecord[],
    fallback: string | null
  ): string | null => {
    const candidates: string[] = [];
    if (fallback) candidates.push(fallback);
    for (const p of platforms) {
      if (p.lastSyncedAt) candidates.push(p.lastSyncedAt);
    }
    for (const r of rankings) {
      if (r.recordedAt) candidates.push(r.recordedAt);
    }
    for (const st of stats) {
      if (st.recordedAt) candidates.push(st.recordedAt);
    }
    let bestIso: string | null = null;
    let bestMs = -1;
    for (const iso of candidates) {
      const ms = new Date(iso).getTime();
      if (Number.isFinite(ms) && ms > bestMs) {
        bestMs = ms;
        bestIso = iso;
      }
    }
    return bestIso;
  };

  const invalidateCachesAndBroadcast = () => {
    overviewCache = null;
    const payload = `event: dice_chart_updated\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
    for (const client of sseClients) {
      try {
        if (!client.writableEnded) client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  const getActiveStorageMode = async (): Promise<'supabase' | 'local-fallback'> => {
    const sb = getSupabaseAdminClient();
    if (!sb) return 'local-fallback';
    if (supabaseTablesVerified === true) return 'supabase';
    if (supabaseTablesVerified === false) return 'local-fallback';
    try {
      const { error } = await sb.from('platforms').select('slug', { head: true, count: 'exact' });
      if (error) {
        supabaseTablesVerified = false;
        return 'local-fallback';
      }
      supabaseTablesVerified = true;
      return 'supabase';
    } catch {
      supabaseTablesVerified = false;
      return 'local-fallback';
    }
  };

  const buildApiConnectionInfo = async (
    storageMode: 'supabase' | 'local-fallback'
  ): Promise<DiceChartApiConnectionInfo[]> => {
    const defaults: Record<
      DiceChartPlatformSlug,
      {
        providerName: string;
        authMode: string;
        quotaDailyLimit: number | null;
        rateLimitRpm: number | null;
        envVarHint: string;
      }
    > = {
      youtube: {
        providerName: 'YouTube Data API v3',
        authMode: 'env_secret',
        quotaDailyLimit: 10000,
        rateLimitRpm: 60,
        envVarHint: 'YOUTUBE_API_KEY',
      },
      spotify: {
        providerName: 'Spotify Public Charts (No Key Required)',
        authMode: 'public_feed',
        quotaDailyLimit: null,
        rateLimitRpm: 60,
        envVarHint: 'Public Charts Feed (ไม่ต้องใช้ API Key)',
      },
    };
    const sbRows = new Map<string, Record<string, unknown>>();
    if (storageMode === 'supabase') {
      const sb = getSupabaseAdminClient();
      if (sb) {
        try {
          const { data } = await sb
            .from('api_connections')
            .select('platform_slug, provider_name, auth_mode, quota_daily_limit, rate_limit_rpm, last_token_refreshed_at');
          for (const row of data || []) {
            if (typeof row.platform_slug === 'string') {
              sbRows.set(row.platform_slug, row as Record<string, unknown>);
            }
          }
        } catch {
          // Non-fatal metadata read
        }
      }
    }

    return VALID_PLATFORMS.map((slug) => {
      const def = defaults[slug];
      const row = sbRows.get(slug);
      const env = getEnvConnectionState(slug);
      const isPublicSpotify = slug === 'spotify';
      return {
        platform: slug,
        providerName: isPublicSpotify
          ? def.providerName
          : (typeof row?.provider_name === 'string' && row.provider_name) || def.providerName,
        authMode: isPublicSpotify
          ? def.authMode
          : (typeof row?.auth_mode === 'string' && row.auth_mode) || def.authMode,
        quotaDailyLimit:
          typeof row?.quota_daily_limit === 'number' ? row.quota_daily_limit : def.quotaDailyLimit,
        rateLimitRpm: typeof row?.rate_limit_rpm === 'number' ? row.rate_limit_rpm : def.rateLimitRpm,
        lastTokenRefreshedAt:
          typeof row?.last_token_refreshed_at === 'string' ? row.last_token_refreshed_at : null,
        isConfigured: env.isConnected,
        envVarHint: def.envVarHint,
      };
    });
  };

  const readStore = async (): Promise<{
    data: DiceChartStoreData;
    storageMode: 'supabase' | 'local-fallback';
  }> => {
    const storageMode = await getActiveStorageMode();
    const localData = await readCloudBackedJson<DiceChartStoreData>(
      diceChartFile,
      createDefaultStore()
    );

    if (storageMode === 'supabase') {
      const sb = getSupabaseAdminClient();
      if (sb) {
        try {
          const [
            { data: sbPlatforms },
            { data: sbArtists },
            { data: sbSongs },
            { data: sbLinks },
            { data: sbRankings },
            { data: sbStats },
            { data: sbHistory },
            { data: sbLogs },
          ] = await Promise.all([
            sb.from('platforms').select('*'),
            sb.from('artists').select('*').order('is_primary', { ascending: false }),
            sb.from('songs').select('*').order('release_date', { ascending: false }),
            sb.from('song_platform_links').select('*'),
            sb.from('chart_rankings').select('*').order('rank', { ascending: true }),
            sb.from('streaming_statistics').select('*').order('recorded_at', { ascending: false }).limit(500),
            sb.from('chart_history').select('*').order('recorded_at', { ascending: true }).limit(1500),
            sb.from('sync_logs').select('*').order('created_at', { ascending: false }).limit(80),
          ]);

          if (Array.isArray(sbSongs) && sbSongs.length > 0) {
            const linksBySong = new Map<string, Record<string, { trackId: string; url: string }>>();
            for (const lnk of sbLinks || []) {
              const entry = linksBySong.get(lnk.song_id) || {};
              entry[lnk.platform_slug] = {
                trackId: lnk.platform_track_id || '',
                url: lnk.external_url || '',
              };
              linksBySong.set(lnk.song_id, entry);
            }

            const mappedPlatforms: StoredDiceChartPlatform[] =
              Array.isArray(sbPlatforms) && sbPlatforms.length > 0
                ? sbPlatforms.map((p) => ({
                    platform: p.slug as DiceChartPlatformSlug,
                    displayName: p.display_name,
                    subtitle: p.subtitle || '',
                    enabled: Boolean(p.enabled),
                    syncIntervalMinutes: p.sync_interval_minutes || 60,
                    countryScope: p.country_scope || 'TH',
                    lastSyncedAt: p.last_synced_at || null,
                    lastStatus: p.last_status || 'not_connected',
                    lastError: p.last_error || null,
                  }))
                : DEFAULT_PLATFORMS;

            const mappedRankings: DiceChartRankingRecord[] = (sbRankings || []).map((r) => ({
              id: r.id,
              songId: r.song_id,
              platform: r.platform_slug as DiceChartPlatformSlug,
              chartCategory: r.chart_category || 'Top Tracks',
              country: r.country || 'TH',
              timeframe: (r.timeframe as 'daily' | 'weekly' | 'monthly') || 'daily',
              rank: r.rank,
              previousRank: r.previous_rank ?? null,
              peakRank: r.peak_rank,
              rankDelta: r.rank_delta ?? null,
              isNew: Boolean(r.is_new),
              entryType: (r.entry_type as DiceChartEntryType) || 'api',
              metricLabel: r.metric_label || '',
              metricValue: r.metric_value ?? null,
              sourceNote: r.source_note || undefined,
              recordedAt: r.recorded_at,
            }));

            const mappedStats: DiceChartStreamingStatRecord[] = (sbStats || []).map((st) => ({
              id: st.id,
              songId: st.song_id,
              platform: st.platform_slug as DiceChartPlatformSlug,
              recordedAt: st.recorded_at,
              youtubeViews: st.youtube_views ?? null,
              youtubeLikes: st.youtube_likes ?? null,
              youtubeComments: st.youtube_comments ?? null,
              spotifyPopularity: st.spotify_popularity ?? null,
              dailyGrowth: st.daily_growth ?? null,
              weeklyGrowth: st.weekly_growth ?? null,
              monthlyGrowth: st.monthly_growth ?? null,
              entryType: (st.entry_type as DiceChartEntryType) || 'api',
              sourceNote: st.source_note || undefined,
            }));

            const mapped: DiceChartStoreData = {
              seededStarter: true,
              lastUpdated: computeLatestTimestamp(
                mappedPlatforms,
                mappedRankings,
                mappedStats,
                localData.lastUpdated || null
              ),
              platforms: mappedPlatforms,
              artists: (sbArtists || []).map((a) => ({
                id: a.id,
                name: a.name,
                unitName: a.unit_name || undefined,
                spotifyArtistId: a.spotify_artist_id || '',
                youtubeChannelId: a.youtube_channel_id || '',
                imageUrl: a.image_url || undefined,
                isPrimary: Boolean(a.is_primary),
                createdAt: a.created_at,
              })),
              songs: sbSongs.map((s) => {
                const links = linksBySong.get(s.id) || {};
                return {
                  id: s.id,
                  slug: s.slug,
                  title: s.title,
                  subtitle: s.subtitle || undefined,
                  artistId: s.artist_id,
                  artistName: s.artist_name,
                  albumName: s.album_name || '',
                  releaseDate: s.release_date || '',
                  coverUrl: s.cover_url || undefined,
                  description: s.description || undefined,
                  youtubeVideoId: links.youtube?.trackId || '',
                  youtubeUrl: links.youtube?.url || '',
                  spotifyTrackId: links.spotify?.trackId || '',
                  spotifyUrl: links.spotify?.url || '',
                  createdAt: s.created_at,
                  updatedAt: s.updated_at,
                };
              }),
              rankings: mappedRankings,
              stats: mappedStats,
              history: (sbHistory || []).map((h) => ({
                id: h.id,
                songId: h.song_id,
                platform: h.platform_slug as DiceChartPlatformSlug,
                rank: h.rank ?? null,
                metricValue: h.metric_value ?? null,
                entryType: (h.entry_type as DiceChartEntryType) || 'api',
                recordedAt: h.recorded_at,
              })),
              syncLogs: (sbLogs || []).map((lg) => ({
                id: lg.id,
                platform: lg.platform_slug as DiceChartPlatformSlug | 'all',
                status: lg.status,
                triggerType: lg.trigger_type,
                songsProcessed: lg.songs_processed ?? 0,
                recordsUpdated: lg.records_updated ?? 0,
                message: lg.message || '',
                createdAt: lg.created_at,
              })),
              externalCharts: Array.isArray(localData.externalCharts) ? localData.externalCharts : [],
            };
            return { data: mapped, storageMode };
          }
        } catch {
          // Fall back cleanly to local atomic store
        }
      }
    }

    if (!localData.seededStarter || !Array.isArray(localData.songs)) {
      const seeded = createDefaultStore();
      await writeJsonAtomic(diceChartFile, seeded, { backgroundCloudSync: true });
      return { data: seeded, storageMode };
    }

    const cleanPlatforms =
      Array.isArray(localData.platforms) && localData.platforms.length > 0
        ? localData.platforms.filter((p) => VALID_PLATFORMS.includes(p.platform))
        : DEFAULT_PLATFORMS;
    const cleanRankings = Array.isArray(localData.rankings)
      ? localData.rankings.filter((r) => VALID_PLATFORMS.includes(r.platform))
      : [];
    const cleanStats = Array.isArray(localData.stats)
      ? localData.stats.filter((s) => VALID_PLATFORMS.includes(s.platform))
      : [];

    return {
      data: {
        ...createDefaultStore(),
        ...localData,
        lastUpdated: computeLatestTimestamp(
          cleanPlatforms,
          cleanRankings,
          cleanStats,
          localData.lastUpdated || null
        ),
        platforms: cleanPlatforms,
        artists: Array.isArray(localData.artists) ? localData.artists : STARTER_ARTISTS,
        songs: Array.isArray(localData.songs) ? localData.songs : STARTER_SONGS,
        rankings: cleanRankings,
        stats: cleanStats,
        history: Array.isArray(localData.history)
          ? localData.history.filter((h) => VALID_PLATFORMS.includes(h.platform))
          : [],
        syncLogs: Array.isArray(localData.syncLogs) ? localData.syncLogs : [],
        externalCharts: Array.isArray(localData.externalCharts) ? localData.externalCharts : [],
      },
      storageMode,
    };
  };

  const persistStore = async (next: DiceChartStoreData): Promise<void> => {
    const trimmed: DiceChartStoreData = {
      ...next,
      lastUpdated: computeLatestTimestamp(
        next.platforms,
        next.rankings,
        next.stats,
        next.lastUpdated
      ),
      history: next.history.slice(-2500),
      stats: next.stats.slice(0, 800),
      syncLogs: next.syncLogs.slice(0, 120),
    };
    await writeJsonAtomic(diceChartFile, trimmed, { backgroundCloudSync: true });
    invalidateCachesAndBroadcast();
  };


  const parseIso8601DurationSec = (iso: string | undefined): number => {
    if (!iso) return 0;
    const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
    if (!m) return 0;
    return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
  };

  const normalizeSearchStr = (raw: string): string =>
    (raw || '')
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();

  const extractSongMatchVariants = (title: string): string[] => {
    const cleaned = normalizeSearchStr(title)
      .replace(/\s*(?:ft\.|feat\.|featuring)\s+.*$/i, '')
      .trim();
    const variants = new Set<string>();
    if (cleaned) variants.add(cleaned);

    const parenMatches = Array.from(cleaned.matchAll(/\(([^)]+)\)/g));
    for (const pm of parenMatches) {
      const inner = pm[1].trim();
      if (inner) {
        variants.add(inner);
        const noPunct = inner.replace(/[!?,.'"]/g, '').trim();
        if (noPunct && noPunct.length >= 4) variants.add(noPunct);
      }
    }

    const beforeParen = cleaned.replace(/\([^)]*\)/g, '').trim();
    if (beforeParen && beforeParen.length >= 2) {
      variants.add(beforeParen);
    }

    // Handle special stylized DICE titles cleanly
    if (cleaned.includes('y(our) song')) {
      variants.add('y(our) song');
      variants.add('your song');
      variants.add('อยากแชร์เพลงรัก');
    }
    if (cleaned.includes('รอ sis')) {
      variants.add('รอ sis (ter)');
      variants.add('รอ sis');
      variants.add('sister');
    }
    if (cleaned.includes('why?')) {
      variants.add('why?');
      variants.add('ยิ่งคบยิ่งไม่รัก');
    }
    if (cleaned.includes('bang!')) {
      variants.add('bang!');
      variants.add('bang');
    }

    return Array.from(variants).filter((v) => v.length >= 2);
  };

  const scoreTitleMatch = (candidateTitle: string, songTitle: string): number => {
    const cand = normalizeSearchStr(candidateTitle);
    const candAlpha = cand.replace(/[^a-z0-9\u0E00-\u0E7F\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const variants = extractSongMatchVariants(songTitle);
    let best = 0;

    for (const v of variants) {
      const hasThai = /[\u0E00-\u0E7F]/.test(v);
      const vAlpha = v.replace(/[^a-z0-9\u0E00-\u0E7F\s]/g, ' ').replace(/\s+/g, ' ').trim();
      if (cand === v || (vAlpha && candAlpha === vAlpha)) {
        best = Math.max(best, 120);
        continue;
      }
      if (hasThai && v.length >= 3 && cand.includes(v)) {
        best = Math.max(best, 100);
        continue;
      }
      if (v.includes('!') || v.includes('?')) {
        if (cand.includes(v)) {
          best = Math.max(best, 95);
          continue;
        }
      }
      if (vAlpha && (vAlpha.length >= 5 || vAlpha.includes(' '))) {
        const escaped = vAlpha.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, 'i');
        if (re.test(candAlpha)) {
          best = Math.max(best, 90);
        }
      } else if (vAlpha === 'bang' || vAlpha === 'smoke') {
        const re = new RegExp(`(?:^|\\s)${vAlpha}(?:\\s|$)`, 'i');
        if (re.test(candAlpha)) {
          best = Math.max(best, 85);
        }
      }
    }
    return best;
  };

  const decodeHtmlEntities = (raw: string): string =>
    (raw || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_m, n) => {
        const code = Number(n);
        return Number.isFinite(code) ? String.fromCharCode(code) : '';
      })
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const stripHtmlTags = (raw: string): string =>
    decodeHtmlEntities((raw || '').replace(/<[^>]+>/g, ' '));

  const parseSignedNumber = (raw: string): number | null => {
    const cleaned = (raw || '').replace(/,/g, '').replace(/\s+/g, '').trim();
    if (!cleaned || cleaned === '-' || cleaned === '=') return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  };

  const parseDeltaToken = (
    raw: string,
    rank: number
  ): { rankDelta: number | null; previousRank: number | null; isNew: boolean; isReEntry: boolean } => {
    const token = stripHtmlTags(raw).toUpperCase();
    if (!token || token === '=' || token === '-') {
      return { rankDelta: 0, previousRank: rank, isNew: false, isReEntry: false };
    }
    if (token === 'NEW') {
      return { rankDelta: null, previousRank: null, isNew: true, isReEntry: false };
    }
    if (token === 'RE' || token === 'RE-ENTRY') {
      return { rankDelta: null, previousRank: null, isNew: false, isReEntry: true };
    }
    const delta = parseSignedNumber(token);
    if (delta === null) {
      return { rankDelta: null, previousRank: null, isNew: false, isReEntry: false };
    }
    return {
      rankDelta: delta,
      previousRank: Math.max(1, rank + delta),
      isNew: false,
      isReEntry: false,
    };
  };

  const isDiceRelatedEntry = (artist: string, title: string): boolean => {
    const combined = `${artist} ${title}`;
    return /\b(?:dice|diceblue|dicered)\b/i.test(combined);
  };

  const matchCatalogSong = (
    songs: DiceChartSong[],
    title: string,
    artist: string,
    spotifyTrackId?: string,
    youtubeVideoId?: string
  ): DiceChartSong | undefined => {
    if (spotifyTrackId) {
      const bySp = songs.find((s) => s.spotifyTrackId === spotifyTrackId);
      if (bySp) return bySp;
    }
    if (youtubeVideoId) {
      const byYt = songs.find((s) => s.youtubeVideoId === youtubeVideoId);
      if (byYt) return byYt;
    }
    if (!isDiceRelatedEntry(artist, title)) return undefined;
    let bestSong: DiceChartSong | undefined;
    let bestScore = 0;
    for (const s of songs) {
      const sc = scoreTitleMatch(title, s.title);
      if (sc >= 85 && sc > bestScore) {
        bestScore = sc;
        bestSong = s;
      }
    }
    return bestSong;
  };

  const parseKworbSpotifyTable = (
    html: string,
    songs: DiceChartSong[],
    options: { isWeekly: boolean; maxRows?: number }
  ): { chartDate: string | null; entries: DiceChartExternalChartEntry[] } => {
    const dateMatch = html.match(/Last updated:\s*(20\d\d\/\d\d\/\d\d)/i) || html.match(/(20\d\d\/\d\d\/\d\d)/);
    const chartDate = dateMatch ? dateMatch[1].replace(/\//g, '-') : null;
    const rows = Array.from(html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi));
    const entries: DiceChartExternalChartEntry[] = [];
    const limit = options.maxRows || 100;

    for (let i = 1; i < rows.length && entries.length < limit; i += 1) {
      const tds = Array.from(rows[i][1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)).map((m) => m[1].trim());
      if (tds.length < 8) continue;

      const rank = parseSignedNumber(stripHtmlTags(tds[0]));
      if (!rank || rank < 1) continue;

      const deltaInfo = parseDeltaToken(tds[1], rank);
      const cellHtml = tds[2];
      const trackMatch = cellHtml.match(/<a[^>]*href="\.\.\/track\/([a-zA-Z0-9]{22})\.html"[^>]*>([\s\S]*?)<\/a>/i);
      const artistMatches = Array.from(
        cellHtml.matchAll(/<a[^>]*href="\.\.\/artist\/[^"]+"[^>]*>([\s\S]*?)<\/a>/gi)
      ).map((m) => stripHtmlTags(m[1]));

      const rawText = stripHtmlTags(cellHtml);
      const dashIdx = rawText.indexOf(' - ');
      const fallbackArtist = dashIdx > 0 ? rawText.slice(0, dashIdx).trim() : '';
      const fallbackTitle = dashIdx > 0 ? rawText.slice(dashIdx + 3).trim() : rawText;

      const spotifyTrackId = trackMatch?.[1] || undefined;
      const title = trackMatch ? stripHtmlTags(trackMatch[2]) : fallbackTitle;
      const artist = artistMatches.length > 0 ? artistMatches.join(', ') : fallbackArtist;

      const daysOrWeeks = parseSignedNumber(stripHtmlTags(tds[3]));
      const peakRank = parseSignedNumber(stripHtmlTags(tds[4]));
      const streams = parseSignedNumber(stripHtmlTags(tds[6]));
      const streamsDelta = parseSignedNumber(stripHtmlTags(tds[7]));
      const totalStreams = options.isWeekly
        ? parseSignedNumber(stripHtmlTags(tds[8] || ''))
        : parseSignedNumber(stripHtmlTags(tds[10] || ''));

      const matchedSong = matchCatalogSong(songs, title, artist, spotifyTrackId);
      const isDiceArtist = Boolean(matchedSong) || isDiceRelatedEntry(artist, title);

      entries.push({
        rank,
        previousRank: deltaInfo.previousRank,
        rankDelta: deltaInfo.rankDelta,
        isNew: deltaInfo.isNew,
        isReEntry: deltaInfo.isReEntry,
        peakRank,
        daysOnChart: daysOrWeeks,
        title,
        artist,
        metricValue: streams,
        metricDelta: streamsDelta,
        metricLabel: options.isWeekly ? 'Weekly Streams' : 'Daily Streams',
        totalValue: totalStreams,
        externalUrl: spotifyTrackId
          ? `https://open.spotify.com/track/${spotifyTrackId}`
          : 'https://open.spotify.com/playlist/37i9dQZEVXbMnz8KIWsvf9',
        coverUrl: isHealthyCoverUrl(matchedSong?.coverUrl) ? matchedSong!.coverUrl : undefined,
        spotifyTrackId,
        isDiceArtist,
        matchedDiceSongSlug: matchedSong?.slug,
      });
    }

    return { chartDate, entries };
  };

  const spotifyCoverCache = new Map<string, string>();

  const isHealthyCoverUrl = (url?: string | null): boolean =>
    Boolean(url && !url.startsWith('/src/assets/') && !/i9\.ytimg\.com\/s_p\//i.test(url));

  const resolveSpotifyCoverMap = async (
    trackIds: string[],
    existingExternalCharts?: DiceChartExternalChartFeed[]
  ): Promise<Map<string, string>> => {
    for (const feed of existingExternalCharts || []) {
      for (const entry of feed.entries || []) {
        if (entry.spotifyTrackId && isHealthyCoverUrl(entry.coverUrl)) {
          spotifyCoverCache.set(entry.spotifyTrackId, entry.coverUrl!);
        }
      }
    }

    const missingIds = Array.from(new Set(trackIds.filter(Boolean))).filter(
      (id) => !spotifyCoverCache.has(id)
    );
    if (missingIds.length > 0) {
      let cursor = 0;
      const concurrency = Math.min(16, missingIds.length);
      const worker = async () => {
        while (cursor < missingIds.length) {
          const id = missingIds[cursor];
          cursor += 1;
          try {
            const res = await fetch(
              `https://open.spotify.com/oembed?url=${encodeURIComponent(
                `https://open.spotify.com/track/${id}`
              )}`,
              {
                headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DiceChartBot/1.0)' },
                signal: AbortSignal.timeout(4500),
              }
            );
            if (!res.ok) continue;
            const json = (await res.json()) as { thumbnail_url?: string };
            if (json.thumbnail_url && isHealthyCoverUrl(json.thumbnail_url)) {
              spotifyCoverCache.set(id, json.thumbnail_url);
            }
          } catch {
            // Skip failed track artwork fetch silently
          }
        }
      };
      await Promise.all(Array.from({ length: concurrency }, () => worker()));
    }
    return spotifyCoverCache;
  };

  const fetchExternalChartsFromSources = async (
    songs: DiceChartSong[],
    targetPlatform: DiceChartPlatformSlug | 'all',
    existingExternalCharts?: DiceChartExternalChartFeed[]
  ): Promise<DiceChartExternalChartFeed[]> => {
    const nowIso = new Date().toISOString();
    const feeds: DiceChartExternalChartFeed[] = [];
    const uaHeaders = { 'User-Agent': 'Mozilla/5.0 (compatible; DiceChartBot/1.0)' };

    const tasks: Array<Promise<DiceChartExternalChartFeed | null>> = [];

    if (targetPlatform === 'all' || targetPlatform === 'spotify') {
      // 1. Spotify Daily Chart — Thailand (Top 100) with Official Top 50 Thailand Playlist Fallback
      tasks.push(
        (async (): Promise<DiceChartExternalChartFeed | null> => {
          try {
            const res = await fetchWithRetry('https://kworb.net/spotify/country/th_daily.html', {
              headers: uaHeaders,
            });
            if (res.ok) {
              const html = await res.text();
              const parsed = parseKworbSpotifyTable(html, songs, { isWeekly: false, maxRows: 100 });
              if (parsed.entries.length > 0) {
                return {
                  id: 'spotify-th-daily',
                  platform: 'spotify',
                  title: 'Spotify Daily Top Songs — Thailand',
                  subtitle: 'ชาร์ตเพลงยอดสตรีมรายวันสูงสุดในประเทศไทย (Top 100)',
                  sourceLabel: 'Spotify Charts · Thailand Daily',
                  chartDate: parsed.chartDate,
                  country: 'TH',
                  timeframe: 'daily',
                  syncedAt: nowIso,
                  totalEntries: parsed.entries.length,
                  diceHighlightCount: parsed.entries.filter((e) => e.isDiceArtist).length,
                  entries: parsed.entries,
                };
              }
            }
          } catch {
            // Fall through to Spotify official embed playlist
          }

          try {
            const embRes = await fetchWithRetry(
              'https://open.spotify.com/embed/playlist/37i9dQZEVXbMnz8KIWsvf9',
              { headers: uaHeaders }
            );
            if (!embRes.ok) return null;
            const html = await embRes.text();
            const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
            if (!m) return null;
            const nextJson = JSON.parse(m[1]) as {
              props?: {
                pageProps?: {
                  state?: {
                    data?: {
                      entity?: {
                        trackList?: Array<{
                          uri?: string;
                          title?: string;
                          subtitle?: string;
                        }>;
                      };
                    };
                  };
                };
              };
            };
            const list = nextJson?.props?.pageProps?.state?.data?.entity?.trackList || [];
            if (list.length === 0) return null;
            const entries: DiceChartExternalChartEntry[] = list.map((t, idx) => {
              const spId = extractSpotifyTrackId(t.uri || '');
              const title = decodeHtmlEntities(t.title || '');
              const artist = decodeHtmlEntities(t.subtitle || '');
              const matchedSong = matchCatalogSong(songs, title, artist, spId || undefined);
              return {
                rank: idx + 1,
                previousRank: null,
                rankDelta: null,
                isNew: false,
                peakRank: null,
                daysOnChart: null,
                title,
                artist,
                metricValue: null,
                metricDelta: null,
                metricLabel: 'Chart Position',
                totalValue: null,
                externalUrl: spId
                  ? `https://open.spotify.com/track/${spId}`
                  : 'https://open.spotify.com/playlist/37i9dQZEVXbMnz8KIWsvf9',
                coverUrl: isHealthyCoverUrl(matchedSong?.coverUrl)
                  ? matchedSong!.coverUrl
                  : undefined,
                spotifyTrackId: spId || undefined,
                isDiceArtist: Boolean(matchedSong) || isDiceRelatedEntry(artist, title),
                matchedDiceSongSlug: matchedSong?.slug,
              };
            });
            return {
              id: 'spotify-th-daily',
              platform: 'spotify',
              title: 'Spotify Top 50 — Thailand',
              subtitle: 'เพลย์ลิสต์ชาร์ต Top 50 อย่างเป็นทางการของประเทศไทย',
              sourceLabel: 'Spotify Official Playlist · Top 50 Thailand',
              chartDate: nowIso.slice(0, 10),
              country: 'TH',
              timeframe: 'daily',
              syncedAt: nowIso,
              totalEntries: entries.length,
              diceHighlightCount: entries.filter((e) => e.isDiceArtist).length,
              entries,
            };
          } catch {
            return null;
          }
        })()
      );

      // 2. Spotify Weekly Chart — Thailand (Top 100)
      tasks.push(
        (async (): Promise<DiceChartExternalChartFeed | null> => {
          try {
            const res = await fetchWithRetry('https://kworb.net/spotify/country/th_weekly.html', {
              headers: uaHeaders,
            });
            if (!res.ok) return null;
            const html = await res.text();
            const parsed = parseKworbSpotifyTable(html, songs, { isWeekly: true, maxRows: 100 });
            if (parsed.entries.length === 0) return null;
            return {
              id: 'spotify-th-weekly',
              platform: 'spotify',
              title: 'Spotify Weekly Top Songs — Thailand',
              subtitle: 'ชาร์ตเพลงยอดสตรีมรายสัปดาห์สูงสุดในประเทศไทย',
              sourceLabel: 'Spotify Charts · Thailand Weekly',
              chartDate: parsed.chartDate,
              country: 'TH',
              timeframe: 'weekly',
              syncedAt: nowIso,
              totalEntries: parsed.entries.length,
              diceHighlightCount: parsed.entries.filter((e) => e.isDiceArtist).length,
              entries: parsed.entries,
            };
          } catch {
            return null;
          }
        })()
      );
    }

    if (targetPlatform === 'all' || targetPlatform === 'youtube') {
      // 3. YouTube Music Charts — Thailand Weekly Top 100 Songs (charts.youtube.com/charts/TopSongs/th/weekly)
      tasks.push(
        (async (): Promise<DiceChartExternalChartFeed | null> => {
          const YT_CHARTS_BROWSER_UA =
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
          const TH_WEEKLY_TOP_SONGS_PLAYLIST_ID = 'PL4fGSI1pDJn5gHpWhR17s41BbppFJFf08';
          const TH_WEEKLY_BROWSE_ID = `VL${TH_WEEKLY_TOP_SONGS_PLAYLIST_ID}`;
          const YT_CHARTS_SOURCE_URL = 'https://charts.youtube.com/charts/TopSongs/th/weekly';

          const parsePlaylistUpdatedIso = (playlistHtml: string): string => {
            const fallbackDate = nowIso.slice(0, 10);
            try {
              const initMatch = playlistHtml.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
              if (!initMatch) return fallbackDate;
              const initData = JSON.parse(initMatch[1]) as {
                sidebar?: {
                  playlistSidebarRenderer?: {
                    items?: Array<{
                      playlistSidebarPrimaryInfoRenderer?: {
                        stats?: Array<{
                          simpleText?: string;
                          runs?: Array<{ text?: string }>;
                        }>;
                      };
                    }>;
                  };
                };
              };
              const stats =
                initData?.sidebar?.playlistSidebarRenderer?.items?.[0]?.playlistSidebarPrimaryInfoRenderer
                  ?.stats || [];
              const statTexts = stats
                .map((s) => s.simpleText || (s.runs || []).map((r) => r.text || '').join(''))
                .filter(Boolean);
              const updatedText = statTexts.find((t) => /updated|อัปเดต/i.test(t)) || '';
              if (!updatedText) return fallbackDate;
              if (/today|วันนี้/i.test(updatedText)) return fallbackDate;
              if (/yesterday|เมื่อวาน/i.test(updatedText)) {
                return new Date(Date.now() - 24 * 3600_000).toISOString().slice(0, 10);
              }
              const daysAgoMatch = updatedText.match(/(\d+)\s*days?\s*ago/i);
              if (daysAgoMatch) {
                const days = Number(daysAgoMatch[1]);
                if (Number.isFinite(days) && days >= 0 && days < 60) {
                  return new Date(Date.now() - days * 24 * 3600_000).toISOString().slice(0, 10);
                }
              }
              const dateTextMatch = updatedText.match(/([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})/);
              if (dateTextMatch) {
                const parsed = new Date(dateTextMatch[1]);
                if (!Number.isNaN(parsed.getTime())) {
                  return parsed.toISOString().slice(0, 10);
                }
              }
            } catch {
              // Fallback to today
            }
            return fallbackDate;
          };

          try {
            const chartsShellRes = await fetchWithRetry('https://music.youtube.com/charts', {
              headers: {
                'User-Agent': YT_CHARTS_BROWSER_UA,
                'Accept-Language': 'en-US,en;q=0.9',
              },
            });
            if (!chartsShellRes.ok) return null;
            const shellHtml = await chartsShellRes.text();
            const innertubeKey = shellHtml.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
            const clientVersion =
              shellHtml.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || '1.20261208.11.00';
            if (!innertubeKey) return null;

            const [browseSettled, playlistHtmlSettled] = await Promise.allSettled([
              fetchWithRetry(
                `https://music.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(
                  innertubeKey
                )}&prettyPrint=false`,
                {
                  method: 'POST',
                  headers: {
                    'User-Agent': YT_CHARTS_BROWSER_UA,
                    'Content-Type': 'application/json',
                    Origin: 'https://music.youtube.com',
                    Referer: 'https://music.youtube.com/charts',
                  },
                  body: JSON.stringify({
                    context: {
                      client: {
                        clientName: 'WEB_REMIX',
                        clientVersion,
                        hl: 'en',
                        gl: 'TH',
                      },
                    },
                    browseId: TH_WEEKLY_BROWSE_ID,
                  }),
                }
              ),
              fetchWithRetry(
                `https://www.youtube.com/playlist?list=${TH_WEEKLY_TOP_SONGS_PLAYLIST_ID}`,
                {
                  headers: {
                    'User-Agent': YT_CHARTS_BROWSER_UA,
                    'Accept-Language': 'en-US,en;q=0.9',
                  },
                }
              ),
            ]);

            if (browseSettled.status !== 'fulfilled' || !browseSettled.value.ok) return null;
            const browseData = (await browseSettled.value.json()) as {
              contents?: {
                twoColumnBrowseResultsRenderer?: {
                  secondaryContents?: {
                    sectionListRenderer?: {
                      contents?: Array<{
                        musicPlaylistShelfRenderer?: {
                          contents?: Array<{
                            musicResponsiveListItemRenderer?: {
                              thumbnail?: {
                                musicThumbnailRenderer?: {
                                  thumbnail?: {
                                    thumbnails?: Array<{ url?: string; width?: number }>;
                                  };
                                };
                              };
                              flexColumns?: Array<{
                                musicResponsiveListItemFlexColumnRenderer?: {
                                  text?: {
                                    runs?: Array<{ text?: string }>;
                                  };
                                };
                              }>;
                              customIndexColumn?: {
                                musicCustomIndexColumnRenderer?: {
                                  text?: { runs?: Array<{ text?: string }> };
                                  icon?: { iconType?: string };
                                };
                              };
                              playlistItemData?: { videoId?: string };
                            };
                          }>;
                        };
                      }>;
                    };
                  };
                };
              };
            };

            const shelfItems =
              browseData?.contents?.twoColumnBrowseResultsRenderer?.secondaryContents
                ?.sectionListRenderer?.contents?.[0]?.musicPlaylistShelfRenderer?.contents || [];
            if (shelfItems.length === 0) return null;

            const chartDate =
              playlistHtmlSettled.status === 'fulfilled' && playlistHtmlSettled.value.ok
                ? parsePlaylistUpdatedIso(await playlistHtmlSettled.value.text())
                : nowIso.slice(0, 10);

            const rawEntries: Array<{
              rank: number;
              rankDirection: 'up' | 'down' | 'same';
              title: string;
              artist: string;
              videoId?: string;
              coverUrl?: string;
            }> = [];

            for (let idx = 0; idx < shelfItems.length && rawEntries.length < 100; idx += 1) {
              const item = shelfItems[idx]?.musicResponsiveListItemRenderer;
              if (!item) continue;

              const rawRankStr = (
                item.customIndexColumn?.musicCustomIndexColumnRenderer?.text?.runs || []
              )
                .map((r) => r.text || '')
                .join('')
                .trim();
              const rank = parseSignedNumber(rawRankStr) || idx + 1;
              const iconType = item.customIndexColumn?.musicCustomIndexColumnRenderer?.icon?.iconType || '';
              const rankDirection: 'up' | 'down' | 'same' =
                iconType === 'ARROW_DROP_UP'
                  ? 'up'
                  : iconType === 'ARROW_DROP_DOWN'
                    ? 'down'
                    : 'same';

              const title = decodeHtmlEntities(
                (item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [])
                  .map((r) => r.text || '')
                  .join('')
                  .trim()
              );
              if (!title) continue;

              const artist = decodeHtmlEntities(
                (item.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [])
                  .map((r) => r.text || '')
                  .join('')
                  .trim()
              );

              const videoId = item.playlistItemData?.videoId || undefined;
              const thumbs = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
              const bestThumb =
                thumbs.length > 0 ? thumbs[thumbs.length - 1]?.url : undefined;
              const coverUrl =
                bestThumb ||
                (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : undefined);

              rawEntries.push({
                rank,
                rankDirection,
                title,
                artist,
                videoId,
                coverUrl,
              });
            }

            if (rawEntries.length === 0) return null;

            // Optionally enrich real total YouTube views via YouTube Data API v3 (2 batch calls for 100 items)
            const ytApiKey = (process.env.YOUTUBE_API_KEY || '').trim();
            const viewsByVideoId = new Map<string, number>();
            if (ytApiKey) {
              const uniqueIds = Array.from(
                new Set(
                  rawEntries
                    .map((e) => e.videoId)
                    .filter((id): id is string => Boolean(id && /^[a-zA-Z0-9_-]{11}$/.test(id)))
                )
              );
              for (let i = 0; i < uniqueIds.length; i += 50) {
                const batchIds = uniqueIds.slice(i, i + 50);
                try {
                  const vRes = await fetchWithRetry(
                    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(
                      batchIds.join(',')
                    )}&key=${encodeURIComponent(ytApiKey)}`
                  );
                  if (!vRes.ok) continue;
                  const vJson = (await vRes.json()) as {
                    items?: Array<{ id?: string; statistics?: { viewCount?: string } }>;
                  };
                  for (const v of vJson.items || []) {
                    if (!v.id) continue;
                    const count = Number(v.statistics?.viewCount);
                    if (Number.isFinite(count) && count > 0) {
                      viewsByVideoId.set(v.id, count);
                    }
                  }
                } catch {
                  // Continue even if view enrichment partially fails
                }
              }
            }

            const hasEnrichedViews = viewsByVideoId.size > 0;
            const entries: DiceChartExternalChartEntry[] = rawEntries.map((item) => {
              const matchedSong = matchCatalogSong(
                songs,
                item.title,
                item.artist,
                undefined,
                item.videoId
              );
              const isDiceArtist =
                Boolean(matchedSong) || isDiceRelatedEntry(item.artist, item.title);
              const catalogCover = isHealthyCoverUrl(matchedSong?.coverUrl)
                ? matchedSong!.coverUrl
                : undefined;
              const healthyItemCover = isHealthyCoverUrl(item.coverUrl)
                ? item.coverUrl
                : item.videoId
                  ? `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`
                  : undefined;

              return {
                rank: item.rank,
                previousRank: null,
                rankDelta: null,
                rankDirection: item.rankDirection,
                isNew: false,
                isReEntry: false,
                peakRank: null,
                daysOnChart: null,
                title: item.title,
                artist: item.artist,
                metricValue: item.videoId ? (viewsByVideoId.get(item.videoId) ?? null) : null,
                metricDelta: null,
                metricLabel: hasEnrichedViews ? 'YouTube Views' : 'Chart Position',
                totalValue: null,
                externalUrl: item.videoId
                  ? `https://www.youtube.com/watch?v=${item.videoId}`
                  : YT_CHARTS_SOURCE_URL,
                coverUrl: healthyItemCover || catalogCover,
                youtubeVideoId: item.videoId || matchedSong?.youtubeVideoId || undefined,
                isDiceArtist,
                matchedDiceSongSlug: matchedSong?.slug,
              };
            });

            return {
              id: 'youtube-th-weekly',
              platform: 'youtube',
              title: 'YouTube Music Charts — Top Songs Thailand (Weekly)',
              subtitle: 'เพลงยอดนิยม 100 อันดับในประเทศไทย · รายสัปดาห์',
              sourceLabel: 'YouTube Music Charts · Top Songs Thailand (Weekly)',
              sourceUrl: YT_CHARTS_SOURCE_URL,
              chartDate,
              country: 'TH',
              timeframe: 'weekly',
              syncedAt: nowIso,
              totalEntries: entries.length,
              diceHighlightCount: entries.filter((e) => e.isDiceArtist).length,
              entries,
            };
          } catch {
            return null;
          }
        })()
      );
    }

    const settled = await Promise.allSettled(tasks);
    for (const item of settled) {
      if (item.status === 'fulfilled' && item.value) {
        feeds.push(item.value);
      }
    }

    const spotifyIdsToResolve: string[] = [];
    for (const feed of feeds) {
      if (feed.platform !== 'spotify') continue;
      for (const entry of feed.entries) {
        if (entry.spotifyTrackId) {
          spotifyIdsToResolve.push(entry.spotifyTrackId);
        }
      }
    }
    if (spotifyIdsToResolve.length > 0) {
      const coverMap = await resolveSpotifyCoverMap(spotifyIdsToResolve, existingExternalCharts);
      for (const feed of feeds) {
        if (feed.platform !== 'spotify') continue;
        feed.entries = feed.entries.map((entry) => {
          const spCover = entry.spotifyTrackId ? coverMap.get(entry.spotifyTrackId) : undefined;
          return spCover
            ? { ...entry, coverUrl: spCover }
            : entry;
        });
      }
    }

    return sortExternalFeeds(feeds);
  };

  const autoDiscoverOfficialTrackLinks = async (options?: {
    overwrite?: boolean;
    targetPlatform?: DiceChartPlatformSlug | 'all';
  }): Promise<{
    youtubeLinked: number;
    spotifyLinked: number;
    details: string[];
  }> => {
    return await withFileLock('dice-chart-store', async () => {
      const { data: store, storageMode } = await readStore();
      const sb = storageMode === 'supabase' ? getSupabaseAdminClient() : null;
      const nowIso = new Date().toISOString();
      const overwrite = Boolean(options?.overwrite);
      const target = options?.targetPlatform || 'all';
      const details: string[] = [];
      let youtubeLinked = 0;
      let spotifyLinked = 0;

      // ------------------------------------------------------------------
      // 1. Official YouTube Discovery (@DICE.SONRAY & @SONRAYMUSIC uploads)
      // ------------------------------------------------------------------
      const ytEnv = getEnvConnectionState('youtube');
      if ((target === 'all' || target === 'youtube') && ytEnv.isConnected) {
        const ytSongsNeeded = store.songs.filter(
          (s) => overwrite || !s.youtubeVideoId || !/^[a-zA-Z0-9_-]{11}$/.test(s.youtubeVideoId)
        );
        if (ytSongsNeeded.length > 0) {
          try {
            const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
            const channelCandidates: Array<{ handle: string; requireArtistInTitle: boolean }> = [
              { handle: 'DICE.SONRAY', requireArtistInTitle: false },
              { handle: 'TADALABELS', requireArtistInTitle: true },
              { handle: 'SONRAYMUSIC', requireArtistInTitle: true },
            ];

            interface YtUploadItem {
              videoId: string;
              title: string;
              thumbnail?: string;
              requireArtistMatch: boolean;
            }
            const uploads: YtUploadItem[] = [];
            const seenIds = new Set<string>();

            for (const ch of channelCandidates) {
              const chRes = await fetchWithRetry(
                `https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&forHandle=${encodeURIComponent(
                  ch.handle
                )}&key=${encodeURIComponent(apiKey)}`
              );
              if (!chRes.ok) continue;
              const chJson = (await chRes.json()) as {
                items?: Array<{
                  id: string;
                  contentDetails?: { relatedPlaylists?: { uploads?: string } };
                }>;
              };
              const channelItem = chJson.items?.[0];
              if (!channelItem) continue;

              if (ch.handle === 'DICE.SONRAY') {
                const diceArtist = store.artists.find((a) => a.id === 'art-dice');
                if (diceArtist && (!diceArtist.youtubeChannelId || diceArtist.youtubeChannelId.startsWith('@'))) {
                  diceArtist.youtubeChannelId = channelItem.id;
                  if (sb) {
                    await sb
                      .from('artists')
                      .update({ youtube_channel_id: channelItem.id })
                      .eq('id', diceArtist.id);
                  }
                }
              }

              const uploadsPlaylistId = channelItem.contentDetails?.relatedPlaylists?.uploads;
              if (!uploadsPlaylistId) continue;

              let pageToken = '';
              for (let page = 0; page < 12; page += 1) {
                const qs = new URLSearchParams({
                  part: 'snippet',
                  maxResults: '50',
                  playlistId: uploadsPlaylistId,
                  key: apiKey,
                });
                if (pageToken) qs.set('pageToken', pageToken);
                const plRes = await fetchWithRetry(
                  `https://www.googleapis.com/youtube/v3/playlistItems?${qs.toString()}`
                );
                if (!plRes.ok) break;
                const plJson = (await plRes.json()) as {
                  nextPageToken?: string;
                  items?: Array<{
                    snippet?: {
                      title?: string;
                      resourceId?: { videoId?: string };
                      thumbnails?: {
                        maxres?: { url?: string };
                        high?: { url?: string };
                        medium?: { url?: string };
                      };
                    };
                  }>;
                };
                for (const item of plJson.items || []) {
                  const vid = item.snippet?.resourceId?.videoId || '';
                  const vTitle = item.snippet?.title || '';
                  if (!vid || !vTitle || seenIds.has(vid)) continue;
                  seenIds.add(vid);
                  uploads.push({
                    videoId: vid,
                    title: vTitle,
                    thumbnail:
                      item.snippet?.thumbnails?.maxres?.url ||
                      item.snippet?.thumbnails?.high?.url ||
                      item.snippet?.thumbnails?.medium?.url,
                    requireArtistMatch: ch.requireArtistInTitle,
                  });
                }
                if (!plJson.nextPageToken) break;
                pageToken = plJson.nextPageToken;
              }
            }

            // Rank candidate videos per needed song, then batch-verify durations (>= 55s)
            const candidateIdsToCheck = new Set<string>();
            const rankedCandidatesBySong = new Map<string, Array<{ item: YtUploadItem; score: number }>>();

            for (const song of ytSongsNeeded) {
              const scored: Array<{ item: YtUploadItem; score: number }> = [];
              const artistTokens = normalizeSearchStr(song.artistName)
                .replace(/ft\..*$/i, '')
                .split(/\s+/)
                .filter(Boolean);

              for (const up of uploads) {
                const tScore = scoreTitleMatch(up.title, song.title);
                if (tScore <= 0) continue;
                const lower = normalizeSearchStr(up.title);
                if (up.requireArtistMatch) {
                  const hasArtist =
                    artistTokens.some((tok) => lower.includes(tok)) || lower.includes('dice');
                  if (!hasArtist) continue;
                }

                let bonus = 0;
                if (/\bofficial\s*m\/?v\b|\bofficial\s*music\s*video\b/i.test(lower)) bonus += 130;
                else if (/\bm\/?v\b|\bmusic video\b/i.test(lower)) bonus += 85;
                else if (/\bperformance\s*video\b/i.test(lower)) bonus += 40;
                else if (/\bstudio\s*recording\b/i.test(lower)) bonus += 28;
                else if (/\bofficial\s*audio\b/i.test(lower)) bonus += 25;
                else if (/\bvisualizer\b/i.test(lower)) bonus += 15;
                else if (/\blyric\b/i.test(lower)) bonus += 10;

                // Match unit attribution cleanly (prevent DICERED/DICEBLUE/BUSDICE live clips from overriding DICE Official MV)
                if (song.artistId === 'art-dice') {
                  if (/\bdiceblue\b|\bdicered\b|\bbusdice\b/i.test(lower)) bonus -= 75;
                  else if (/\bdice\b/i.test(lower)) bonus += 20;
                } else if (song.artistId === 'art-diceblue') {
                  if (/\bdiceblue\b/i.test(lower)) bonus += 30;
                } else if (song.artistId === 'art-dicered') {
                  if (/\bdicered\b/i.test(lower)) bonus += 30;
                }

                if (/\bteaser\b|\btrailer\b/i.test(lower)) bonus -= 160;
                if (/\bbehind\b|\bmaking\b|\breaction\b|\bhighlight\b|\bchallenge\b/i.test(lower)) bonus -= 130;
                if (/#?shorts\b/i.test(lower)) bonus -= 120;
                if (/\bfancam\b|\brehearsal\b/i.test(lower)) bonus -= 90;
                if (/\bstage performance\b|\bshowcase\b|\blive session\b/i.test(lower)) bonus -= 65;
                if (/\bdance practice\b/i.test(lower)) bonus -= 50;
                if (/\blive\b|\bcover\b|\bsped up\b|\binstrumental\b/i.test(lower)) bonus -= 40;

                if (!up.requireArtistMatch) bonus += 10;
                const totalScore = tScore + bonus;
                if (totalScore > 20) {
                  scored.push({ item: up, score: totalScore });
                }
              }

              scored.sort((a, b) => b.score - a.score);
              const topSlice = scored.slice(0, 6);
              if (topSlice.length > 0) {
                rankedCandidatesBySong.set(song.id, topSlice);
                for (const c of topSlice) candidateIdsToCheck.add(c.item.videoId);
              }
            }

            const durationByVideoId = new Map<string, number>();
            const viewsByVideoId = new Map<string, number>();
            const checkIds = Array.from(candidateIdsToCheck);
            for (let i = 0; i < checkIds.length; i += 50) {
              const batchIds = checkIds.slice(i, i + 50).join(',');
              const vRes = await fetchWithRetry(
                `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics&id=${encodeURIComponent(
                  batchIds
                )}&key=${encodeURIComponent(apiKey)}`
              );
              if (vRes.ok) {
                const vJson = (await vRes.json()) as {
                  items?: Array<{
                    id: string;
                    contentDetails?: { duration?: string };
                    statistics?: { viewCount?: string };
                  }>;
                };
                for (const vi of vJson.items || []) {
                  durationByVideoId.set(vi.id, parseIso8601DurationSec(vi.contentDetails?.duration));
                  viewsByVideoId.set(vi.id, Number(vi.statistics?.viewCount || 0));
                }
              }
            }

            for (const song of ytSongsNeeded) {
              const cands = rankedCandidatesBySong.get(song.id);
              if (!cands || cands.length === 0) continue;

              // Prefer >= 55s videos (full MVs/tracks, not 15s teasers or YouTube Shorts)
              const fullLen = cands.filter((c) => (durationByVideoId.get(c.item.videoId) || 0) >= 55);
              const chosen = (fullLen.length > 0 ? fullLen : cands)[0].item;

              song.youtubeVideoId = chosen.videoId;
              song.youtubeUrl = `https://www.youtube.com/watch?v=${chosen.videoId}`;
              if (chosen.thumbnail && (!song.coverUrl || song.coverUrl.startsWith('/src/assets/'))) {
                song.coverUrl = chosen.thumbnail;
              }
              song.updatedAt = nowIso;
              youtubeLinked += 1;

              if (sb) {
                await sb
                  .from('songs')
                  .update({ cover_url: song.coverUrl || null, updated_at: nowIso })
                  .eq('id', song.id);
                await sb.from('song_platform_links').upsert({
                  id: `lnk-yt-${song.id}`,
                  song_id: song.id,
                  platform_slug: 'youtube',
                  platform_track_id: chosen.videoId,
                  external_url: song.youtubeUrl,
                  is_active: true,
                });
              }
            }
            details.push(`YouTube (MV-V2 @DICE.SONRAY + @TADALABELS): ผูกวิดีโอทางการได้ ${youtubeLinked}/${ytSongsNeeded.length} เพลง`);
          } catch (err) {
            details.push(`YouTube discovery error: ${err instanceof Error ? err.message : 'failed'}`);
          }
        }
      }

      // ------------------------------------------------------------------
      // 2. Keyless Spotify Discovery (Public Thailand Charts & oEmbed)
      // ------------------------------------------------------------------
      if (target === 'all' || target === 'spotify') {
        const spSongsNeeded = store.songs.filter(
          (s) => overwrite || !s.spotifyTrackId || !/^[a-zA-Z0-9]{22}$/.test(s.spotifyTrackId)
        );
        if (spSongsNeeded.length > 0) {
          try {
            const spFeeds = await fetchExternalChartsFromSources(store.songs, 'spotify');
            const chartEntries = spFeeds.flatMap((f) => f.entries);

            for (const song of spSongsNeeded) {
              let resolvedId = song.spotifyUrl ? extractSpotifyTrackId(song.spotifyUrl) : '';
              let resolvedUrl =
                song.spotifyUrl ||
                (resolvedId ? `https://open.spotify.com/track/${resolvedId}` : '');

              if (!resolvedId) {
                const hit = chartEntries.find(
                  (entry) =>
                    Boolean(entry.spotifyTrackId) &&
                    (entry.matchedDiceSongSlug === song.slug ||
                      matchCatalogSong([song], entry.title, entry.artist, entry.spotifyTrackId)?.id === song.id)
                );
                if (hit?.spotifyTrackId) {
                  resolvedId = hit.spotifyTrackId;
                  resolvedUrl = hit.externalUrl || `https://open.spotify.com/track/${hit.spotifyTrackId}`;
                }
              }

              if (!resolvedId) continue;

              song.spotifyTrackId = resolvedId;
              song.spotifyUrl = resolvedUrl || `https://open.spotify.com/track/${resolvedId}`;

              // Enrich cover artwork via keyless Spotify oEmbed when using placeholder art
              if (!song.coverUrl || song.coverUrl.startsWith('/src/assets/')) {
                try {
                  const oeRes = await fetchWithRetry(
                    `https://open.spotify.com/oembed?url=${encodeURIComponent(song.spotifyUrl)}`
                  );
                  if (oeRes.ok) {
                    const oe = (await oeRes.json()) as { thumbnail_url?: string };
                    if (oe.thumbnail_url) song.coverUrl = oe.thumbnail_url;
                  }
                } catch {
                  // Non-fatal oEmbed lookup
                }
              }

              song.updatedAt = nowIso;
              spotifyLinked += 1;

              if (sb) {
                await sb
                  .from('songs')
                  .update({ cover_url: song.coverUrl || null, updated_at: nowIso })
                  .eq('id', song.id);
                await sb.from('song_platform_links').upsert({
                  id: `lnk-sp-${song.id}`,
                  song_id: song.id,
                  platform_slug: 'spotify',
                  platform_track_id: resolvedId,
                  external_url: song.spotifyUrl,
                  is_active: true,
                });
              }
            }

            details.push(
              `Spotify (Public Charts): จับคู่เพลงจากชาร์ตสาธารณะได้ ${spotifyLinked}/${spSongsNeeded.length} เพลง`
            );
          } catch (err) {
            details.push(`Spotify public discovery error: ${err instanceof Error ? err.message : 'failed'}`);
          }
        }
      }

      if (youtubeLinked > 0 || spotifyLinked > 0) {
        const logEntry: DiceChartSyncLog = {
          id: `log-discover-${Date.now()}`,
          platform: target,
          status: 'success',
          triggerType: 'manual',
          songsProcessed: store.songs.length,
          recordsUpdated: youtubeLinked + spotifyLinked,
          message: details.join(' · ') || 'Auto-discover completed',
          createdAt: nowIso,
        };
        store.syncLogs.unshift(logEntry);
        store.lastUpdated = nowIso;
        if (sb) {
          await sb.from('sync_logs').insert({
            id: logEntry.id,
            platform_slug: logEntry.platform,
            status: logEntry.status,
            trigger_type: logEntry.triggerType,
            songs_processed: logEntry.songsProcessed,
            records_updated: logEntry.recordsUpdated,
            message: logEntry.message,
            created_at: logEntry.createdAt,
          });
        }
        await persistStore(store);
      }

      return { youtubeLinked, spotifyLinked, details };
    });
  };

  const runPlatformSync = async (
    targetPlatform: DiceChartPlatformSlug | 'all',
    triggerType: 'scheduled' | 'manual'
  ): Promise<{
    ok: boolean;
    syncedAt: string;
    results: DiceChartSyncItemResult[];
    resultsByPlatform: Record<string, DiceChartSyncItemResult>;
  }> => {
    if (syncInFlight) return syncInFlight;

    syncInFlight = (async () => {
      // Automatically discover official YouTube IDs for unlinked songs when needed
      try {
        const pre = await readStore();
        const linkedYtCount = pre.data.songs.filter(
          (s) => s.youtubeVideoId && /^[a-zA-Z0-9_-]{11}$/.test(s.youtubeVideoId)
        ).length;
        const needsYt =
          (targetPlatform === 'all' || targetPlatform === 'youtube') &&
          getEnvConnectionState('youtube').isConnected &&
          linkedYtCount < pre.data.songs.length;
        const cooldownExpired = Date.now() - lastAutoDiscoverAttemptMs > 6 * 3600_000;
        if (needsYt && (triggerType === 'manual' || linkedYtCount === 0 || cooldownExpired)) {
          lastAutoDiscoverAttemptMs = Date.now();
          await autoDiscoverOfficialTrackLinks({ targetPlatform: 'youtube' });
        }
      } catch {
        // Continue to standard sync even if discovery partially fails
      }

      // Fetch fresh external real-world charts (Spotify Thailand Daily/Weekly, YouTube TH Weekly)
      let freshlyFetchedExternal: DiceChartExternalChartFeed[] = [];
      try {
        const preStore = await readStore();
        freshlyFetchedExternal = await fetchExternalChartsFromSources(
          preStore.data.songs,
          targetPlatform,
          preStore.data.externalCharts
        );
      } catch {
        freshlyFetchedExternal = [];
      }

      return await withFileLock('dice-chart-store', async () => {
        const { data: store } = await readStore();
        const sb = (await getActiveStorageMode()) === 'supabase' ? getSupabaseAdminClient() : null;
        const nowIso = new Date().toISOString();

        // Repair any expired i9.ytimg.com/s_p/ catalog covers using resolved Spotify/YouTube artwork
        for (const song of store.songs) {
          if (!isHealthyCoverUrl(song.coverUrl)) {
            const spCover = song.spotifyTrackId ? spotifyCoverCache.get(song.spotifyTrackId) : undefined;
            const ytThumb =
              song.youtubeVideoId && /^[a-zA-Z0-9_-]{11}$/.test(song.youtubeVideoId)
                ? `https://i.ytimg.com/vi/${song.youtubeVideoId}/hqdefault.jpg`
                : '';
            const replacement = spCover || ytThumb;
            if (replacement) {
              song.coverUrl = replacement;
              song.updatedAt = nowIso;
              if (sb) {
                await sb
                  .from('songs')
                  .update({ cover_url: replacement, updated_at: nowIso })
                  .eq('id', song.id);
              }
            }
          }
        }

        if (freshlyFetchedExternal.length > 0) {
          const updatedIds = new Set(freshlyFetchedExternal.map((f) => f.id));
          const retained = (store.externalCharts || []).filter(
            (f) => ALLOWED_EXTERNAL_CHART_IDS.has(f.id) && !updatedIds.has(f.id)
          );
          store.externalCharts = sortExternalFeeds([...freshlyFetchedExternal, ...retained]);
        } else {
          store.externalCharts = sortExternalFeeds(
            (store.externalCharts || []).filter((f) => ALLOWED_EXTERNAL_CHART_IDS.has(f.id))
          );
        }

        const resultsList: DiceChartSyncItemResult[] = [];
        const resultsByPlatform: Record<string, DiceChartSyncItemResult> = {};
        const targets: DiceChartPlatformSlug[] =
          targetPlatform === 'all' ? ['youtube', 'spotify'] : [targetPlatform];

        const recordSyncResult = (item: DiceChartSyncItemResult) => {
          resultsList.push(item);
          resultsByPlatform[item.platform] = item;
        };

        const insertSbLog = async (logEntry: DiceChartSyncLog) => {
          if (!sb) return;
          await sb.from('sync_logs').insert({
            id: logEntry.id,
            platform_slug: logEntry.platform,
            status: logEntry.status,
            trigger_type: logEntry.triggerType,
            songs_processed: logEntry.songsProcessed,
            records_updated: logEntry.recordsUpdated,
            message: logEntry.message,
            created_at: logEntry.createdAt,
          });
        };

        for (const platSlug of targets) {
          const platIdx = store.platforms.findIndex((p) => p.platform === platSlug);
          if (platIdx < 0) continue;
          const plat = store.platforms[platIdx];

          if (!plat.enabled) {
            recordSyncResult({
              platform: platSlug,
              status: 'disabled',
              updated: 0,
              message: `${plat.displayName} ถูกปิดใช้งานอยู่`,
            });
            continue;
          }

          const envState = getEnvConnectionState(platSlug);
          if (!envState.isConnected) {
            store.platforms[platIdx] = {
              ...plat,
              lastStatus: 'not_connected',
              lastError: null,
            };
            const logEntry: DiceChartSyncLog = {
              id: `log-${platSlug}-${Date.now()}`,
              platform: platSlug,
              status: 'skipped',
              triggerType,
              songsProcessed: 0,
              recordsUpdated: 0,
              message: envState.connectionNote,
              createdAt: nowIso,
            };
            store.syncLogs.unshift(logEntry);
            if (sb) {
              await sb
                .from('platforms')
                .update({ last_status: 'not_connected', last_error: null, updated_at: nowIso })
                .eq('slug', platSlug);
              await insertSbLog(logEntry);
            }
            recordSyncResult({
              platform: platSlug,
              status: 'not_connected',
              updated: 0,
              message: envState.connectionNote,
            });
            continue;
          }

          if (platSlug === 'youtube') {
            const linkedSongs = store.songs.filter(
              (s) => s.youtubeVideoId && /^[a-zA-Z0-9_-]{11}$/.test(s.youtubeVideoId)
            );
            if (linkedSongs.length === 0) {
              store.platforms[platIdx] = {
                ...plat,
                lastStatus: 'connected',
                lastSyncedAt: nowIso,
                lastError: null,
              };
              const msg = 'เชื่อมต่อ YouTube API สำเร็จ แต่ยังไม่มีเพลงที่ผูก YouTube Video ID';
              const logEntry: DiceChartSyncLog = {
                id: `log-yt-${Date.now()}`,
                platform: 'youtube',
                status: 'skipped',
                triggerType,
                songsProcessed: 0,
                recordsUpdated: 0,
                message: msg,
                createdAt: nowIso,
              };
              store.syncLogs.unshift(logEntry);
              store.lastUpdated = nowIso;
              if (sb) {
                await sb
                  .from('platforms')
                  .update({
                    last_synced_at: nowIso,
                    last_status: 'connected',
                    last_error: null,
                    updated_at: nowIso,
                  })
                  .eq('slug', 'youtube');
                await insertSbLog(logEntry);
              }
              recordSyncResult({
                platform: 'youtube',
                status: 'no_linked_songs',
                updated: 0,
                message: msg,
              });
              continue;
            }

            try {
              const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
              const fetchedVideos: Array<{
                song: DiceChartSong;
                views: number;
                likes: number;
                comments: number;
                thumbnail?: string;
              }> = [];

              for (let i = 0; i < linkedSongs.length; i += 50) {
                const batch = linkedSongs.slice(i, i + 50);
                const ids = batch.map((s) => s.youtubeVideoId).join(',');
                const url = `https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${encodeURIComponent(
                  ids
                )}&key=${encodeURIComponent(apiKey)}`;
                const res = await fetchWithRetry(url);
                if (!res.ok) {
                  throw new Error(`YouTube Data API v3 HTTP ${res.status}`);
                }
                const json = (await res.json()) as {
                  items?: Array<{
                    id: string;
                    statistics?: {
                      viewCount?: string;
                      likeCount?: string;
                      commentCount?: string;
                    };
                    snippet?: {
                      thumbnails?: {
                        maxres?: { url?: string };
                        high?: { url?: string };
                        medium?: { url?: string };
                      };
                    };
                  }>;
                };
                for (const item of json.items || []) {
                  const matched = batch.find((s) => s.youtubeVideoId === item.id);
                  if (!matched) continue;
                  const thumb =
                    item.snippet?.thumbnails?.maxres?.url ||
                    item.snippet?.thumbnails?.high?.url ||
                    item.snippet?.thumbnails?.medium?.url;
                  fetchedVideos.push({
                    song: matched,
                    views: Number(item.statistics?.viewCount || 0),
                    likes: Number(item.statistics?.likeCount || 0),
                    comments: Number(item.statistics?.commentCount || 0),
                    thumbnail: thumb,
                  });
                }
              }

              fetchedVideos.sort((a, b) => b.views - a.views);
              let updated = 0;

              for (let idx = 0; idx < fetchedVideos.length; idx += 1) {
                const entry = fetchedVideos[idx];
                let enrichedSongCover = false;
                if (entry.thumbnail && (!entry.song.coverUrl || entry.song.coverUrl.startsWith('/src/assets/'))) {
                  entry.song.coverUrl = entry.thumbnail;
                  entry.song.updatedAt = nowIso;
                  enrichedSongCover = true;
                }

                const songHist = store.history.filter(
                  (h) => h.songId === entry.song.id && h.platform === 'youtube'
                );
                const growth = computePeriodGrowth(songHist, entry.views);

                const statRow: DiceChartStreamingStatRecord = {
                  id: `stat-yt-${entry.song.id}-${Date.now()}-${idx}`,
                  songId: entry.song.id,
                  platform: 'youtube',
                  recordedAt: nowIso,
                  youtubeViews: entry.views,
                  youtubeLikes: entry.likes,
                  youtubeComments: entry.comments,
                  spotifyPopularity: null,
                  dailyGrowth: growth.dailyGrowth,
                  weeklyGrowth: growth.weeklyGrowth,
                  monthlyGrowth: growth.monthlyGrowth,
                  entryType: 'api',
                  sourceNote: 'YouTube Data API v3',
                };
                store.stats.unshift(statRow);

                const histRow: DiceChartHistoryPoint = {
                  id: `hist-yt-${entry.song.id}-${Date.now()}-${idx}`,
                  songId: entry.song.id,
                  platform: 'youtube',
                  rank: null,
                  metricValue: entry.views,
                  entryType: 'api',
                  recordedAt: nowIso,
                };
                store.history.push(histRow);

                if (sb) {
                  if (enrichedSongCover) {
                    await sb
                      .from('songs')
                      .update({ cover_url: entry.song.coverUrl, updated_at: nowIso })
                      .eq('id', entry.song.id);
                  }
                  await sb.from('streaming_statistics').insert({
                    id: statRow.id,
                    song_id: statRow.songId,
                    platform_slug: 'youtube',
                    recorded_at: statRow.recordedAt,
                    youtube_views: statRow.youtubeViews,
                    youtube_likes: statRow.youtubeLikes,
                    youtube_comments: statRow.youtubeComments,
                    daily_growth: statRow.dailyGrowth,
                    weekly_growth: statRow.weeklyGrowth,
                    monthly_growth: statRow.monthlyGrowth,
                    entry_type: 'api',
                    source_note: statRow.sourceNote,
                  });
                  await sb.from('chart_history').insert({
                    id: histRow.id,
                    song_id: histRow.songId,
                    platform_slug: 'youtube',
                    rank: histRow.rank,
                    metric_value: histRow.metricValue,
                    entry_type: 'api',
                    recorded_at: histRow.recordedAt,
                  });
                }
              }

              const ytChartRows: DiceChartRankingRecord[] = [];
              const ytThWeeklyFeed = (store.externalCharts || []).find(
                (f) => f.id === 'youtube-th-weekly'
              );
              if (ytThWeeklyFeed) {
                for (const entry of ytThWeeklyFeed.entries) {
                  if (!entry.matchedDiceSongSlug) continue;
                  const song = store.songs.find((s) => s.slug === entry.matchedDiceSongSlug);
                  if (!song) continue;
                  const chartRow: DiceChartRankingRecord = {
                    id: `rank-yt-th-weekly-${song.id}`,
                    songId: song.id,
                    platform: 'youtube',
                    chartCategory: 'YouTube Music Charts — Top Songs Thailand (Weekly)',
                    country: 'TH',
                    timeframe: 'weekly',
                    rank: entry.rank,
                    previousRank: entry.previousRank,
                    peakRank: entry.peakRank ?? entry.rank,
                    rankDelta: entry.rankDelta,
                    isNew: entry.isNew,
                    entryType: 'api',
                    metricLabel: entry.metricLabel || 'YouTube Views',
                    metricValue: entry.metricValue,
                    sourceNote: `YouTube Music Charts · Top Songs Thailand (${ytThWeeklyFeed.chartDate || 'Latest'})`,
                    recordedAt: nowIso,
                  };
                  ytChartRows.push(chartRow);
                  updated += 1;
                  if (sb) {
                    await sb.from('chart_rankings').upsert({
                      id: chartRow.id,
                      song_id: chartRow.songId,
                      platform_slug: 'youtube',
                      chart_category: chartRow.chartCategory,
                      country: chartRow.country,
                      timeframe: chartRow.timeframe,
                      rank: chartRow.rank,
                      previous_rank: chartRow.previousRank,
                      peak_rank: chartRow.peakRank,
                      rank_delta: chartRow.rankDelta,
                      is_new: chartRow.isNew,
                      entry_type: 'api',
                      metric_label: chartRow.metricLabel,
                      metric_value: chartRow.metricValue,
                      source_note: chartRow.sourceNote,
                      recorded_at: chartRow.recordedAt,
                    });
                  }
                }
              }

              if (sb) {
                await sb.from('chart_rankings').delete().like('id', 'rank-yt-api-%');
                await sb.from('chart_rankings').delete().like('id', 'rank-yt-th-chart-%');
              }

              store.rankings = [
                ...store.rankings.filter((r) => !(r.platform === 'youtube' && r.entryType === 'api')),
                ...ytChartRows,
              ];
              store.platforms[platIdx] = {
                ...plat,
                lastSyncedAt: nowIso,
                lastStatus: 'connected',
                lastError: null,
              };
              store.lastUpdated = nowIso;
              const successMsg = `อัปเดตชาร์ตจริง YouTube Music Charts Thailand (Weekly) สำเร็จ (${ytThWeeklyFeed?.totalEntries ?? 0} อันดับ · เพลง DICE ติดชาร์ต ${ytChartRows.length} รายการ)`;
              const logEntry: DiceChartSyncLog = {
                id: `log-yt-${Date.now()}`,
                platform: 'youtube',
                status: 'success',
                triggerType,
                songsProcessed: ytThWeeklyFeed?.totalEntries ?? 0,
                recordsUpdated: updated,
                message: successMsg,
                createdAt: nowIso,
              };
              store.syncLogs.unshift(logEntry);
              if (sb) {
                await sb
                  .from('platforms')
                  .update({
                    last_synced_at: nowIso,
                    last_status: 'connected',
                    last_error: null,
                    updated_at: nowIso,
                  })
                  .eq('slug', 'youtube');
                await insertSbLog(logEntry);
              }
              recordSyncResult({
                platform: 'youtube',
                status: 'success',
                updated,
                message: successMsg,
              });
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'YouTube sync failed';
              store.platforms[platIdx] = {
                ...plat,
                lastStatus: 'error',
                lastError: msg,
              };
              const logEntry: DiceChartSyncLog = {
                id: `log-yt-${Date.now()}`,
                platform: 'youtube',
                status: 'error',
                triggerType,
                songsProcessed: linkedSongs.length,
                recordsUpdated: 0,
                message: msg,
                createdAt: nowIso,
              };
              store.syncLogs.unshift(logEntry);
              if (sb) {
                await sb
                  .from('platforms')
                  .update({ last_status: 'error', last_error: msg, updated_at: nowIso })
                  .eq('slug', 'youtube');
                await insertSbLog(logEntry);
              }
              recordSyncResult({
                platform: 'youtube',
                status: 'error',
                updated: 0,
                error: msg,
                message: msg,
              });
            }
          }

          if (platSlug === 'spotify') {
            const spFeeds = (store.externalCharts || []).filter((f) => f.platform === 'spotify');
            const spDailyFeed = spFeeds.find((f) => f.id === 'spotify-th-daily');
            const spWeeklyFeed = spFeeds.find((f) => f.id === 'spotify-th-weekly');

            try {
              const nextSpotifyApiRankings: DiceChartRankingRecord[] = [];
              let updated = 0;

              // Sync real DICE / DICEBLUE / DICERED rankings directly from Spotify Public Thailand Daily & Weekly Charts
              const chartFeedConfigs: Array<{
                feed: DiceChartExternalChartFeed | undefined;
                idPrefix: string;
                category: string;
                timeframe: 'daily' | 'weekly';
              }> = [
                {
                  feed: spDailyFeed,
                  idPrefix: 'rank-sp-th-daily-',
                  category: 'Spotify Top Songs - Thailand (Daily)',
                  timeframe: 'daily',
                },
                {
                  feed: spWeeklyFeed,
                  idPrefix: 'rank-sp-th-weekly-',
                  category: 'Spotify Top Songs - Thailand (Weekly)',
                  timeframe: 'weekly',
                },
              ];

              for (const cfg of chartFeedConfigs) {
                if (!cfg.feed) continue;
                for (const entry of cfg.feed.entries) {
                  const song =
                    (entry.matchedDiceSongSlug
                      ? store.songs.find((s) => s.slug === entry.matchedDiceSongSlug)
                      : undefined) ||
                    (entry.spotifyTrackId
                      ? store.songs.find((s) => s.spotifyTrackId === entry.spotifyTrackId)
                      : undefined);
                  if (!song) continue;

                  // Auto-link Spotify Track ID if discovered cleanly on official chart
                  if (entry.spotifyTrackId && !song.spotifyTrackId) {
                    song.spotifyTrackId = entry.spotifyTrackId;
                    song.spotifyUrl = entry.externalUrl;
                    song.updatedAt = nowIso;
                    if (sb) {
                      await sb.from('song_platform_links').upsert({
                        id: `lnk-sp-${song.id}`,
                        song_id: song.id,
                        platform_slug: 'spotify',
                        platform_track_id: entry.spotifyTrackId,
                        external_url: entry.externalUrl,
                        is_active: true,
                      });
                    }
                  }

                  const rankRow: DiceChartRankingRecord = {
                    id: `${cfg.idPrefix}${song.id}`,
                    songId: song.id,
                    platform: 'spotify',
                    chartCategory: cfg.category,
                    country: cfg.feed.country || 'TH',
                    timeframe: cfg.timeframe,
                    rank: entry.rank,
                    previousRank: entry.previousRank,
                    peakRank: entry.peakRank ?? entry.rank,
                    rankDelta: entry.rankDelta,
                    isNew: entry.isNew,
                    entryType: 'api',
                    metricLabel: entry.metricLabel,
                    metricValue: entry.metricValue,
                    sourceNote: `${cfg.feed.sourceLabel}${cfg.feed.chartDate ? ` (${cfg.feed.chartDate})` : ''}`,
                    recordedAt: nowIso,
                  };
                  nextSpotifyApiRankings.push(rankRow);
                  updated += 1;

                  const histRow: DiceChartHistoryPoint = {
                    id: `hist-sp-${cfg.timeframe}-${song.id}-${Date.now()}`,
                    songId: song.id,
                    platform: 'spotify',
                    rank: entry.rank,
                    metricValue: entry.metricValue,
                    entryType: 'api',
                    recordedAt: nowIso,
                  };
                  store.history.push(histRow);

                  if (cfg.timeframe === 'daily' && entry.metricValue !== null) {
                    const statRow: DiceChartStreamingStatRecord = {
                      id: `stat-sp-${song.id}-${Date.now()}`,
                      songId: song.id,
                      platform: 'spotify',
                      recordedAt: nowIso,
                      youtubeViews: null,
                      youtubeLikes: null,
                      youtubeComments: null,
                      spotifyPopularity: null,
                      dailyGrowth: entry.metricDelta,
                      weeklyGrowth: null,
                      monthlyGrowth: null,
                      entryType: 'api',
                      sourceNote: rankRow.sourceNote,
                    };
                    store.stats.unshift(statRow);
                    if (sb) {
                      await sb.from('streaming_statistics').insert({
                        id: statRow.id,
                        song_id: statRow.songId,
                        platform_slug: 'spotify',
                        recorded_at: statRow.recordedAt,
                        spotify_popularity: null,
                        daily_growth: statRow.dailyGrowth,
                        entry_type: 'api',
                        source_note: statRow.sourceNote,
                      });
                    }
                  }

                  if (sb) {
                    await sb.from('chart_history').insert({
                      id: histRow.id,
                      song_id: histRow.songId,
                      platform_slug: 'spotify',
                      rank: histRow.rank,
                      metric_value: histRow.metricValue,
                      entry_type: 'api',
                      recorded_at: histRow.recordedAt,
                    });
                    await sb.from('chart_rankings').upsert({
                      id: rankRow.id,
                      song_id: rankRow.songId,
                      platform_slug: 'spotify',
                      chart_category: rankRow.chartCategory,
                      country: rankRow.country,
                      timeframe: rankRow.timeframe,
                      rank: rankRow.rank,
                      previous_rank: rankRow.previousRank,
                      peak_rank: rankRow.peakRank,
                      rank_delta: rankRow.rankDelta,
                      is_new: rankRow.isNew,
                      entry_type: 'api',
                      metric_label: rankRow.metricLabel,
                      metric_value: rankRow.metricValue,
                      source_note: rankRow.sourceNote,
                      recorded_at: rankRow.recordedAt,
                    });
                  }
                }
              }

              if (spFeeds.length === 0) {
                throw new Error('ไม่สามารถดึงชาร์ตเพลง Spotify จากแหล่งข้อมูลสาธารณะได้ในขณะนี้');
              }

              store.rankings = [
                ...store.rankings.filter((r) => !(r.platform === 'spotify' && r.entryType === 'api')),
                ...nextSpotifyApiRankings,
              ];
              store.platforms[platIdx] = {
                ...plat,
                lastSyncedAt: nowIso,
                lastStatus: 'connected',
                lastError: null,
              };
              store.lastUpdated = nowIso;
              const totalFeedRows = spFeeds.reduce((acc, f) => acc + f.totalEntries, 0);
              const successMsg = `อัปเดตชาร์ตจริง Spotify สำเร็จ (${spFeeds.length} ชาร์ต · ${totalFeedRows} อันดับ, เพลง DICE ติดชาร์ต ${nextSpotifyApiRankings.length} รายการ)`;
              const logEntry: DiceChartSyncLog = {
                id: `log-sp-${Date.now()}`,
                platform: 'spotify',
                status: 'success',
                triggerType,
                songsProcessed: totalFeedRows,
                recordsUpdated: updated,
                message: successMsg,
                createdAt: nowIso,
              };
              store.syncLogs.unshift(logEntry);
              if (sb) {
                await sb
                  .from('platforms')
                  .update({
                    last_synced_at: nowIso,
                    last_status: 'connected',
                    last_error: null,
                    updated_at: nowIso,
                  })
                  .eq('slug', 'spotify');
                await insertSbLog(logEntry);
              }
              recordSyncResult({
                platform: 'spotify',
                status: 'success',
                updated,
                message: successMsg,
              });
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Spotify sync failed';
              store.platforms[platIdx] = {
                ...plat,
                lastStatus: 'error',
                lastError: msg,
              };
              const logEntry: DiceChartSyncLog = {
                id: `log-sp-${Date.now()}`,
                platform: 'spotify',
                status: 'error',
                triggerType,
                songsProcessed: store.songs.length,
                recordsUpdated: 0,
                message: msg,
                createdAt: nowIso,
              };
              store.syncLogs.unshift(logEntry);
              if (sb) {
                await sb
                  .from('platforms')
                  .update({ last_status: 'error', last_error: msg, updated_at: nowIso })
                  .eq('slug', 'spotify');
                await insertSbLog(logEntry);
              }
              recordSyncResult({
                platform: 'spotify',
                status: 'error',
                updated: 0,
                error: msg,
                message: msg,
              });
            }
          }
        }

        await persistStore(store);
        const hasError = resultsList.some((r) => r.status === 'error');
        return {
          ok: !hasError,
          syncedAt: nowIso,
          results: resultsList,
          resultsByPlatform,
        };
      });
    })().finally(() => {
      syncInFlight = null;
    });

    return syncInFlight;
  };

  // Initial non-blocking bootstrap: pull real external charts + official DICE stats immediately
  const bootTimer = setTimeout(() => {
    void (async () => {
      try {
        const { data: store } = await readStore();
        const needsTadaMvCheck =
          getEnvConnectionState('youtube').isConnected &&
          !store.syncLogs.some((l) => (l.message || '').includes('MV-V2'));
        if (needsTadaMvCheck) {
          await autoDiscoverOfficialTrackLinks({ targetPlatform: 'youtube', overwrite: true });
        }
        const missingYt =
          getEnvConnectionState('youtube').isConnected &&
          store.songs.some((s) => !s.youtubeVideoId || !/^[a-zA-Z0-9_-]{11}$/.test(s.youtubeVideoId));
        const hasSpRankings = store.rankings.some((r) => r.platform === 'spotify');
        const hasLegacyYtRankings = store.rankings.some((r) => r.id.startsWith('rank-yt-api-'));
        const hasDisallowedFeed = (store.externalCharts || []).some(
          (f) => !ALLOWED_EXTERNAL_CHART_IDS.has(f.id)
        );
        const missingYtWeeklyFeed = !(store.externalCharts || []).some(
          (f) => f.id === 'youtube-th-weekly' && (f.entries?.length || 0) > 0
        );
        const missingExternalCharts = !Array.isArray(store.externalCharts) || store.externalCharts.length === 0;
        const needsCoverRepair =
          store.songs.some((s) => /i9\.ytimg\.com\/s_p\//i.test(s.coverUrl || '')) ||
          (store.externalCharts || []).some(
            (f) =>
              f.platform === 'spotify' &&
              f.entries.filter((e) => isHealthyCoverUrl(e.coverUrl)).length < Math.min(20, f.entries.length)
          ) ||
          (store.externalCharts || []).some((f) =>
            f.entries.some((e) => /i9\.ytimg\.com\/s_p\//i.test(e.coverUrl || ''))
          );
        if (
          store.rankings.length === 0 ||
          missingYt ||
          needsTadaMvCheck ||
          !hasSpRankings ||
          missingExternalCharts ||
          missingYtWeeklyFeed ||
          hasLegacyYtRankings ||
          hasDisallowedFeed ||
          needsCoverRepair
        ) {
          await runPlatformSync('all', 'scheduled');
        }
      } catch {
        // Non-fatal boot sync
      }
    })();
  }, 1200);
  bootTimer.unref();

  // Scheduled background sync check every 60s (strictly respects interval & API connection)
  const scheduledTimer = setInterval(() => {
    void (async () => {
      try {
        const { data: store } = await readStore();
        const now = Date.now();
        for (const plat of store.platforms) {
          if (!plat.enabled) continue;
          const env = getEnvConnectionState(plat.platform);
          if (!env.isConnected) continue;
          const lastMs = plat.lastSyncedAt ? new Date(plat.lastSyncedAt).getTime() : 0;
          const intervalMs = Math.max(5, plat.syncIntervalMinutes || 60) * 60_000;
          if (!lastMs || now - lastMs >= intervalMs) {
            await runPlatformSync(plat.platform, 'scheduled');
          }
        }
      } catch {
        // Non-fatal scheduled check
      }
    })();
  }, 60_000);
  scheduledTimer.unref();

  // ============================================================================
  // PUBLIC READ ENDPOINTS (Cached, Paginated, Zero Secret Exposure)
  // ============================================================================
  app.get('/api/dice-chart/overview', async (req: Request, res: ExpressResponse) => {
    try {
      const bypass = req.query.fresh === '1';
      if (!bypass && overviewCache && overviewCache.expiresAt > Date.now()) {
        res.setHeader('Cache-Control', 'public, max-age=15');
        res.json(overviewCache.payload);
        return;
      }

      const { data: store, storageMode } = await readStore();
      const platforms = enrichPlatformConfigs(store.platforms);
      const songMap = new Map(store.songs.map((s) => [s.id, s]));

      const resolvedRankings: DiceChartResolvedRankingRow[] = store.rankings
        .map((r) => {
          const song = songMap.get(r.songId);
          return song ? { ...r, song } : null;
        })
        .filter((r): r is DiceChartResolvedRankingRow => r !== null)
        .sort((a, b) => a.rank - b.rank || b.recordedAt.localeCompare(a.recordedAt));

      const topRankings = resolvedRankings.slice(0, 10);
      const trendingSongs = [...resolvedRankings]
        .filter((r) => (r.rankDelta !== null && r.rankDelta > 0) || r.isNew)
        .sort((a, b) => (b.rankDelta ?? 0) - (a.rankDelta ?? 0) || a.rank - b.rank)
        .slice(0, 6);

      const latestStatMap = new Map<string, DiceChartStreamingStatRecord>();
      for (const st of store.stats) {
        const key = `${st.songId}:${st.platform}`;
        if (!latestStatMap.has(key)) {
          latestStatMap.set(key, st);
        }
      }

      const fastestGrowing = Array.from(latestStatMap.values())
        .map((st) => {
          const song = songMap.get(st.songId);
          if (!song) return null;
          const matchingRank = store.rankings.find(
            (r) => r.songId === st.songId && r.platform === st.platform
          );
          const latestVal =
            st.platform === 'youtube'
              ? st.youtubeViews
              : st.spotifyPopularity ?? matchingRank?.metricValue ?? null;
          return {
            song,
            platform: st.platform,
            dailyGrowth: st.dailyGrowth,
            weeklyGrowth: st.weeklyGrowth,
            latestValue: latestVal,
            metricLabel:
              st.platform === 'youtube'
                ? 'YouTube Views'
                : matchingRank?.metricLabel || 'Spotify Streams',
            entryType: st.entryType,
            recordedAt: st.recordedAt,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort(
          (a, b) =>
            (b.dailyGrowth ?? b.weeklyGrowth ?? b.latestValue ?? 0) -
            (a.dailyGrowth ?? a.weeklyGrowth ?? a.latestValue ?? 0)
        )
        .slice(0, 6);

      const payload: DiceChartOverviewResponse = {
        ok: true,
        brand: {
          name: 'DICE CHART',
          subtitle: 'DICE Music Ranking & Streaming Tracker',
        },
        storageMode,
        lastUpdated: store.lastUpdated,
        platforms,
        summary: {
          totalSongs: store.songs.length,
          totalArtists: store.artists.length,
          connectedPlatforms: platforms.filter((p) => p.enabled && p.isConnected).length,
          totalPlatforms: platforms.length,
          rankedEntries: resolvedRankings.length,
        },
        topRankings,
        trendingSongs,
        fastestGrowing,
        externalCharts: sortExternalFeeds(
          (store.externalCharts || []).filter((c) => ALLOWED_EXTERNAL_CHART_IDS.has(c.id))
        ),
        songs: store.songs,
        artists: store.artists,
      };

      overviewCache = { expiresAt: Date.now() + 15_000, payload };
      res.setHeader('Cache-Control', 'public, max-age=15');
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'DICE_CHART_OVERVIEW_FAILED' });
    }
  });

  app.get('/api/dice-chart/platform/:slug', async (req: Request, res: ExpressResponse) => {
    const slug = String(req.params.slug || '').toLowerCase() as DiceChartPlatformSlug;
    if (!VALID_PLATFORMS.includes(slug)) {
      res.status(404).json({ error: 'PLATFORM_NOT_FOUND' });
      return;
    }

    const q = String(req.query.q || '').trim().toLowerCase();
    const country = String(req.query.country || '').trim().toUpperCase();
    const timeframe = String(req.query.timeframe || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(5, Number(req.query.limit) || 20));

    const { data: store } = await readStore();
    const platforms = enrichPlatformConfigs(store.platforms);
    const platform = platforms.find((p) => p.platform === slug)!;
    const songMap = new Map(store.songs.map((s) => [s.id, s]));

    const allPlatformRows = store.rankings.filter((r) => r.platform === slug);
    const categories = Array.from(
      new Set(allPlatformRows.map((r) => r.chartCategory).filter(Boolean))
    );

    let rows = allPlatformRows
      .filter((r) => (!country || country === 'ALL' ? true : r.country.toUpperCase() === country))
      .filter((r) => (!timeframe || timeframe === 'all' ? true : r.timeframe === timeframe))
      .filter((r) => (!category || category === 'all' ? true : r.chartCategory === category))
      .map((r) => {
        const song = songMap.get(r.songId);
        return song ? { ...r, song } : null;
      })
      .filter((r): r is DiceChartResolvedRankingRow => r !== null);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.song.title.toLowerCase().includes(q) ||
          r.song.artistName.toLowerCase().includes(q) ||
          r.song.albumName.toLowerCase().includes(q)
      );
    }

    rows.sort((a, b) => a.rank - b.rank || b.recordedAt.localeCompare(a.recordedAt));

    const latestStatsBySong: Record<string, DiceChartStreamingStatRecord> = {};
    for (const st of store.stats) {
      if (st.platform === slug && !latestStatsBySong[st.songId]) {
        latestStatsBySong[st.songId] = st;
      }
    }

    const total = rows.length;
    const paged = rows.slice((page - 1) * limit, page * limit);
    const latestRankingIso =
      allPlatformRows.map((r) => r.recordedAt).filter(Boolean).sort().pop() || null;

    const payload: DiceChartPlatformResponse = {
      ok: true,
      platform,
      lastUpdated: platform.lastSyncedAt || latestRankingIso || store.lastUpdated,
      page,
      limit,
      total,
      categories,
      rankings: paged,
      latestStatsBySong,
      externalCharts: sortExternalFeeds(
        (store.externalCharts || []).filter(
          (c) => c.platform === slug && ALLOWED_EXTERNAL_CHART_IDS.has(c.id)
        )
      ),
    };

    res.setHeader('Cache-Control', 'public, max-age=15');
    res.json(payload);
  });

  app.get('/api/dice-chart/songs', async (req: Request, res: ExpressResponse) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const platformFilter = String(req.query.platform || 'all').toLowerCase();
    const artistId = String(req.query.artistId || 'all');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(4, Number(req.query.limit) || 16));

    const { data: store } = await readStore();
    let list = [...store.songs];

    if (q) {
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.artistName.toLowerCase().includes(q) ||
          s.albumName.toLowerCase().includes(q) ||
          (s.subtitle || '').toLowerCase().includes(q)
      );
    }

    if (platformFilter === 'youtube') {
      list = list.filter((s) => Boolean(s.youtubeUrl || s.youtubeVideoId));
    } else if (platformFilter === 'spotify') {
      list = list.filter((s) => Boolean(s.spotifyUrl || s.spotifyTrackId));
    }

    if (artistId !== 'all') {
      list = list.filter((s) => s.artistId === artistId);
    }

    const total = list.length;
    const items = list.slice((page - 1) * limit, page * limit);

    res.setHeader('Cache-Control', 'public, max-age=15');
    res.json({ ok: true, page, limit, total, items });
  });

  app.get('/api/dice-chart/songs/:slug', async (req: Request, res: ExpressResponse) => {
    const slug = String(req.params.slug || '').trim();
    const period = String(req.query.period || '30d').toLowerCase();
    const { data: store } = await readStore();

    const song = store.songs.find((s) => s.slug === slug || s.id === slug);
    if (!song) {
      res.status(404).json({ error: 'SONG_NOT_FOUND' });
      return;
    }

    const artist = store.artists.find((a) => a.id === song.artistId) || null;
    const platforms = enrichPlatformConfigs(store.platforms);

    const latestRankings: Partial<Record<DiceChartPlatformSlug, DiceChartRankingRecord>> = {};
    const latestStats: Partial<Record<DiceChartPlatformSlug, DiceChartStreamingStatRecord>> = {};
    const history: Record<DiceChartPlatformSlug, DiceChartHistoryPoint[]> = {
      youtube: [],
      spotify: [],
    };

    const cutoffMs =
      period === '7d'
        ? Date.now() - 7 * 24 * 3600_000
        : period === '30d'
          ? Date.now() - 30 * 24 * 3600_000
          : period === '90d'
            ? Date.now() - 90 * 24 * 3600_000
            : 0;

    for (const platSlug of VALID_PLATFORMS) {
      const rankRow = store.rankings
        .filter((r) => r.songId === song.id && r.platform === platSlug)
        .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
      if (rankRow) latestRankings[platSlug] = rankRow;

      const statRow = store.stats
        .filter((st) => st.songId === song.id && st.platform === platSlug)
        .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
      if (statRow) latestStats[platSlug] = statRow;

      history[platSlug] = store.history
        .filter((h) => h.songId === song.id && h.platform === platSlug)
        .filter((h) => !cutoffMs || new Date(h.recordedAt).getTime() >= cutoffMs)
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
    }

    const buildSummary = (platSlug: DiceChartPlatformSlug) => {
      const allHist = store.history
        .filter((h) => h.songId === song.id && h.platform === platSlug)
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
      const st = latestStats[platSlug];
      const rk = latestRankings[platSlug];
      const latestVal =
        platSlug === 'youtube'
          ? st?.youtubeViews ?? rk?.metricValue ?? null
          : st?.spotifyPopularity ?? rk?.metricValue ?? null;
      const computed = computePeriodGrowth(allHist, latestVal);
      const ranks = allHist.map((h) => h.rank).filter((r): r is number => typeof r === 'number');
      if (rk?.peakRank) ranks.push(rk.peakRank);
      return {
        dailyGrowth: st?.dailyGrowth ?? computed.dailyGrowth,
        weeklyGrowth: st?.weeklyGrowth ?? computed.weeklyGrowth,
        monthlyGrowth: st?.monthlyGrowth ?? computed.monthlyGrowth,
        peakRank: ranks.length > 0 ? Math.min(...ranks) : null,
        latestValue: latestVal,
        latestRecordedAt: st?.recordedAt || rk?.recordedAt || null,
        entryType: st?.entryType || rk?.entryType || null,
      };
    };

    const payload: DiceChartSongDetailResponse = {
      ok: true,
      song,
      artist,
      platforms,
      latestRankings,
      latestStats,
      history,
      growthSummary: {
        youtube: buildSummary('youtube'),
        spotify: buildSummary('spotify'),
      },
    };

    res.setHeader('Cache-Control', 'public, max-age=15');
    res.json(payload);
  });

  app.get('/api/dice-chart/stream', (req: Request, res: ExpressResponse) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: ready\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        if (!res.writableEnded) res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // ============================================================================
  // ADMIN ROUTES (Protected by AdminAuth RBAC)
  // ============================================================================
  app.get('/api/admin/dice-chart/state', requireAdminRole, async (_req: Request, res: ExpressResponse) => {
    try {
      const { data: store, storageMode } = await readStore();
      const apiConnections = await buildApiConnectionInfo(storageMode);
      const payload: DiceChartAdminStateResponse = {
        ok: true,
        storageMode,
        lastUpdated: store.lastUpdated,
        platforms: enrichPlatformConfigs(store.platforms),
        apiConnections,
        externalCharts: sortExternalFeeds(
          (store.externalCharts || []).filter((c) => ALLOWED_EXTERNAL_CHART_IDS.has(c.id))
        ),
        artists: store.artists,
        songs: store.songs,
        rankings: store.rankings,
        stats: store.stats.slice(0, 120),
        syncLogs: store.syncLogs.slice(0, 60),
      };
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'ADMIN_DICE_CHART_STATE_FAILED' });
    }
  });

  app.post('/api/admin/dice-chart/songs', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const title = sanitizeText(req.body?.title, 180);
      if (!title) {
        res.status(400).json({ error: 'SONG_TITLE_REQUIRED' });
        return;
      }
      const result = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const artistId = sanitizeText(req.body?.artistId, 80) || store.artists[0]?.id || 'art-dice';
        const artist = store.artists.find((a) => a.id === artistId);
        const rawYt = sanitizeText(req.body?.youtubeUrl || req.body?.youtubeVideoId, 300);
        const rawSp = sanitizeText(req.body?.spotifyUrl || req.body?.spotifyTrackId, 300);
        const youtubeVideoId = extractYouTubeVideoId(rawYt);
        const spotifyTrackId = extractSpotifyTrackId(rawSp);
        const youtubeUrl = sanitizeSafeUrl(req.body?.youtubeUrl) || (youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : '');
        const spotifyUrl = sanitizeSafeUrl(req.body?.spotifyUrl) || (spotifyTrackId ? `https://open.spotify.com/track/${spotifyTrackId}` : '');

        let baseSlug = makeSlug(sanitizeText(req.body?.slug, 80) || title);
        if (store.songs.some((s) => s.slug === baseSlug)) {
          baseSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
        }

        const nowIso = new Date().toISOString();
        const song: DiceChartSong = {
          id: `song-${crypto.randomBytes(4).toString('hex')}`,
          slug: baseSlug,
          title,
          subtitle: sanitizeText(req.body?.subtitle, 160),
          artistId,
          artistName: artist?.name || sanitizeText(req.body?.artistName, 100) || 'DICE',
          albumName: sanitizeText(req.body?.albumName, 160),
          releaseDate: sanitizeText(req.body?.releaseDate, 32),
          coverUrl: sanitizeSafeUrl(req.body?.coverUrl),
          description: sanitizeText(req.body?.description, 1000),
          youtubeVideoId,
          youtubeUrl,
          spotifyTrackId,
          spotifyUrl,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        store.songs.unshift(song);
        store.lastUpdated = nowIso;

        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          if (sb) {
            await sb.from('songs').insert({
              id: song.id,
              slug: song.slug,
              title: song.title,
              subtitle: song.subtitle || null,
              artist_id: song.artistId,
              artist_name: song.artistName,
              album_name: song.albumName,
              release_date: song.releaseDate,
              cover_url: song.coverUrl || null,
              description: song.description || null,
              created_at: song.createdAt,
              updated_at: song.updatedAt,
            });
            if (song.youtubeVideoId || song.youtubeUrl) {
              await sb.from('song_platform_links').upsert({
                id: `lnk-yt-${song.id}`,
                song_id: song.id,
                platform_slug: 'youtube',
                platform_track_id: song.youtubeVideoId || '',
                external_url: song.youtubeUrl || '',
                is_active: true,
              });
            }
            if (song.spotifyTrackId || song.spotifyUrl) {
              await sb.from('song_platform_links').upsert({
                id: `lnk-sp-${song.id}`,
                song_id: song.id,
                platform_slug: 'spotify',
                platform_track_id: song.spotifyTrackId || '',
                external_url: song.spotifyUrl || '',
                is_active: true,
              });
            }
          }
        }

        await persistStore(store);
        return song;
      });
      res.status(201).json({ ok: true, song: result });
    } catch {
      res.status(500).json({ error: 'CREATE_SONG_FAILED' });
    }
  });

  app.put('/api/admin/dice-chart/songs/:id', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const id = sanitizeText(req.params.id, 100);
      const updated = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const idx = store.songs.findIndex((s) => s.id === id);
        if (idx < 0) return null;

        const existing = store.songs[idx];
        const nextArtistId = sanitizeText(req.body?.artistId, 80) || existing.artistId;
        const artist = store.artists.find((a) => a.id === nextArtistId);
        const rawYt = sanitizeText(req.body?.youtubeVideoId || req.body?.youtubeUrl, 300);
        const rawSp = sanitizeText(req.body?.spotifyTrackId || req.body?.spotifyUrl, 300);
        const youtubeVideoId = req.body?.youtubeVideoId !== undefined || req.body?.youtubeUrl !== undefined
          ? extractYouTubeVideoId(rawYt)
          : existing.youtubeVideoId || '';
        const spotifyTrackId = req.body?.spotifyTrackId !== undefined || req.body?.spotifyUrl !== undefined
          ? extractSpotifyTrackId(rawSp)
          : existing.spotifyTrackId || '';
        const youtubeUrl =
          req.body?.youtubeUrl !== undefined
            ? sanitizeSafeUrl(req.body.youtubeUrl) || (youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : '')
            : existing.youtubeUrl || '';
        const spotifyUrl =
          req.body?.spotifyUrl !== undefined
            ? sanitizeSafeUrl(req.body.spotifyUrl) || (spotifyTrackId ? `https://open.spotify.com/track/${spotifyTrackId}` : '')
            : existing.spotifyUrl || '';

        const nextSong: DiceChartSong = {
          ...existing,
          title: sanitizeText(req.body?.title, 180) || existing.title,
          subtitle: req.body?.subtitle !== undefined ? sanitizeText(req.body.subtitle, 160) : existing.subtitle,
          artistId: nextArtistId,
          artistName: artist?.name || sanitizeText(req.body?.artistName, 100) || existing.artistName,
          albumName: req.body?.albumName !== undefined ? sanitizeText(req.body.albumName, 160) : existing.albumName,
          releaseDate: req.body?.releaseDate !== undefined ? sanitizeText(req.body.releaseDate, 32) : existing.releaseDate,
          coverUrl: req.body?.coverUrl !== undefined ? sanitizeSafeUrl(req.body.coverUrl) : existing.coverUrl,
          description: req.body?.description !== undefined ? sanitizeText(req.body.description, 1000) : existing.description,
          youtubeVideoId,
          youtubeUrl,
          spotifyTrackId,
          spotifyUrl,
          updatedAt: new Date().toISOString(),
        };

        store.songs[idx] = nextSong;
        store.lastUpdated = nextSong.updatedAt;

        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          if (sb) {
            await sb
              .from('songs')
              .update({
                title: nextSong.title,
                subtitle: nextSong.subtitle || null,
                artist_id: nextSong.artistId,
                artist_name: nextSong.artistName,
                album_name: nextSong.albumName,
                release_date: nextSong.releaseDate,
                cover_url: nextSong.coverUrl || null,
                description: nextSong.description || null,
                updated_at: nextSong.updatedAt,
              })
              .eq('id', nextSong.id);
            await sb.from('song_platform_links').upsert([
              {
                id: `lnk-yt-${nextSong.id}`,
                song_id: nextSong.id,
                platform_slug: 'youtube',
                platform_track_id: nextSong.youtubeVideoId || '',
                external_url: nextSong.youtubeUrl || '',
                is_active: Boolean(nextSong.youtubeVideoId || nextSong.youtubeUrl),
              },
              {
                id: `lnk-sp-${nextSong.id}`,
                song_id: nextSong.id,
                platform_slug: 'spotify',
                platform_track_id: nextSong.spotifyTrackId || '',
                external_url: nextSong.spotifyUrl || '',
                is_active: Boolean(nextSong.spotifyTrackId || nextSong.spotifyUrl),
              },
            ]);
          }
        }

        await persistStore(store);
        return nextSong;
      });
      if (!updated) {
        res.status(404).json({ error: 'SONG_NOT_FOUND' });
        return;
      }
      res.json({ ok: true, song: updated });
    } catch {
      res.status(500).json({ error: 'UPDATE_SONG_FAILED' });
    }
  });

  app.delete('/api/admin/dice-chart/songs/:id', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const id = sanitizeText(req.params.id, 100);
      const removed = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const before = store.songs.length;
        store.songs = store.songs.filter((s) => s.id !== id);
        if (store.songs.length === before) return false;
        store.rankings = store.rankings.filter((r) => r.songId !== id);
        store.stats = store.stats.filter((st) => st.songId !== id);
        store.history = store.history.filter((h) => h.songId !== id);
        store.lastUpdated = new Date().toISOString();

        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          await sb?.from('songs').delete().eq('id', id);
        }
        await persistStore(store);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'SONG_NOT_FOUND' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'DELETE_SONG_FAILED' });
    }
  });

  app.post('/api/admin/dice-chart/artists', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const name = sanitizeText(req.body?.name, 120);
      if (!name) {
        res.status(400).json({ error: 'ARTIST_NAME_REQUIRED' });
        return;
      }
      const created = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const artist: DiceChartArtist = {
          id: `art-${crypto.randomBytes(4).toString('hex')}`,
          name,
          unitName: sanitizeText(req.body?.unitName, 160),
          spotifyArtistId: sanitizeText(req.body?.spotifyArtistId, 80),
          youtubeChannelId: sanitizeText(req.body?.youtubeChannelId, 80),
          imageUrl: sanitizeSafeUrl(req.body?.imageUrl),
          isPrimary: Boolean(req.body?.isPrimary),
          createdAt: new Date().toISOString(),
        };
        store.artists.push(artist);
        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          await sb?.from('artists').insert({
            id: artist.id,
            name: artist.name,
            unit_name: artist.unitName || null,
            spotify_artist_id: artist.spotifyArtistId || null,
            youtube_channel_id: artist.youtubeChannelId || null,
            image_url: artist.imageUrl || null,
            is_primary: Boolean(artist.isPrimary),
          });
        }
        await persistStore(store);
        return artist;
      });
      res.status(201).json({ ok: true, artist: created });
    } catch {
      res.status(500).json({ error: 'CREATE_ARTIST_FAILED' });
    }
  });

  app.put('/api/admin/dice-chart/artists/:id', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const id = sanitizeText(req.params.id, 100);
      const updated = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const idx = store.artists.findIndex((a) => a.id === id);
        if (idx < 0) return null;
        const cur = store.artists[idx];
        const next: DiceChartArtist = {
          ...cur,
          name: sanitizeText(req.body?.name, 120) || cur.name,
          unitName: req.body?.unitName !== undefined ? sanitizeText(req.body.unitName, 160) : cur.unitName,
          spotifyArtistId:
            req.body?.spotifyArtistId !== undefined
              ? sanitizeText(req.body.spotifyArtistId, 80)
              : cur.spotifyArtistId,
          youtubeChannelId:
            req.body?.youtubeChannelId !== undefined
              ? sanitizeText(req.body.youtubeChannelId, 80)
              : cur.youtubeChannelId,
          imageUrl: req.body?.imageUrl !== undefined ? sanitizeSafeUrl(req.body.imageUrl) : cur.imageUrl,
        };
        store.artists[idx] = next;
        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          await sb
            ?.from('artists')
            .update({
              name: next.name,
              unit_name: next.unitName || null,
              spotify_artist_id: next.spotifyArtistId || null,
              youtube_channel_id: next.youtubeChannelId || null,
              image_url: next.imageUrl || null,
            })
            .eq('id', next.id);
        }
        await persistStore(store);
        return next;
      });
      if (!updated) {
        res.status(404).json({ error: 'ARTIST_NOT_FOUND' });
        return;
      }
      res.json({ ok: true, artist: updated });
    } catch {
      res.status(500).json({ error: 'UPDATE_ARTIST_FAILED' });
    }
  });

  app.delete('/api/admin/dice-chart/artists/:id', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const id = sanitizeText(req.params.id, 100);
      const result = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        if (store.songs.some((s) => s.artistId === id)) {
          return { error: 'ARTIST_HAS_SONGS' as const };
        }
        const before = store.artists.length;
        store.artists = store.artists.filter((a) => a.id !== id);
        if (store.artists.length === before) return { error: 'NOT_FOUND' as const };
        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          await sb?.from('artists').delete().eq('id', id);
        }
        await persistStore(store);
        return { ok: true as const };
      });
      if ('error' in result) {
        res.status(result.error === 'NOT_FOUND' ? 404 : 400).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'DELETE_ARTIST_FAILED' });
    }
  });

  app.put('/api/admin/dice-chart/platforms/:slug', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    const slug = String(req.params.slug || '').toLowerCase() as DiceChartPlatformSlug;
    if (!VALID_PLATFORMS.includes(slug)) {
      res.status(404).json({ error: 'PLATFORM_NOT_FOUND' });
      return;
    }
    try {
      const updated = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const idx = store.platforms.findIndex((p) => p.platform === slug);
        if (idx < 0) return null;
        const cur = store.platforms[idx];
        const nextInterval =
          typeof req.body?.syncIntervalMinutes === 'number'
            ? Math.max(5, Math.min(1440, Math.round(req.body.syncIntervalMinutes)))
            : cur.syncIntervalMinutes;
        const nextEnabled =
          typeof req.body?.enabled === 'boolean' ? req.body.enabled : cur.enabled;
        const nextCountry =
          typeof req.body?.countryScope === 'string' && req.body.countryScope.trim()
            ? sanitizeText(req.body.countryScope, 8).toUpperCase()
            : cur.countryScope;

        store.platforms[idx] = {
          ...cur,
          enabled: nextEnabled,
          syncIntervalMinutes: nextInterval,
          countryScope: nextCountry,
        };

        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          await sb
            ?.from('platforms')
            .update({
              enabled: nextEnabled,
              sync_interval_minutes: nextInterval,
              country_scope: nextCountry,
              updated_at: new Date().toISOString(),
            })
            .eq('slug', slug);
        }

        await persistStore(store);
        return enrichPlatformConfigs(store.platforms).find((p) => p.platform === slug)!;
      });
      res.json({ ok: true, platform: updated });
    } catch {
      res.status(500).json({ error: 'UPDATE_PLATFORM_FAILED' });
    }
  });

  app.post('/api/admin/dice-chart/manual-entry', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const songId = sanitizeText(req.body?.songId, 100);
      const platform = String(req.body?.platform || '').toLowerCase() as DiceChartPlatformSlug;
      if (!songId || !VALID_PLATFORMS.includes(platform)) {
        res.status(400).json({ error: 'INVALID_MANUAL_ENTRY_PARAMS' });
        return;
      }

      const rank = Math.max(1, Math.round(Number(req.body?.rank) || 1));
      const previousRank =
        req.body?.previousRank !== undefined && req.body?.previousRank !== '' && req.body?.previousRank !== null
          ? Math.max(1, Math.round(Number(req.body.previousRank)))
          : null;
      const explicitPeakRank =
        req.body?.peakRank !== undefined && req.body?.peakRank !== '' && req.body?.peakRank !== null
          ? Math.max(1, Math.min(rank, Math.round(Number(req.body.peakRank))))
          : null;
      const metricValue =
        req.body?.metricValue !== undefined && req.body?.metricValue !== '' && req.body?.metricValue !== null
          ? Math.max(0, Math.round(Number(req.body.metricValue)))
          : null;
      const metricLabel =
        sanitizeText(req.body?.metricLabel, 80) ||
        (platform === 'youtube' ? 'YouTube Views' : 'Spotify Streams / Popularity');
      const chartCategory = sanitizeText(req.body?.chartCategory, 80) || 'Manual Chart Entry';
      const country = (sanitizeText(req.body?.country, 8) || 'TH').toUpperCase();
      const timeframeRaw = String(req.body?.timeframe || 'daily').toLowerCase();
      const timeframe =
        timeframeRaw === 'weekly' || timeframeRaw === 'monthly' ? timeframeRaw : 'daily';
      const sourceNote = sanitizeText(req.body?.sourceNote, 180) || 'บันทึกโดย Admin (Manual Entry)';
      const isNew = Boolean(req.body?.isNew);
      const admin = getAdminFromReq(req);

      const saved = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        if (!store.songs.some((s) => s.id === songId)) {
          return null;
        }
        const nowIso = new Date().toISOString();
        const rankingId = `rank-man-${platform}-${songId}-${country}-${timeframe}`;
        const existingIdx = store.rankings.findIndex((r) => r.id === rankingId);
        const existingRow = existingIdx >= 0 ? store.rankings[existingIdx] : null;
        const resolvedPreviousRank =
          previousRank !== null ? previousRank : existingRow ? existingRow.rank : null;
        const resolvedPeakRank =
          explicitPeakRank !== null
            ? explicitPeakRank
            : existingRow
              ? Math.min(existingRow.peakRank, rank)
              : rank;
        const rankDelta = resolvedPreviousRank !== null ? resolvedPreviousRank - rank : null;

        const ranking: DiceChartRankingRecord = {
          id: rankingId,
          songId,
          platform,
          chartCategory,
          country,
          timeframe,
          rank,
          previousRank: resolvedPreviousRank,
          peakRank: resolvedPeakRank,
          rankDelta,
          isNew,
          entryType: 'manual',
          metricLabel,
          metricValue,
          sourceNote: admin ? `${sourceNote} · ${admin.displayName || admin.email}` : sourceNote,
          recordedAt: nowIso,
        };

        if (existingIdx >= 0) {
          store.rankings[existingIdx] = ranking;
        } else {
          store.rankings.push(ranking);
        }

        let statRow: DiceChartStreamingStatRecord | null = null;
        const histRow: DiceChartHistoryPoint = {
          id: `hist-man-${songId}-${Date.now()}`,
          songId,
          platform,
          rank,
          metricValue,
          entryType: 'manual',
          recordedAt: nowIso,
        };
        store.history.push(histRow);

        if (metricValue !== null) {
          const hist = store.history.filter(
            (h) => h.songId === songId && h.platform === platform
          );
          const growth = computePeriodGrowth(hist, metricValue);
          statRow = {
            id: `stat-man-${songId}-${Date.now()}`,
            songId,
            platform,
            recordedAt: nowIso,
            youtubeViews: platform === 'youtube' ? metricValue : null,
            youtubeLikes: null,
            youtubeComments: null,
            spotifyPopularity: platform === 'spotify' ? Math.min(100, metricValue) : null,
            dailyGrowth: growth.dailyGrowth,
            weeklyGrowth: growth.weeklyGrowth,
            monthlyGrowth: growth.monthlyGrowth,
            entryType: 'manual',
            sourceNote: ranking.sourceNote,
          };
          store.stats.unshift(statRow);
        }

        store.lastUpdated = nowIso;
        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          if (sb) {
            await sb.from('chart_rankings').upsert({
              id: ranking.id,
              song_id: ranking.songId,
              platform_slug: ranking.platform,
              chart_category: ranking.chartCategory,
              country: ranking.country,
              timeframe: ranking.timeframe,
              rank: ranking.rank,
              previous_rank: ranking.previousRank,
              peak_rank: ranking.peakRank,
              rank_delta: ranking.rankDelta,
              is_new: ranking.isNew,
              entry_type: 'manual',
              metric_label: ranking.metricLabel,
              metric_value: ranking.metricValue,
              source_note: ranking.sourceNote,
              recorded_at: ranking.recordedAt,
            });
            await sb.from('chart_history').insert({
              id: histRow.id,
              song_id: histRow.songId,
              platform_slug: histRow.platform,
              rank: histRow.rank,
              metric_value: histRow.metricValue,
              entry_type: 'manual',
              recorded_at: histRow.recordedAt,
            });
            if (statRow) {
              await sb.from('streaming_statistics').insert({
                id: statRow.id,
                song_id: statRow.songId,
                platform_slug: statRow.platform,
                recorded_at: statRow.recordedAt,
                youtube_views: statRow.youtubeViews,
                spotify_popularity: statRow.spotifyPopularity,
                daily_growth: statRow.dailyGrowth,
                weekly_growth: statRow.weeklyGrowth,
                monthly_growth: statRow.monthlyGrowth,
                entry_type: 'manual',
                source_note: statRow.sourceNote,
              });
            }
          }
        }

        await persistStore(store);
        return ranking;
      });

      if (!saved) {
        res.status(404).json({ error: 'SONG_NOT_FOUND' });
        return;
      }
      res.status(201).json({ ok: true, ranking: saved });
    } catch {
      res.status(500).json({ error: 'MANUAL_ENTRY_FAILED' });
    }
  });

  app.delete('/api/admin/dice-chart/manual-entry/:id', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    try {
      const id = sanitizeText(req.params.id, 140);
      const removed = await withFileLock('dice-chart-store', async () => {
        const { data: store, storageMode } = await readStore();
        const target = store.rankings.find((r) => r.id === id);
        if (!target) return false;
        store.rankings = store.rankings.filter((r) => r.id !== id);
        store.lastUpdated = new Date().toISOString();
        if (storageMode === 'supabase') {
          const sb = getSupabaseAdminClient();
          await sb?.from('chart_rankings').delete().eq('id', id);
        }
        await persistStore(store);
        return true;
      });
      if (!removed) {
        res.status(404).json({ error: 'RANKING_NOT_FOUND' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'DELETE_MANUAL_ENTRY_FAILED' });
    }
  });

  app.post('/api/admin/dice-chart/auto-discover', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`dice-chart-discover:${ip}`, 6, 60_000)) {
      res.status(429).json({ error: 'RATE_LIMITED', message: 'กรุณารอสักครู่ก่อนค้นหาใหม่อีกครั้ง' });
      return;
    }
    try {
      const overwrite = Boolean(req.body?.overwrite);
      const rawPlat = String(req.body?.platform || 'all').toLowerCase();
      const targetPlatform: DiceChartPlatformSlug | 'all' =
        rawPlat === 'youtube' || rawPlat === 'spotify' ? rawPlat : 'all';
      const discovered = await autoDiscoverOfficialTrackLinks({ overwrite, targetPlatform });
      const syncResult = await runPlatformSync(targetPlatform, 'manual');
      res.json({
        ok: syncResult.ok,
        ...discovered,
        sync: syncResult,
      });
    } catch (err) {
      res.status(500).json({
        error: 'AUTO_DISCOVER_FAILED',
        message: err instanceof Error ? err.message : 'Auto discovery failed',
      });
    }
  });

  app.post('/api/admin/dice-chart/sync', requireAdminRole, async (req: Request, res: ExpressResponse) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`dice-chart-sync:${ip}`, 12, 60_000)) {
      res.status(429).json({ error: 'RATE_LIMITED', message: 'กรุณารอสักครู่ก่อนซิงก์ใหม่อีกครั้ง' });
      return;
    }
    const rawPlat = String(req.body?.platform || 'all').toLowerCase();
    const target: DiceChartPlatformSlug | 'all' =
      rawPlat === 'youtube' || rawPlat === 'spotify' ? rawPlat : 'all';
    const result = await runPlatformSync(target, 'manual');
    res.json(result);
  });
}
