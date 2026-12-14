-- ============================================================================
-- DICE MV VIEW COUNTER — Supabase PostgreSQL Schema & RLS
-- Tracks official DICE YouTube Music Videos with real view snapshots
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tracked Music Videos
CREATE TABLE IF NOT EXISTS public.mv_tracks (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL UNIQUE,
  youtube_url TEXT NOT NULL,
  song_title TEXT NOT NULL,
  mv_title TEXT NOT NULL,
  artist_name TEXT NOT NULL DEFAULT 'DICE',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  current_views BIGINT NOT NULL DEFAULT 0 CHECK (current_views >= 0),
  previous_views BIGINT NOT NULL DEFAULT 0 CHECK (previous_views >= 0),
  target_views BIGINT NOT NULL DEFAULT 1000000 CHECK (target_views >= 1000),
  is_active BOOLEAN NOT NULL DEFAULT true,
  published_at TEXT NULL,
  last_synced_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mv_tracks_active_views
  ON public.mv_tracks (is_active, current_views DESC);

-- 2. Immutable View Count History (Strictly Real YouTube Snapshots)
CREATE TABLE IF NOT EXISTS public.mv_view_history (
  id TEXT PRIMARY KEY,
  mv_id TEXT NOT NULL REFERENCES public.mv_tracks(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL,
  view_count BIGINT NOT NULL CHECK (view_count >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mv_view_history_mv_recorded
  ON public.mv_view_history (mv_id, recorded_at ASC);

CREATE INDEX IF NOT EXISTS idx_mv_view_history_recorded
  ON public.mv_view_history (recorded_at DESC);

-- 3. Row Level Security (Public Read, Server Service Role Write)
ALTER TABLE public.mv_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mv_view_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read mv_tracks" ON public.mv_tracks;
CREATE POLICY "Public read mv_tracks"
  ON public.mv_tracks
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read mv_view_history" ON public.mv_view_history;
CREATE POLICY "Public read mv_view_history"
  ON public.mv_view_history
  FOR SELECT
  USING (true);
