import crypto from 'crypto';
import type { Express, Request, RequestHandler, Response as ExpressResponse } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  MvAggregateHistoryPoint,
  MvApiConnectionStatus,
  MvCounterAdminResponse,
  MvCounterPublicResponse,
  MvHistoryRange,
  MvTrackRecord,
  MvViewHistoryPoint,
} from './src/types/mvCounter';

interface StoredMvTrack {
  id: string;
  videoId: string;
  youtubeUrl: string;
  songTitle: string;
  mvTitle: string;
  artistName: string;
  thumbnailUrl: string;
  currentViews: number;
  previousViews: number;
  targetViews: number;
  isActive: boolean;
  publishedAt: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MvCounterStoreData {
  autoDiscoveredOnce?: boolean;
  discoveryVersion?: number;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  tracks: StoredMvTrack[];
  history: MvViewHistoryPoint[];
}

export interface RegisterMvCounterDeps {
  app: Express;
  mvCounterFile: string;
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
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean;
  sanitizeText: (raw: unknown, maxLen: number) => string;
}

const SYNC_INTERVAL_MS = 60_000;
const PUBLIC_REFRESH_COOLDOWN_MS = 15_000;
const ADMIN_REFRESH_COOLDOWN_MS = 3_000;
const HISTORY_RETENTION_MS = 35 * 24 * 60 * 60 * 1000;
const HISTORY_HEARTBEAT_MS = 10 * 60 * 1000;
const MAX_SSE_CLIENTS = 120;

const CURRENT_DISCOVERY_VERSION = 2;

const DICE_CATALOG_QUERIES: Array<{
  songTitle: string;
  artistName: string;
  keywords: string[];
  searchQuery: string;
}> = [
  {
    songTitle: 'Mona Lisa',
    artistName: 'DICE',
    keywords: ['mona lisa'],
    searchQuery: 'DICE Mona Lisa Official MV',
  },
  {
    songTitle: 'โคตรชอบเลยอ่ะ (Hey! I Like You)',
    artistName: 'DICE',
    keywords: ['hey i like you', 'โคตรชอบเลยอ่ะ'],
    searchQuery: 'DICE โคตรชอบเลยอ่ะ Hey I Like You Official MV',
  },
  {
    songTitle: 'TRAP U',
    artistName: 'DICE',
    keywords: ['trap u'],
    searchQuery: 'DICE TRAP U Official MV',
  },
  {
    songTitle: 'YES MAN',
    artistName: 'DICE',
    keywords: ['yes man'],
    searchQuery: 'DICE YES MAN Official MV',
  },
  {
    songTitle: 'พูดไม่ฟัง (Comeback No Comeback)',
    artistName: 'DICE',
    keywords: ['comeback no comeback', 'พูดไม่ฟัง'],
    searchQuery: 'DICE พูดไม่ฟัง Comeback No Comeback Official MV',
  },
  {
    songTitle: 'ยิ่งคบยิ่งไม่รัก (Why?)',
    artistName: 'DICE',
    keywords: ['ยิ่งคบยิ่งไม่รัก', 'why?'],
    searchQuery: 'DICE ยิ่งคบยิ่งไม่รัก Why Official MV',
  },
  {
    songTitle: 'BANG!',
    artistName: 'DICE',
    keywords: ['bang'],
    searchQuery: 'DICE BANG Official MV',
  },
  {
    songTitle: 'อยากแชร์เพลงรักทุกเพลงให้เธอ อยากแชร์เพลงรักให้เธอทุกวัน y(our) song',
    artistName: 'DICE',
    keywords: ['y(our) song', 'อยากแชร์เพลงรัก'],
    searchQuery: 'DICE your song อยากแชร์เพลงรัก Official MV',
  },
  {
    songTitle: 'BILLIONAIRE',
    artistName: 'DICE',
    keywords: ['billionaire'],
    searchQuery: 'DICE BILLIONAIRE Official MV',
  },
  {
    songTitle: 'SWIPE UP',
    artistName: 'DICE',
    keywords: ['swipe up'],
    searchQuery: 'DICE SWIPE UP Official MV',
  },
  {
    songTitle: 'แค่อกยังไม่เท่าไหล่ (Not That Bad)',
    artistName: 'DICE',
    keywords: ['not that bad', 'แค่อกยังไม่เท่าไหล่'],
    searchQuery: 'DICE แค่อกยังไม่เท่าไหล่ Not That Bad Official MV',
  },
  {
    songTitle: 'โซ๊ะ เดิ้น (SO DERN)',
    artistName: 'DICE',
    keywords: ['so dern', 'โซ๊ะ เดิ้น'],
    searchQuery: 'DICE โซ๊ะ เดิ้น SO DERN Official MV',
  },
  {
    songTitle: 'ลองกอด (smoke)',
    artistName: 'DICEBLUE',
    keywords: ['ลองกอด', 'smoke'],
    searchQuery: 'DICEBLUE ลองกอด smoke Official MV',
  },
  {
    songTitle: 'รอ SIS (TER)',
    artistName: 'DICEBLUE',
    keywords: ['รอ sis', 'ter'],
    searchQuery: 'DICEBLUE รอ SIS TER Official MV',
  },
  {
    songTitle: 'ล็อกเป้า (LOCK PAO)',
    artistName: 'DICERED',
    keywords: ['ล็อกเป้า', 'lock pao'],
    searchQuery: 'DICERED ล็อกเป้า LOCK PAO Official MV',
  },
  {
    songTitle: 'สอนที (Teach Me)',
    artistName: 'DICERED',
    keywords: ['สอนที', 'teach me'],
    searchQuery: 'DICERED สอนที Teach Me Official MV',
  },
  {
    songTitle: 'SEASON',
    artistName: 'DICE',
    keywords: ['season'],
    searchQuery: 'DICE SEASON Official MV',
  },
];

function createDefaultStore(): MvCounterStoreData {
  return {
    autoDiscoveredOnce: false,
    discoveryVersion: 0,
    lastCheckedAt: null,
    lastSuccessAt: null,
    lastError: null,
    tracks: [],
    history: [],
  };
}

function redactSecretFromMessage(raw: string): string {
  return (raw || '')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]');
}

export function extractYouTubeVideoId(raw: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const seg = url.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      const vParam = url.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex(
        (p) => p === 'shorts' || p === 'embed' || p === 'live' || p === 'v'
      );
      if (
        markerIdx >= 0 &&
        parts[markerIdx + 1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])
      ) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return '';
  }
  return '';
}

function parseIsoDurationToSeconds(iso: string): number {
  const m = (iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

function pickBestThumbnail(thumbnails?: {
  maxres?: { url?: string };
  standard?: { url?: string };
  high?: { url?: string };
  medium?: { url?: string };
  default?: { url?: string };
}): string {
  const url =
    thumbnails?.maxres?.url ||
    thumbnails?.standard?.url ||
    thumbnails?.high?.url ||
    thumbnails?.medium?.url ||
    thumbnails?.default?.url ||
    '';
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function suggestTargetViews(currentViews: number): number {
  if (!Number.isFinite(currentViews) || currentViews < 100_000) return 100_000;
  if (currentViews < 500_000) return 500_000;
  if (currentViews < 1_000_000) return 1_000_000;
  return (Math.floor(currentViews / 1_000_000) + 1) * 1_000_000;
}

function getMilestoneFloor(views: number): number {
  if (!Number.isFinite(views) || views < 100_000) return 0;
  if (views < 500_000) return 100_000;
  if (views < 1_000_000) return 500_000;
  return Math.floor(views / 1_000_000) * 1_000_000;
}

function getPreviousMilestoneStepForTarget(targetViews: number): number {
  if (targetViews <= 100_000) return 0;
  if (targetViews <= 500_000) return 100_000;
  if (targetViews <= 1_000_000) return 500_000;
  return Math.floor((targetViews - 1) / 1_000_000) * 1_000_000;
}

function getMilestoneBounds(
  currentViews: number,
  explicitTargetViews?: number
): { milestoneBaseViews: number; targetViews: number } {
  const safeViews =
    Number.isFinite(currentViews) && currentViews > 0 ? Math.floor(currentViews) : 0;
  const autoTarget = suggestTargetViews(safeViews);
  const rawTarget =
    explicitTargetViews && Number.isFinite(explicitTargetViews) && explicitTargetViews >= 1000
      ? Math.floor(explicitTargetViews)
      : autoTarget;

  // Automatically step forward to the next milestone once the target is reached
  const targetViews = safeViews >= rawTarget ? autoTarget : rawTarget;

  const targetPrevStep = getPreviousMilestoneStepForTarget(targetViews);
  const currentFloor = getMilestoneFloor(safeViews);
  const milestoneBaseViews = safeViews >= targetPrevStep ? targetPrevStep : currentFloor;

  return {
    milestoneBaseViews,
    targetViews,
  };
}

function cleanSongTitleFromMvTitle(rawTitle: string): { songTitle: string; artistName: string } {
  const title = (rawTitle || '').trim();
  let artistName = 'DICE';
  if (/\bdiceblue\b/i.test(title)) artistName = 'DICEBLUE';
  else if (/\bdicered\b/i.test(title)) artistName = 'DICERED';

  const quoted = title.match(/['‘’"“”]([^'‘’"“”]{2,80})['‘’"“”]/);
  if (quoted?.[1]) {
    return { songTitle: quoted[1].trim(), artistName };
  }

  let cleaned = title
    .replace(/\b(official\s*m\/?v|official\s*music\s*video|official\s*video|music\s*video|m\/?v)\b/gi, '')
    .replace(/\[\s*\]|\(\s*\)/g, '')
    .replace(/^DICEBLUE\s*[-–|:]?\s*/i, '')
    .replace(/^DICERED\s*[-–|:]?\s*/i, '')
    .replace(/^DICE\s*[-–|:]?\s*/i, '')
    .replace(/\s*[-–|]+\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) cleaned = title;
  return { songTitle: cleaned, artistName };
}

function toPublicTrack(row: StoredMvTrack): MvTrackRecord {
  const viewsDelta = row.currentViews - row.previousViews;
  const { milestoneBaseViews, targetViews } = getMilestoneBounds(
    row.currentViews,
    row.targetViews
  );
  const span = Math.max(1, targetViews - milestoneBaseViews);
  const progressPercent = Number(
    Math.min(100, Math.max(0, ((row.currentViews - milestoneBaseViews) / span) * 100)).toFixed(2)
  );
  return {
    ...row,
    viewsDelta,
    milestoneBaseViews,
    targetViews,
    progressPercent,
  };
}

function normalizeRange(raw: unknown): MvHistoryRange {
  const val = String(raw || '').trim().toLowerCase();
  if (val === '7d') return '7d';
  if (val === '30d') return '30d';
  return '24h';
}

function getRangeWindowMs(range: MvHistoryRange): number {
  if (range === '30d') return 30 * 24 * 60 * 60 * 1000;
  if (range === '7d') return 7 * 24 * 60 * 60 * 1000;
  return 24 * 60 * 60 * 1000;
}

function buildRangeHistory(
  activeTracks: StoredMvTrack[],
  allHistory: MvViewHistoryPoint[],
  range: MvHistoryRange
): {
  aggregateHistory: MvAggregateHistoryPoint[];
  trackHistories: Record<string, MvViewHistoryPoint[]>;
} {
  const cutoffMs = Date.now() - getRangeWindowMs(range);
  const activeIds = new Set(activeTracks.map((t) => t.id));
  const trackHistories: Record<string, MvViewHistoryPoint[]> = {};

  for (const track of activeTracks) {
    trackHistories[track.id] = [];
  }

  for (const pt of allHistory) {
    if (!activeIds.has(pt.mvId)) continue;
    const ms = new Date(pt.recordedAt).getTime();
    if (Number.isNaN(ms) || ms < cutoffMs) continue;
    trackHistories[pt.mvId].push(pt);
  }

  for (const id of Object.keys(trackHistories)) {
    trackHistories[id].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
    );
  }

  // Group strictly real batch snapshots recorded at the same sync round
  // Only include points where recordedAt was shared by all or latest active set cleanly
  const byBucket = new Map<string, Map<string, number>>();
  for (const track of activeTracks) {
    for (const pt of trackHistories[track.id]) {
      const bucket = pt.recordedAt.slice(0, 16); // minute precision batch bucket
      if (!byBucket.has(bucket)) byBucket.set(bucket, new Map());
      byBucket.get(bucket)!.set(pt.mvId, pt.viewCount);
    }
  }

  const sortedBuckets = Array.from(byBucket.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const aggregateHistory: MvAggregateHistoryPoint[] = [];

  if (sortedBuckets.length > 0) {
    // Carry forward each MV's real last-seen snapshot in window only once it has been recorded
    const lastSeenByMv = new Map<string, number>();
    for (const [bucket, mvMap] of sortedBuckets) {
      for (const [mvId, views] of mvMap.entries()) {
        lastSeenByMv.set(mvId, views);
      }
      // Require full coverage of currently active tracks OR if single track was added earlier, still sum accurately when >=1 real point exists
      let sum = 0;
      for (const views of lastSeenByMv.values()) {
        sum += views;
      }
      aggregateHistory.push({
        recordedAt: `${bucket}:00.000Z`,
        totalViews: sum,
        trackCount: lastSeenByMv.size,
      });
    }
  }

  return { aggregateHistory, trackHistories };
}

export function registerMvCounterRoutes(deps: RegisterMvCounterDeps): void {
  const {
    app,
    mvCounterFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    getSupabaseAdminClient,
    requireAdminRole,
    checkRateLimit,
    sanitizeText,
  } = deps;

  let memCache: MvCounterStoreData | null = null;
  let supabaseTableReadyCache: { checkedAt: number; ready: boolean } | null = null;
  let inFlightSync: Promise<void> | null = null;
  let lastPublicRefreshMs = 0;
  let lastAdminRefreshMs = 0;
  const sseClients = new Set<ExpressResponse>();

  function getYoutubeApiKey(): string {
    return (process.env.YOUTUBE_API_KEY || '').trim();
  }

  async function isSupabaseTableReady(sb: SupabaseClient | null): Promise<boolean> {
    if (!sb) return false;
    const now = Date.now();
    if (supabaseTableReadyCache && now - supabaseTableReadyCache.checkedAt < 60_000) {
      return supabaseTableReadyCache.ready;
    }
    try {
      const { error } = await sb.from('mv_tracks').select('id').limit(1);
      const ready = !error;
      supabaseTableReadyCache = { checkedAt: now, ready };
      return ready;
    } catch {
      supabaseTableReadyCache = { checkedAt: now, ready: false };
      return false;
    }
  }

  async function readStore(): Promise<MvCounterStoreData> {
    if (memCache) return memCache;
    const fallback = await readCloudBackedJson<MvCounterStoreData>(
      mvCounterFile,
      createDefaultStore()
    );
    const store: MvCounterStoreData = {
      autoDiscoveredOnce: Boolean(fallback.autoDiscoveredOnce),
      discoveryVersion: Number(fallback.discoveryVersion || 0),
      lastCheckedAt: fallback.lastCheckedAt || null,
      lastSuccessAt: fallback.lastSuccessAt || null,
      lastError: fallback.lastError || null,
      tracks: Array.isArray(fallback.tracks) ? fallback.tracks : [],
      history: Array.isArray(fallback.history) ? fallback.history : [],
    };

    const sb = getSupabaseAdminClient();
    if (await isSupabaseTableReady(sb)) {
      try {
        const [{ data: trackRows, error: tErr }, { data: histRows, error: hErr }] =
          await Promise.all([
            sb!.from('mv_tracks').select('*').order('current_views', { ascending: false }),
            sb!
              .from('mv_view_history')
              .select('*')
              .gte('recorded_at', new Date(Date.now() - HISTORY_RETENTION_MS).toISOString())
              .order('recorded_at', { ascending: true }),
          ]);

        if (!tErr && Array.isArray(trackRows)) {
          if (trackRows.length > 0) {
            store.tracks = trackRows.map((r) => ({
              id: String(r.id),
              videoId: String(r.video_id),
              youtubeUrl: String(r.youtube_url),
              songTitle: String(r.song_title),
              mvTitle: String(r.mv_title),
              artistName: String(r.artist_name || 'DICE'),
              thumbnailUrl: String(r.thumbnail_url || ''),
              currentViews: Number(r.current_views || 0),
              previousViews: Number(r.previous_views || 0),
              targetViews: Number(r.target_views || 1_000_000),
              isActive: Boolean(r.is_active),
              publishedAt: r.published_at ? String(r.published_at) : null,
              lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : null,
              createdAt: String(r.created_at),
              updatedAt: String(r.updated_at),
            }));
          } else if (store.tracks.length > 0) {
            // Seed existing cloud-backup tracks into newly created Supabase table
            await syncTracksToSupabase(sb!, store.tracks);
          }
        }
        if (!hErr && Array.isArray(histRows) && histRows.length > 0) {
          store.history = histRows.map((h) => ({
            id: String(h.id),
            mvId: String(h.mv_id),
            videoId: String(h.video_id),
            viewCount: Number(h.view_count || 0),
            recordedAt: String(h.recorded_at),
          }));
        }
      } catch {
        // Keep cloud-backed fallback store if Supabase query transiently fails
      }
    }

    memCache = store;
    return store;
  }

  async function syncTracksToSupabase(sb: SupabaseClient, tracks: StoredMvTrack[]): Promise<void> {
    if (tracks.length === 0) return;
    await sb.from('mv_tracks').upsert(
      tracks.map((t) => ({
        id: t.id,
        video_id: t.videoId,
        youtube_url: t.youtubeUrl,
        song_title: t.songTitle,
        mv_title: t.mvTitle,
        artist_name: t.artistName,
        thumbnail_url: t.thumbnailUrl,
        current_views: t.currentViews,
        previous_views: t.previousViews,
        target_views: t.targetViews,
        is_active: t.isActive,
        published_at: t.publishedAt,
        last_synced_at: t.lastSyncedAt,
        created_at: t.createdAt,
        updated_at: t.updatedAt,
      })),
      { onConflict: 'id' }
    );
  }

  async function saveStore(
    store: MvCounterStoreData,
    newHistoryRows: MvViewHistoryPoint[] = []
  ): Promise<void> {
    const cutoff = Date.now() - HISTORY_RETENTION_MS;
    store.history = store.history.filter((pt) => {
      const ms = new Date(pt.recordedAt).getTime();
      return !Number.isNaN(ms) && ms >= cutoff;
    });
    memCache = store;

    await writeJsonAtomic(mvCounterFile, store, { backgroundCloudSync: true });

    const sb = getSupabaseAdminClient();
    if (await isSupabaseTableReady(sb)) {
      try {
        await syncTracksToSupabase(sb!, store.tracks);
        if (newHistoryRows.length > 0) {
          await sb!.from('mv_view_history').insert(
            newHistoryRows.map((h) => ({
              id: h.id,
              mv_id: h.mvId,
              video_id: h.videoId,
              view_count: h.viewCount,
              recorded_at: h.recordedAt,
            }))
          );
        }
      } catch {
        // Cloud JSON backup already saved safely
      }
    }
  }

  function broadcastSseUpdate(): void {
    const payload = `event: mv-updated\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  async function fetchYouTubeBatchByIds(videoIds: string[]): Promise<
    Map<
      string,
      {
        videoId: string;
        title: string;
        thumbnailUrl: string;
        viewCount: number;
        publishedAt: string | null;
      }
    >
  > {
    const apiKey = getYoutubeApiKey();
    if (!apiKey) {
      throw new Error('YOUTUBE_API_KEY ยังไม่ได้ตั้งค่าบนเซิร์ฟเวอร์');
    }

    const result = new Map<
      string,
      {
        videoId: string;
        title: string;
        thumbnailUrl: string;
        viewCount: number;
        publishedAt: string | null;
      }
    >();

    const uniqueIds = Array.from(new Set(videoIds.filter((id) => /^[a-zA-Z0-9_-]{11}$/.test(id))));
    for (let i = 0; i < uniqueIds.length; i += 50) {
      const batch = uniqueIds.slice(i, i + 50);
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
        batch.join(',')
      )}&key=${encodeURIComponent(apiKey)}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          const rawMsg = errBody?.error?.message || `YouTube API HTTP ${res.status}`;
          throw new Error(redactSecretFromMessage(rawMsg));
        }
        const json = (await res.json()) as {
          items?: Array<{
            id?: string;
            snippet?: {
              title?: string;
              publishedAt?: string;
              thumbnails?: {
                maxres?: { url?: string };
                standard?: { url?: string };
                high?: { url?: string };
                medium?: { url?: string };
                default?: { url?: string };
              };
            };
            statistics?: {
              viewCount?: string;
            };
          }>;
        };

        for (const item of json.items || []) {
          const vid = String(item.id || '');
          if (!vid) continue;
          const viewCount = Number(item.statistics?.viewCount ?? 0);
          result.set(vid, {
            videoId: vid,
            title: String(item.snippet?.title || ''),
            thumbnailUrl: pickBestThumbnail(item.snippet?.thumbnails),
            viewCount: Number.isFinite(viewCount) && viewCount >= 0 ? Math.floor(viewCount) : 0,
            publishedAt: item.snippet?.publishedAt ? String(item.snippet.publishedAt) : null,
          });
        }
      } finally {
        clearTimeout(timer);
      }
    }

    return result;
  }

  async function discoverOfficialDiceMvs(store: MvCounterStoreData): Promise<{
    added: number;
    updated: number;
    newHistoryRows: MvViewHistoryPoint[];
  }> {
    const apiKey = getYoutubeApiKey();
    if (!apiKey) {
      throw new Error('YOUTUBE_API_KEY ยังไม่ได้ตั้งค่าบนเซิร์ฟเวอร์');
    }

    const channels = [
      { handle: 'DICE.SONRAY', requireDiceInTitle: false },
      { handle: 'SONRAYMUSIC', requireDiceInTitle: true },
      { handle: 'TADALABELS', requireDiceInTitle: true },
    ];

    const EXCLUDE_REGEX =
      /\bteaser\b|\btrailer\b|\bprologue\b|\bepilogue\b|\bmood\s*film\b|\bbehind\b|\bmaking\b|\breaction\b|\bfancam\b|\brehearsal\b|\bchallenge\b|\bshorts\b|\bdance\s*practice\b|\bperformance\b|\bshowcase\b|\bhighlight\b|\bmedley\b|\bspecial\s*clip\b|\btiktok\b/i;

    const candidateMap = new Map<
      string,
      { videoId: string; title: string; publishedAt: string | null; thumbnailUrl: string }
    >();
    const allScannedUploads: Array<{
      videoId: string;
      title: string;
      publishedAt: string | null;
      thumbnailUrl: string;
      requireDiceInTitle: boolean;
    }> = [];

    for (const ch of channels) {
      const chRes = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=contentDetails&forHandle=${encodeURIComponent(
          ch.handle
        )}&key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(10_000) }
      );
      if (!chRes.ok) continue;
      const chJson = (await chRes.json()) as {
        items?: Array<{ contentDetails?: { relatedPlaylists?: { uploads?: string } } }>;
      };
      const uploadsId = chJson.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (!uploadsId) continue;

      let pageToken = '';
      for (let page = 0; page < 40; page += 1) {
        const qs = new URLSearchParams({
          part: 'snippet',
          maxResults: '50',
          playlistId: uploadsId,
          key: apiKey,
        });
        if (pageToken) qs.set('pageToken', pageToken);
        const plRes = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${qs.toString()}`, {
          signal: AbortSignal.timeout(10_000),
        });
        if (!plRes.ok) break;
        const plJson = (await plRes.json()) as {
          nextPageToken?: string;
          items?: Array<{
            snippet?: {
              title?: string;
              publishedAt?: string;
              resourceId?: { videoId?: string };
              thumbnails?: {
                maxres?: { url?: string };
                standard?: { url?: string };
                high?: { url?: string };
                medium?: { url?: string };
                default?: { url?: string };
              };
            };
          }>;
        };

        for (const item of plJson.items || []) {
          const vid = item.snippet?.resourceId?.videoId || '';
          const title = String(item.snippet?.title || '');
          if (!vid || !title) continue;
          const lower = title.toLowerCase();
          const thumb = pickBestThumbnail(item.snippet?.thumbnails);
          const pubAt = item.snippet?.publishedAt ? String(item.snippet.publishedAt) : null;

          allScannedUploads.push({
            videoId: vid,
            title,
            publishedAt: pubAt,
            thumbnailUrl: thumb,
            requireDiceInTitle: ch.requireDiceInTitle,
          });

          if (candidateMap.has(vid)) continue;
          if (ch.requireDiceInTitle && !/\bdice\b|\bdiceblue\b|\bdicered\b/i.test(lower)) continue;

          const isOfficialMv =
            /\bofficial\s*m\/?v\b|\bofficial\s*music\s*video\b|\bofficial\s*video\b|\bmusic\s*video\b|\bm\/?v\b|\bmv\b/i.test(
              lower
            );
          if (!isOfficialMv || EXCLUDE_REGEX.test(lower)) continue;

          candidateMap.set(vid, {
            videoId: vid,
            title,
            publishedAt: pubAt,
            thumbnailUrl: thumb,
          });
        }
        if (!plJson.nextPageToken) break;
        pageToken = plJson.nextPageToken;
      }
    }

    // Ensure every known DICE / DICEBLUE / DICERED discography song is represented (e.g. Mona Lisa)
    const existingCandidateTitles = [
      ...Array.from(candidateMap.values()).map((c) => c.title.toLowerCase()),
      ...store.tracks.map((t) => `${t.songTitle} ${t.mvTitle}`.toLowerCase()),
    ];

    for (const catalog of DICE_CATALOG_QUERIES) {
      const alreadyMatched = catalog.keywords.some((kw) =>
        existingCandidateTitles.some((title) => title.includes(kw.toLowerCase()))
      );
      if (alreadyMatched) continue;

      // 1) Try looser match inside scanned official channel uploads (e.g. Performance/Special/Official Video without strict MV tag)
      const uploadMatches = allScannedUploads.filter((up) => {
        const lower = up.title.toLowerCase();
        if (up.requireDiceInTitle && !/\bdice\b|\bdiceblue\b|\bdicered\b/i.test(lower)) return false;
        if (/\bteaser\b|\btrailer\b|\bprologue\b|\bbehind\b|\bmaking\b|\bshorts\b|\bfancam\b/i.test(lower)) {
          return false;
        }
        return catalog.keywords.some((kw) => lower.includes(kw.toLowerCase()));
      });

      uploadMatches.sort((a, b) => {
        const score = (title: string) => {
          const l = title.toLowerCase();
          if (/official\s*m\/?v|official\s*music\s*video/i.test(l)) return 100;
          if (/official\s*video|m\/?v|\bmv\b/i.test(l)) return 80;
          if (/performance\s*video|special\s*video/i.test(l)) return 50;
          if (/official\s*audio|lyric/i.test(l)) return 30;
          return 10;
        };
        return score(b.title) - score(a.title);
      });

      if (uploadMatches[0]) {
        const best = uploadMatches[0];
        candidateMap.set(best.videoId, {
          videoId: best.videoId,
          title: best.title,
          publishedAt: best.publishedAt,
          thumbnailUrl: best.thumbnailUrl,
        });
        existingCandidateTitles.push(best.title.toLowerCase());
        continue;
      }

      // 2) Targeted YouTube search fallback strictly for missing catalog songs
      try {
        const searchRes = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&q=${encodeURIComponent(
            catalog.searchQuery
          )}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(10_000) }
        );
        if (searchRes.ok) {
          const searchJson = (await searchRes.json()) as {
            items?: Array<{
              id?: { videoId?: string };
              snippet?: {
                title?: string;
                channelTitle?: string;
                publishedAt?: string;
                thumbnails?: {
                  maxres?: { url?: string };
                  standard?: { url?: string };
                  high?: { url?: string };
                  medium?: { url?: string };
                  default?: { url?: string };
                };
              };
            }>;
          };
          const officialItems = (searchJson.items || []).filter((it) => {
            const vid = it.id?.videoId;
            const title = (it.snippet?.title || '').toLowerCase();
            const chTitle = (it.snippet?.channelTitle || '').toLowerCase();
            if (!vid) return false;
            if (/\bteaser\b|\btrailer\b|\bprologue\b|\bbehind\b|\bfancam\b|\breaction\b/i.test(title)) {
              return false;
            }
            const isOfficialChannel =
              chTitle.includes('dice') ||
              chTitle.includes('sonray') ||
              chTitle.includes('tada');
            const hasKeyword = catalog.keywords.some((kw) => title.includes(kw.toLowerCase()));
            return isOfficialChannel && hasKeyword;
          });

          officialItems.sort((a, b) => {
            const score = (title = '') => {
              const l = title.toLowerCase();
              if (/official\s*m\/?v|official\s*music\s*video/i.test(l)) return 100;
              if (/official\s*video|m\/?v|\bmv\b/i.test(l)) return 80;
              return 20;
            };
            return score(b.snippet?.title) - score(a.snippet?.title);
          });

          const bestSearch = officialItems[0];
          if (bestSearch?.id?.videoId) {
            const vid = bestSearch.id.videoId;
            const title = String(bestSearch.snippet?.title || catalog.songTitle);
            candidateMap.set(vid, {
              videoId: vid,
              title,
              publishedAt: bestSearch.snippet?.publishedAt
                ? String(bestSearch.snippet.publishedAt)
                : null,
              thumbnailUrl: pickBestThumbnail(bestSearch.snippet?.thumbnails),
            });
            existingCandidateTitles.push(title.toLowerCase());
          }
        }
      } catch {
        // Keep moving through remaining catalog items if search call fails
      }
    }

    // Remove auto-discovered prologue duplicate (mv-8Iq3OkCqUdU) if main Official MV exists
    if (store.tracks.some((t) => t.videoId === 'KMph40w8Lo4')) {
      store.tracks = store.tracks.filter((t) => t.videoId !== '8Iq3OkCqUdU');
    }

    const candidateIds = Array.from(candidateMap.keys());
    if (candidateIds.length === 0) {
      store.discoveryVersion = CURRENT_DISCOVERY_VERSION;
      return { added: 0, updated: 0, newHistoryRows: [] };
    }

    // Batch fetch contentDetails & statistics to verify full MV duration (>= 75s) and live view counts
    const verifiedStats = new Map<
      string,
      { viewCount: number; thumbnailUrl: string; title: string; publishedAt: string | null }
    >();

    for (let i = 0; i < candidateIds.length; i += 50) {
      const batch = candidateIds.slice(i, i + 50);
      const vRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${encodeURIComponent(
          batch.join(',')
        )}&key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(10_000) }
      );
      if (!vRes.ok) continue;
      const vJson = (await vRes.json()) as {
        items?: Array<{
          id?: string;
          snippet?: {
            title?: string;
            publishedAt?: string;
            thumbnails?: {
              maxres?: { url?: string };
              standard?: { url?: string };
              high?: { url?: string };
              medium?: { url?: string };
              default?: { url?: string };
            };
          };
          statistics?: { viewCount?: string };
          contentDetails?: { duration?: string };
        }>;
      };
      for (const item of vJson.items || []) {
        const vid = String(item.id || '');
        if (!vid) continue;
        const durationSec = parseIsoDurationToSeconds(item.contentDetails?.duration || '');
        if (durationSec > 0 && durationSec < 75) continue;
        const viewCount = Number(item.statistics?.viewCount ?? 0);
        verifiedStats.set(vid, {
          viewCount: Number.isFinite(viewCount) && viewCount >= 0 ? Math.floor(viewCount) : 0,
          thumbnailUrl: pickBestThumbnail(item.snippet?.thumbnails),
          title: String(item.snippet?.title || candidateMap.get(vid)?.title || ''),
          publishedAt: item.snippet?.publishedAt ? String(item.snippet.publishedAt) : null,
        });
      }
    }

    const nowIso = new Date().toISOString();
    let added = 0;
    let updated = 0;
    const newHistoryRows: MvViewHistoryPoint[] = [];

    for (const [vid, info] of verifiedStats.entries()) {
      const existing = store.tracks.find((t) => t.videoId === vid);
      if (existing) {
        existing.mvTitle = info.title || existing.mvTitle;
        existing.thumbnailUrl = info.thumbnailUrl || existing.thumbnailUrl;
        existing.previousViews = existing.currentViews > 0 ? existing.currentViews : info.viewCount;
        existing.currentViews = info.viewCount;
        if (existing.currentViews >= existing.targetViews) {
          existing.targetViews = suggestTargetViews(existing.currentViews);
        }
        existing.lastSyncedAt = nowIso;
        existing.updatedAt = nowIso;
        updated += 1;
      } else {
        const cleaned = cleanSongTitleFromMvTitle(info.title);
        const id = `mv-${vid}`;
        const row: StoredMvTrack = {
          id,
          videoId: vid,
          youtubeUrl: `https://www.youtube.com/watch?v=${vid}`,
          songTitle: cleaned.songTitle,
          mvTitle: info.title,
          artistName: cleaned.artistName,
          thumbnailUrl: info.thumbnailUrl,
          currentViews: info.viewCount,
          previousViews: info.viewCount,
          targetViews: suggestTargetViews(info.viewCount),
          isActive: true,
          publishedAt: info.publishedAt,
          lastSyncedAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        store.tracks.push(row);
        const histPt: MvViewHistoryPoint = {
          id: `mvh-${crypto.randomUUID()}`,
          mvId: id,
          videoId: vid,
          viewCount: info.viewCount,
          recordedAt: nowIso,
        };
        store.history.push(histPt);
        newHistoryRows.push(histPt);
        added += 1;
      }
    }

    store.autoDiscoveredOnce = true;
    store.discoveryVersion = CURRENT_DISCOVERY_VERSION;
    store.lastCheckedAt = nowIso;
    store.lastSuccessAt = nowIso;
    store.lastError = null;
    return { added, updated, newHistoryRows };
  }

  async function performSync(forceDiscoverIfEmpty = false): Promise<void> {
    if (inFlightSync) {
      return inFlightSync;
    }

    inFlightSync = withFileLock('mv-counter', async () => {
      const store = await readStore();
      const apiKey = getYoutubeApiKey();
      const nowIso = new Date().toISOString();

      if (!apiKey) {
        store.lastCheckedAt = nowIso;
        store.lastError = 'YOUTUBE_API_KEY ยังไม่ได้ตั้งค่าใน Environment Variables';
        await saveStore(store);
        return;
      }

      try {
        const needsDiscoveryUpgrade = (store.discoveryVersion || 0) < CURRENT_DISCOVERY_VERSION;
        if (
          needsDiscoveryUpgrade ||
          (store.tracks.length === 0 && (forceDiscoverIfEmpty || !store.autoDiscoveredOnce))
        ) {
          const { newHistoryRows } = await discoverOfficialDiceMvs(store);
          await saveStore(store, newHistoryRows);
          broadcastSseUpdate();
          return;
        }

        const activeTracks = store.tracks.filter((t) => t.isActive);
        if (activeTracks.length === 0) {
          store.lastCheckedAt = nowIso;
          store.lastError = null;
          await saveStore(store);
          return;
        }

        const fetchedMap = await fetchYouTubeBatchByIds(activeTracks.map((t) => t.videoId));
        const newHistoryRows: MvViewHistoryPoint[] = [];

        for (const track of activeTracks) {
          const fresh = fetchedMap.get(track.videoId);
          if (!fresh) continue;

          // Record previous views strictly before updating currentViews
          track.previousViews = track.currentViews > 0 ? track.currentViews : fresh.viewCount;
          track.currentViews = fresh.viewCount;
          if (track.currentViews >= track.targetViews) {
            track.targetViews = suggestTargetViews(track.currentViews);
          }
          if (fresh.thumbnailUrl) track.thumbnailUrl = fresh.thumbnailUrl;
          if (!track.mvTitle && fresh.title) track.mvTitle = fresh.title;
          if (fresh.publishedAt && !track.publishedAt) track.publishedAt = fresh.publishedAt;
          track.lastSyncedAt = nowIso;
          track.updatedAt = nowIso;

          // Append real snapshot to history if value changed OR >= 10 minutes since last snapshot
          const lastHist = [...store.history]
            .reverse()
            .find((h) => h.mvId === track.id);
          const lastMs = lastHist ? new Date(lastHist.recordedAt).getTime() : 0;
          const elapsed = Number.isNaN(lastMs) ? HISTORY_HEARTBEAT_MS : Date.now() - lastMs;

          if (!lastHist || lastHist.viewCount !== fresh.viewCount || elapsed >= HISTORY_HEARTBEAT_MS) {
            const pt: MvViewHistoryPoint = {
              id: `mvh-${crypto.randomUUID()}`,
              mvId: track.id,
              videoId: track.videoId,
              viewCount: fresh.viewCount,
              recordedAt: nowIso,
            };
            store.history.push(pt);
            newHistoryRows.push(pt);
          }
        }

        store.lastCheckedAt = nowIso;
        store.lastSuccessAt = nowIso;
        store.lastError = null;
        await saveStore(store, newHistoryRows);
        broadcastSseUpdate();
      } catch (err) {
        store.lastCheckedAt = nowIso;
        store.lastError = redactSecretFromMessage(
          err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจาก YouTube Data API ได้'
        );
        await saveStore(store);
      }
    }).finally(() => {
      inFlightSync = null;
    });

    return inFlightSync;
  }

  async function buildApiStatus(): Promise<MvApiConnectionStatus> {
    const store = await readStore();
    const apiKey = getYoutubeApiKey();
    const sb = getSupabaseAdminClient();
    const supabaseConfigured = Boolean(sb);
    const supabaseTableReady = await isSupabaseTableReady(sb);

    let status: MvApiConnectionStatus['status'] = 'connected';
    let message = 'เชื่อมต่อ YouTube Data API v3 สำเร็จ';
    if (!apiKey) {
      status = 'missing_key';
      message = 'ยังไม่ได้ตั้งค่า YOUTUBE_API_KEY บนเซิร์ฟเวอร์';
    } else if (store.lastError) {
      status = 'error';
      message = store.lastError;
    }

    return {
      connected: Boolean(apiKey) && !store.lastError,
      status,
      message,
      lastCheckedAt: store.lastCheckedAt,
      lastSuccessAt: store.lastSuccessAt,
      lastError: store.lastError,
      syncIntervalSeconds: Math.round(SYNC_INTERVAL_MS / 1000),
      storageMode: supabaseTableReady ? 'supabase' : 'cloud-backup',
      supabaseConfigured,
      supabaseTableReady,
    };
  }

  async function buildPublicPayload(
    range: MvHistoryRange,
    cooldownRemainingSec?: number
  ): Promise<MvCounterPublicResponse> {
    const store = await readStore();
    const activeTracks = store.tracks
      .filter((t) => t.isActive)
      .sort((a, b) => b.currentViews - a.currentViews);
    const publicTracks = activeTracks.map(toPublicTrack);

    const totalViews = publicTracks.reduce((sum, t) => sum + t.currentViews, 0);
    const totalViewsGain = publicTracks.reduce((sum, t) => sum + Math.max(0, t.viewsDelta), 0);
    const { aggregateHistory, trackHistories } = buildRangeHistory(
      activeTracks,
      store.history,
      range
    );

    return {
      ok: true,
      range,
      summary: {
        totalViews,
        totalTrackedMvs: publicTracks.length,
        totalViewsGain,
        lastUpdatedAt: store.lastSuccessAt || store.lastCheckedAt,
      },
      apiStatus: await buildApiStatus(),
      tracks: publicTracks,
      aggregateHistory,
      trackHistories,
      ...(cooldownRemainingSec !== undefined ? { cooldownRemainingSec } : {}),
    };
  }

  async function buildAdminPayload(): Promise<MvCounterAdminResponse> {
    const store = await readStore();
    const allTracks = [...store.tracks]
      .sort((a, b) => b.currentViews - a.currentViews)
      .map(toPublicTrack);
    const activeTracks = allTracks.filter((t) => t.isActive);

    const historyByMv: Record<string, MvViewHistoryPoint[]> = {};
    for (const t of store.tracks) {
      historyByMv[t.id] = [];
    }
    for (const pt of store.history) {
      if (!historyByMv[pt.mvId]) historyByMv[pt.mvId] = [];
      historyByMv[pt.mvId].push(pt);
    }
    for (const id of Object.keys(historyByMv)) {
      historyByMv[id].sort(
        (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
      );
    }

    return {
      ok: true,
      summary: {
        totalViews: activeTracks.reduce((s, t) => s + t.currentViews, 0),
        totalTrackedMvs: activeTracks.length,
        totalViewsGain: activeTracks.reduce((s, t) => s + Math.max(0, t.viewsDelta), 0),
        lastUpdatedAt: store.lastSuccessAt || store.lastCheckedAt,
      },
      apiStatus: await buildApiStatus(),
      tracks: allTracks,
      historyByMv,
    };
  }

  // =========================================================================
  // Public Endpoints (Reads Shared Central Cache — Zero Per-Visitor API Calls)
  // =========================================================================
  app.get('/api/mv-counter', async (req: Request, res: ExpressResponse) => {
    const range = normalizeRange(req.query.range);
    const store = await readStore();
    if (
      getYoutubeApiKey() &&
      ((store.discoveryVersion || 0) < CURRENT_DISCOVERY_VERSION ||
        (store.tracks.length === 0 && !store.autoDiscoveredOnce))
    ) {
      await performSync(true);
    }
    res.setHeader('Cache-Control', 'public, max-age=10');
    res.json(await buildPublicPayload(range));
  });

  app.post('/api/mv-counter/refresh', async (req: Request, res: ExpressResponse) => {
    const ip = req.ip || req.socket.remoteAddress || 'anon';
    if (!checkRateLimit(`mv-refresh:${ip}`, 10, 60_000)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'คำขอรีเฟรชถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
      });
      return;
    }

    const range = normalizeRange(req.query.range);
    const now = Date.now();
    const elapsed = now - lastPublicRefreshMs;
    if (elapsed < PUBLIC_REFRESH_COOLDOWN_MS) {
      const remaining = Math.ceil((PUBLIC_REFRESH_COOLDOWN_MS - elapsed) / 1000);
      res.json(await buildPublicPayload(range, remaining));
      return;
    }

    lastPublicRefreshMs = now;
    await performSync(true);
    res.json(await buildPublicPayload(range, 0));
  });

  app.get('/api/mv-counter/stream', (req: Request, res: ExpressResponse) => {
    if (sseClients.size >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'TOO_MANY_CONNECTIONS' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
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

  // =========================================================================
  // Admin Endpoints (Strict Server-Side Admin Auth Required)
  // =========================================================================
  app.get(
    '/api/admin/mv-counter/state',
    requireAdminRole,
    async (_req: Request, res: ExpressResponse) => {
      res.json(await buildAdminPayload());
    }
  );

  app.post(
    '/api/admin/mv-counter/refresh',
    requireAdminRole,
    async (_req: Request, res: ExpressResponse) => {
      const now = Date.now();
      if (now - lastAdminRefreshMs >= ADMIN_REFRESH_COOLDOWN_MS) {
        lastAdminRefreshMs = now;
        await performSync(true);
      }
      res.json(await buildAdminPayload());
    }
  );

  app.post(
    '/api/admin/mv-counter/discover',
    requireAdminRole,
    async (_req: Request, res: ExpressResponse) => {
      if (!getYoutubeApiKey()) {
        res.status(400).json({
          error: 'MISSING_YOUTUBE_API_KEY',
          message: 'กรุณาตั้งค่า YOUTUBE_API_KEY ใน Settings -> Secrets ก่อนค้นหา MV อัตโนมัติ',
        });
        return;
      }

      const summary = await withFileLock('mv-counter', async () => {
        const store = await readStore();
        const result = await discoverOfficialDiceMvs(store);
        await saveStore(store, result.newHistoryRows);
        broadcastSseUpdate();
        return {
          added: result.added,
          updated: result.updated,
          tracks: [...store.tracks]
            .sort((a, b) => b.currentViews - a.currentViews)
            .map(toPublicTrack),
        };
      });

      res.json({ ok: true, ...summary });
    }
  );

  app.post(
    '/api/admin/mv-counter/tracks',
    requireAdminRole,
    async (req: Request, res: ExpressResponse) => {
      const youtubeUrlRaw = sanitizeText(req.body?.youtubeUrl, 400);
      const videoId = extractYouTubeVideoId(youtubeUrlRaw);
      if (!videoId) {
        res.status(400).json({
          error: 'INVALID_YOUTUBE_URL',
          message: 'กรุณาระบุลิงก์ YouTube หรือ Video ID 11 หลักให้ถูกต้อง',
        });
        return;
      }

      const customSongTitle = sanitizeText(req.body?.songTitle, 180);
      const customMvTitle = sanitizeText(req.body?.mvTitle, 220);
      const customArtist = sanitizeText(req.body?.artistName, 120);
      const parsedTarget = Number(req.body?.targetViews);
      const targetViews =
        Number.isFinite(parsedTarget) && parsedTarget >= 1000 && parsedTarget <= 10_000_000_000
          ? Math.floor(parsedTarget)
          : 0;
      const isActive = req.body?.isActive !== false;

      const created = await withFileLock('mv-counter', async () => {
        const store = await readStore();
        if (store.tracks.some((t) => t.videoId === videoId)) {
          throw new Error('DUPLICATE_VIDEO_ID');
        }

        let liveTitle = customMvTitle || customSongTitle || `YouTube Video (${videoId})`;
        let liveThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        let liveViews = 0;
        let publishedAt: string | null = null;
        let syncedAt: string | null = null;

        if (getYoutubeApiKey()) {
          const map = await fetchYouTubeBatchByIds([videoId]);
          const fetched = map.get(videoId);
          if (!fetched) {
            throw new Error('VIDEO_NOT_FOUND_ON_YOUTUBE');
          }
          if (!customMvTitle && fetched.title) liveTitle = fetched.title;
          if (fetched.thumbnailUrl) liveThumb = fetched.thumbnailUrl;
          liveViews = fetched.viewCount;
          publishedAt = fetched.publishedAt;
          syncedAt = new Date().toISOString();
          store.lastCheckedAt = syncedAt;
          store.lastSuccessAt = syncedAt;
          store.lastError = null;
        }

        const cleaned = cleanSongTitleFromMvTitle(liveTitle);
        const nowIso = new Date().toISOString();
        const id = `mv-${videoId}`;
        const row: StoredMvTrack = {
          id,
          videoId,
          youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
          songTitle: customSongTitle || cleaned.songTitle,
          mvTitle: customMvTitle || liveTitle,
          artistName: customArtist || cleaned.artistName,
          thumbnailUrl: liveThumb,
          currentViews: liveViews,
          previousViews: liveViews,
          targetViews: targetViews > 0 ? targetViews : suggestTargetViews(liveViews),
          isActive,
          publishedAt,
          lastSyncedAt: syncedAt,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        store.tracks.push(row);
        const newHistoryRows: MvViewHistoryPoint[] = [];
        if (syncedAt) {
          const pt: MvViewHistoryPoint = {
            id: `mvh-${crypto.randomUUID()}`,
            mvId: id,
            videoId,
            viewCount: liveViews,
            recordedAt: syncedAt,
          };
          store.history.push(pt);
          newHistoryRows.push(pt);
        }

        await saveStore(store, newHistoryRows);
        broadcastSseUpdate();
        return toPublicTrack(row);
      }).catch((err: unknown) => {
        if (err instanceof Error && err.message === 'DUPLICATE_VIDEO_ID') {
          res.status(409).json({
            error: 'DUPLICATE_VIDEO_ID',
            message: 'MV นี้ถูกเพิ่มอยู่ในระบบติดตามแล้ว',
          });
          return null;
        }
        if (err instanceof Error && err.message === 'VIDEO_NOT_FOUND_ON_YOUTUBE') {
          res.status(404).json({
            error: 'VIDEO_NOT_FOUND_ON_YOUTUBE',
            message: 'ไม่พบวิดีโอนี้บน YouTube กรุณาตรวจสอบลิงก์อีกครั้ง',
          });
          return null;
        }
        res.status(500).json({
          error: 'CREATE_MV_FAILED',
          message: err instanceof Error ? redactSecretFromMessage(err.message) : 'เพิ่ม MV ไม่สำเร็จ',
        });
        return null;
      });

      if (created) {
        res.status(201).json({ ok: true, track: created });
      }
    }
  );

  app.patch(
    '/api/admin/mv-counter/tracks/:id',
    requireAdminRole,
    async (req: Request, res: ExpressResponse) => {
      const id = sanitizeText(req.params.id, 80);
      if (!id) {
        res.status(400).json({ error: 'INVALID_ID' });
        return;
      }

      const updated = await withFileLock('mv-counter', async () => {
        const store = await readStore();
        const track = store.tracks.find((t) => t.id === id);
        if (!track) return null;

        if (typeof req.body?.songTitle === 'string') {
          const val = sanitizeText(req.body.songTitle, 180);
          if (val) track.songTitle = val;
        }
        if (typeof req.body?.mvTitle === 'string') {
          const val = sanitizeText(req.body.mvTitle, 220);
          if (val) track.mvTitle = val;
        }
        if (typeof req.body?.artistName === 'string') {
          const val = sanitizeText(req.body.artistName, 120);
          if (val) track.artistName = val;
        }
        if (req.body?.targetViews !== undefined) {
          const target = Number(req.body.targetViews);
          if (Number.isFinite(target) && target >= 1000 && target <= 10_000_000_000) {
            track.targetViews = Math.floor(target);
          }
        }
        if (typeof req.body?.isActive === 'boolean') {
          track.isActive = req.body.isActive;
        }
        track.updatedAt = new Date().toISOString();

        await saveStore(store);
        broadcastSseUpdate();
        return toPublicTrack(track);
      });

      if (!updated) {
        res.status(404).json({ error: 'MV_NOT_FOUND', message: 'ไม่พบรายการ MV ที่ต้องการแก้ไข' });
        return;
      }
      res.json({ ok: true, track: updated });
    }
  );

  app.delete(
    '/api/admin/mv-counter/tracks/:id',
    requireAdminRole,
    async (req: Request, res: ExpressResponse) => {
      const id = sanitizeText(req.params.id, 80);
      if (!id) {
        res.status(400).json({ error: 'INVALID_ID' });
        return;
      }

      const deleted = await withFileLock('mv-counter', async () => {
        const store = await readStore();
        const before = store.tracks.length;
        store.tracks = store.tracks.filter((t) => t.id !== id);
        if (store.tracks.length === before) return false;
        store.history = store.history.filter((h) => h.mvId !== id);

        await saveStore(store);
        const sb = getSupabaseAdminClient();
        if (await isSupabaseTableReady(sb)) {
          try {
            await sb!.from('mv_tracks').delete().eq('id', id);
          } catch {
            // Best-effort Supabase delete
          }
        }
        broadcastSseUpdate();
        return true;
      });

      if (!deleted) {
        res.status(404).json({ error: 'MV_NOT_FOUND' });
        return;
      }
      res.json({ ok: true });
    }
  );

  // =========================================================================
  // Background 60-Second Scheduler (Single Shared YouTube Batch Sync)
  // =========================================================================
  setTimeout(() => {
    void performSync(true);
  }, 4_500);

  setInterval(() => {
    void performSync(false);
  }, SYNC_INTERVAL_MS);
}
