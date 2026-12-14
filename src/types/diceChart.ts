export type DiceChartPlatformSlug = 'youtube' | 'spotify';

export type DiceChartEntryType = 'api' | 'manual';

export interface DiceChartArtist {
  id: string;
  name: string;
  unitName?: string;
  spotifyArtistId?: string;
  youtubeChannelId?: string;
  imageUrl?: string;
  isPrimary?: boolean;
  createdAt?: string;
}

export interface DiceChartSongPlatformLink {
  id: string;
  songId: string;
  platform: DiceChartPlatformSlug;
  platformTrackId: string;
  externalUrl: string;
  isActive: boolean;
}

export interface DiceChartSong {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  artistId: string;
  artistName: string;
  albumName: string;
  releaseDate: string;
  coverUrl?: string;
  description?: string;
  youtubeVideoId?: string;
  youtubeUrl?: string;
  spotifyTrackId?: string;
  spotifyUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DiceChartPlatformConfig {
  platform: DiceChartPlatformSlug;
  displayName: string;
  subtitle: string;
  enabled: boolean;
  isConnected: boolean;
  connectionNote: string;
  syncIntervalMinutes: number;
  countryScope: string;
  lastSyncedAt: string | null;
  lastStatus: 'connected' | 'not_connected' | 'error' | 'disabled';
  lastError: string | null;
}

export interface DiceChartRankingRecord {
  id: string;
  songId: string;
  platform: DiceChartPlatformSlug;
  chartCategory: string;
  country: string;
  timeframe: 'daily' | 'weekly' | 'monthly';
  rank: number;
  previousRank: number | null;
  peakRank: number;
  rankDelta: number | null;
  isNew: boolean;
  entryType: DiceChartEntryType;
  metricLabel: string;
  metricValue: number | null;
  sourceNote?: string;
  recordedAt: string;
}

export interface DiceChartStreamingStatRecord {
  id: string;
  songId: string;
  platform: DiceChartPlatformSlug;
  recordedAt: string;
  youtubeViews: number | null;
  youtubeLikes: number | null;
  youtubeComments: number | null;
  spotifyPopularity: number | null;
  dailyGrowth: number | null;
  weeklyGrowth: number | null;
  monthlyGrowth: number | null;
  entryType: DiceChartEntryType;
  sourceNote?: string;
}

export interface DiceChartHistoryPoint {
  id: string;
  songId: string;
  platform: DiceChartPlatformSlug;
  rank: number | null;
  metricValue: number | null;
  entryType: DiceChartEntryType;
  recordedAt: string;
}

export interface DiceChartSyncLog {
  id: string;
  platform: DiceChartPlatformSlug | 'all';
  status: 'success' | 'error' | 'skipped';
  triggerType: 'scheduled' | 'manual';
  songsProcessed: number;
  recordsUpdated: number;
  message: string;
  createdAt: string;
}

export interface DiceChartResolvedRankingRow extends DiceChartRankingRecord {
  song: DiceChartSong;
}

export interface DiceChartApiConnectionInfo {
  platform: DiceChartPlatformSlug;
  providerName: string;
  authMode: string;
  quotaDailyLimit: number | null;
  rateLimitRpm: number | null;
  lastTokenRefreshedAt: string | null;
  isConfigured: boolean;
  envVarHint: string;
}

export interface DiceChartSyncItemResult {
  platform: DiceChartPlatformSlug;
  status: 'success' | 'error' | 'disabled' | 'not_connected' | 'no_linked_songs';
  updated: number;
  error?: string;
  message: string;
}

export interface DiceChartExternalChartEntry {
  rank: number;
  previousRank: number | null;
  rankDelta: number | null;
  rankDirection?: 'up' | 'down' | 'same';
  isNew: boolean;
  isReEntry?: boolean;
  peakRank: number | null;
  daysOnChart: number | null;
  title: string;
  artist: string;
  metricValue: number | null;
  metricDelta: number | null;
  metricLabel: string;
  totalValue: number | null;
  externalUrl: string;
  coverUrl?: string;
  spotifyTrackId?: string;
  youtubeVideoId?: string;
  isDiceArtist: boolean;
  matchedDiceSongSlug?: string;
}

export interface DiceChartExternalChartFeed {
  id: string;
  platform: DiceChartPlatformSlug;
  title: string;
  subtitle: string;
  sourceLabel: string;
  sourceUrl?: string;
  chartDate: string | null;
  country: string;
  timeframe: 'daily' | 'weekly';
  syncedAt: string;
  totalEntries: number;
  diceHighlightCount: number;
  entries: DiceChartExternalChartEntry[];
}

export interface DiceChartOverviewResponse {
  ok: true;
  brand: {
    name: 'DICE CHART';
    subtitle: 'DICE Music Ranking & Streaming Tracker';
  };
  storageMode: 'supabase' | 'local-fallback';
  lastUpdated: string | null;
  platforms: DiceChartPlatformConfig[];
  summary: {
    totalSongs: number;
    totalArtists: number;
    connectedPlatforms: number;
    totalPlatforms: number;
    rankedEntries: number;
  };
  topRankings: DiceChartResolvedRankingRow[];
  trendingSongs: DiceChartResolvedRankingRow[];
  fastestGrowing: Array<{
    song: DiceChartSong;
    platform: DiceChartPlatformSlug;
    dailyGrowth: number | null;
    weeklyGrowth: number | null;
    latestValue: number | null;
    metricLabel: string;
    entryType: DiceChartEntryType;
    recordedAt: string;
  }>;
  externalCharts?: DiceChartExternalChartFeed[];
  songs: DiceChartSong[];
  artists: DiceChartArtist[];
}

export interface DiceChartPlatformResponse {
  ok: true;
  platform: DiceChartPlatformConfig;
  lastUpdated: string | null;
  page: number;
  limit: number;
  total: number;
  categories?: string[];
  rankings: DiceChartResolvedRankingRow[];
  latestStatsBySong: Record<string, DiceChartStreamingStatRecord>;
  externalCharts?: DiceChartExternalChartFeed[];
}

export interface DiceChartSongDetailResponse {
  ok: true;
  song: DiceChartSong;
  artist: DiceChartArtist | null;
  platforms: DiceChartPlatformConfig[];
  latestRankings: Partial<Record<DiceChartPlatformSlug, DiceChartRankingRecord>>;
  latestStats: Partial<Record<DiceChartPlatformSlug, DiceChartStreamingStatRecord>>;
  history: Record<DiceChartPlatformSlug, DiceChartHistoryPoint[]>;
  growthSummary: Record<
    DiceChartPlatformSlug,
    {
      dailyGrowth: number | null;
      weeklyGrowth: number | null;
      monthlyGrowth: number | null;
      peakRank: number | null;
      latestValue: number | null;
      latestRecordedAt: string | null;
      entryType: DiceChartEntryType | null;
    }
  >;
}

export interface DiceChartAdminStateResponse {
  ok: true;
  storageMode: 'supabase' | 'local-fallback';
  lastUpdated: string | null;
  platforms: DiceChartPlatformConfig[];
  apiConnections?: DiceChartApiConnectionInfo[];
  externalCharts?: DiceChartExternalChartFeed[];
  artists: DiceChartArtist[];
  songs: DiceChartSong[];
  rankings: DiceChartRankingRecord[];
  stats: DiceChartStreamingStatRecord[];
  syncLogs: DiceChartSyncLog[];
}
