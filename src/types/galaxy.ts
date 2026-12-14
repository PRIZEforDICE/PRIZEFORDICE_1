export type GalaxyColorTone = 'lavender' | 'violet' | 'starlight' | 'amethyst';

export interface GalaxyMessageStar {
  id: string;
  senderName: string;
  message: string;
  diceFace: 1 | 2 | 3 | 4 | 5 | 6;
  orbitRadius: number;
  orbitAngle: number;
  orbitSpeed: number;
  starSize: number;
  colorTone: GalaxyColorTone;
  isSample: boolean;
  isHidden?: boolean;
  createdAt: string;
}

export interface GalaxyMessagesResponse {
  stars: GalaxyMessageStar[];
  totalCount: number;
  hasMore: boolean;
  storageMode: 'supabase-postgres' | 'cloud-storage-fallback';
}

export interface GalaxyReportItem {
  id: string;
  messageId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedBy?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  targetPreview?: string;
}

export interface GalaxyAdminOverviewResponse {
  storageMode: 'supabase-postgres' | 'cloud-storage-fallback';
  supabaseTablesReady: boolean;
  stats: {
    totalStars: number;
    visibleStars: number;
    hiddenStars: number;
    sampleStars: number;
    openReports: number;
  };
  messages: GalaxyMessageStar[];
  reports: GalaxyReportItem[];
}

export interface GalaxyStreamEvent {
  type: 'connected' | 'star_created' | 'moderation_updated';
  starId?: string;
  star?: GalaxyMessageStar;
  at: number;
}
