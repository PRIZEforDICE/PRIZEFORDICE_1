export type MvHistoryRange = '24h' | '7d' | '30d';

export type MvSortOption = 'views_desc' | 'gain_desc' | 'progress_desc' | 'title_asc';

export interface MvTrackRecord {
  id: string;
  videoId: string;
  youtubeUrl: string;
  songTitle: string;
  mvTitle: string;
  artistName: string;
  thumbnailUrl: string;
  currentViews: number;
  previousViews: number;
  viewsDelta: number;
  milestoneBaseViews?: number;
  targetViews: number;
  progressPercent: number;
  isActive: boolean;
  publishedAt: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MvViewHistoryPoint {
  id: string;
  mvId: string;
  videoId: string;
  viewCount: number;
  recordedAt: string;
}

export interface MvAggregateHistoryPoint {
  recordedAt: string;
  totalViews: number;
  trackCount: number;
}

export interface MvApiConnectionStatus {
  connected: boolean;
  status: 'connected' | 'missing_key' | 'error';
  message: string;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  syncIntervalSeconds: number;
  storageMode: 'supabase' | 'cloud-backup';
  supabaseConfigured: boolean;
  supabaseTableReady: boolean;
}

export interface MvCounterOverviewSummary {
  totalViews: number;
  totalTrackedMvs: number;
  totalViewsGain: number;
  lastUpdatedAt: string | null;
}

export interface MvCounterPublicResponse {
  ok: boolean;
  range: MvHistoryRange;
  summary: MvCounterOverviewSummary;
  apiStatus: MvApiConnectionStatus;
  tracks: MvTrackRecord[];
  aggregateHistory: MvAggregateHistoryPoint[];
  trackHistories: Record<string, MvViewHistoryPoint[]>;
  cooldownRemainingSec?: number;
}

export interface MvCounterAdminResponse {
  ok: boolean;
  summary: MvCounterOverviewSummary;
  apiStatus: MvApiConnectionStatus;
  tracks: MvTrackRecord[];
  historyByMv: Record<string, MvViewHistoryPoint[]>;
}
