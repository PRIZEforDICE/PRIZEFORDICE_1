import type {
  DiceChartAdminStateResponse,
  DiceChartArtist,
  DiceChartOverviewResponse,
  DiceChartPlatformConfig,
  DiceChartPlatformResponse,
  DiceChartPlatformSlug,
  DiceChartRankingRecord,
  DiceChartSong,
  DiceChartSongDetailResponse,
  DiceChartSyncItemResult,
} from '../types/diceChart';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const errMsg =
      (data && typeof data.message === 'string' && data.message) ||
      (data && typeof data.error === 'string' && data.error) ||
      `HTTP_${res.status}`;
    throw new Error(errMsg);
  }
  return data as unknown as T;
}

function authHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchDiceChartOverview(fresh = false): Promise<DiceChartOverviewResponse> {
  const qs = fresh ? '?fresh=1' : '';
  const res = await fetch(`/api/dice-chart/overview${qs}`);
  return parseJsonOrThrow<DiceChartOverviewResponse>(res);
}

export async function fetchDiceChartPlatform(
  slug: DiceChartPlatformSlug,
  params?: {
    q?: string;
    country?: string;
    timeframe?: string;
    category?: string;
    page?: number;
    limit?: number;
  }
): Promise<DiceChartPlatformResponse> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.country) search.set('country', params.country);
  if (params?.timeframe) search.set('timeframe', params.timeframe);
  if (params?.category) search.set('category', params.category);
  if (params?.page) search.set('page', String(params.page));
  if (params?.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  const res = await fetch(`/api/dice-chart/platform/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`);
  return parseJsonOrThrow<DiceChartPlatformResponse>(res);
}

export async function fetchDiceChartSongs(params?: {
  q?: string;
  platform?: 'all' | DiceChartPlatformSlug;
  artistId?: string;
  page?: number;
  limit?: number;
}): Promise<{
  ok: true;
  page: number;
  limit: number;
  total: number;
  items: DiceChartSong[];
}> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.platform) search.set('platform', params.platform);
  if (params?.artistId) search.set('artistId', params.artistId);
  if (params?.page) search.set('page', String(params.page));
  if (params?.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  const res = await fetch(`/api/dice-chart/songs${qs ? `?${qs}` : ''}`);
  return parseJsonOrThrow(res);
}

export async function fetchDiceChartSongDetail(
  slug: string,
  period: '7d' | '30d' | '90d' | 'all' = '30d'
): Promise<DiceChartSongDetailResponse> {
  const res = await fetch(
    `/api/dice-chart/songs/${encodeURIComponent(slug)}?period=${encodeURIComponent(period)}`
  );
  return parseJsonOrThrow<DiceChartSongDetailResponse>(res);
}

export function subscribeDiceChartStream(
  onUpdate: (payload: { lastUpdated?: string | null }) => void
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }
  const source = new EventSource('/api/dice-chart/stream');
  const handler = (ev: MessageEvent<string>) => {
    try {
      const parsed = JSON.parse(ev.data || '{}') as { lastUpdated?: string | null };
      onUpdate(parsed);
    } catch {
      onUpdate({});
    }
  };
  source.addEventListener('dice_chart_updated', handler as EventListener);
  return () => {
    source.removeEventListener('dice_chart_updated', handler as EventListener);
    source.close();
  };
}

// ============================================================================
// Admin API Client
// ============================================================================

export async function fetchAdminDiceChartState(
  token: string | null
): Promise<DiceChartAdminStateResponse> {
  const res = await fetch('/api/admin/dice-chart/state', {
    headers: authHeaders(token),
  });
  return parseJsonOrThrow<DiceChartAdminStateResponse>(res);
}

export interface SaveSongPayload {
  title: string;
  subtitle?: string;
  artistId?: string;
  artistName?: string;
  albumName?: string;
  releaseDate?: string;
  coverUrl?: string;
  description?: string;
  youtubeUrl?: string;
  youtubeVideoId?: string;
  spotifyUrl?: string;
  spotifyTrackId?: string;
}

export async function createDiceChartSong(
  token: string | null,
  payload: SaveSongPayload
): Promise<{ ok: true; song: DiceChartSong }> {
  const res = await fetch('/api/admin/dice-chart/songs', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function updateDiceChartSong(
  token: string | null,
  id: string,
  payload: Partial<SaveSongPayload>
): Promise<{ ok: true; song: DiceChartSong }> {
  const res = await fetch(`/api/admin/dice-chart/songs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteDiceChartSong(
  token: string | null,
  id: string
): Promise<{ ok: true }> {
  const res = await fetch(`/api/admin/dice-chart/songs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJsonOrThrow(res);
}

export interface SaveArtistPayload {
  name: string;
  unitName?: string;
  youtubeChannelId?: string;
  spotifyArtistId?: string;
  imageUrl?: string;
  isPrimary?: boolean;
}

export async function createDiceChartArtist(
  token: string | null,
  payload: SaveArtistPayload
): Promise<{ ok: true; artist: DiceChartArtist }> {
  const res = await fetch('/api/admin/dice-chart/artists', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function updateDiceChartArtist(
  token: string | null,
  id: string,
  payload: Partial<SaveArtistPayload>
): Promise<{ ok: true; artist: DiceChartArtist }> {
  const res = await fetch(`/api/admin/dice-chart/artists/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteDiceChartArtist(
  token: string | null,
  id: string
): Promise<{ ok: true }> {
  const res = await fetch(`/api/admin/dice-chart/artists/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJsonOrThrow(res);
}

export async function updateDiceChartPlatform(
  token: string | null,
  slug: DiceChartPlatformSlug,
  payload: {
    enabled?: boolean;
    syncIntervalMinutes?: number;
    countryScope?: string;
  }
): Promise<{ ok: true; platform: DiceChartPlatformConfig }> {
  const res = await fetch(`/api/admin/dice-chart/platforms/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export interface CreateManualEntryPayload {
  songId: string;
  platform: DiceChartPlatformSlug;
  rank: number;
  previousRank?: number | null;
  peakRank?: number | null;
  metricValue?: number | null;
  metricLabel?: string;
  chartCategory?: string;
  country?: string;
  timeframe?: 'daily' | 'weekly' | 'monthly';
  sourceNote?: string;
  isNew?: boolean;
}

export async function createManualRankingEntry(
  token: string | null,
  payload: CreateManualEntryPayload
): Promise<{ ok: true; ranking: DiceChartRankingRecord }> {
  const res = await fetch('/api/admin/dice-chart/manual-entry', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteManualRankingEntry(
  token: string | null,
  id: string
): Promise<{ ok: true }> {
  const res = await fetch(`/api/admin/dice-chart/manual-entry/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseJsonOrThrow(res);
}

export async function triggerDiceChartSync(
  token: string | null,
  platform: DiceChartPlatformSlug | 'all' = 'all'
): Promise<{
  ok: boolean;
  syncedAt?: string;
  results: DiceChartSyncItemResult[];
  resultsByPlatform?: Record<string, DiceChartSyncItemResult>;
}> {
  const res = await fetch('/api/admin/dice-chart/sync', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ platform }),
  });
  return parseJsonOrThrow(res);
}

export async function triggerDiceChartAutoDiscover(
  token: string | null,
  options?: { platform?: DiceChartPlatformSlug | 'all'; overwrite?: boolean }
): Promise<{
  ok: boolean;
  youtubeLinked: number;
  spotifyLinked: number;
  details: string[];
}> {
  const res = await fetch('/api/admin/dice-chart/auto-discover', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      platform: options?.platform || 'all',
      overwrite: Boolean(options?.overwrite),
    }),
  });
  return parseJsonOrThrow(res);
}
