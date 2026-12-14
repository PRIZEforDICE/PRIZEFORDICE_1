-- ============================================================================
-- DICE CHART — Relational Schema for Supabase (PostgreSQL + RLS + Indexes)
-- Supported Platforms: YouTube / YouTube Music & Spotify
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Artists
CREATE TABLE IF NOT EXISTS public.artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  unit_name TEXT NULL,
  spotify_artist_id TEXT NULL,
  youtube_channel_id TEXT NULL,
  image_url TEXT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_artists_name ON public.artists (name);

-- 2. Songs
CREATE TABLE IF NOT EXISTS public.songs (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NULL,
  artist_id TEXT NOT NULL REFERENCES public.artists(id) ON DELETE RESTRICT,
  artist_name TEXT NOT NULL,
  album_name TEXT NOT NULL DEFAULT '',
  release_date TEXT NOT NULL DEFAULT '',
  cover_url TEXT NULL,
  description TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_songs_artist_id ON public.songs (artist_id);
CREATE INDEX IF NOT EXISTS idx_songs_release_date ON public.songs (release_date DESC);

-- 3. Platforms (strictly YouTube / YouTube Music & Spotify)
CREATE TABLE IF NOT EXISTS public.platforms (
  slug TEXT PRIMARY KEY CHECK (slug IN ('youtube', 'spotify')),
  display_name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT true,
  sync_interval_minutes INTEGER NOT NULL DEFAULT 60 CHECK (sync_interval_minutes BETWEEN 5 AND 1440),
  country_scope TEXT NOT NULL DEFAULT 'TH',
  last_synced_at TIMESTAMPTZ NULL,
  last_status TEXT NOT NULL DEFAULT 'not_connected' CHECK (last_status IN ('connected', 'not_connected', 'error', 'disabled')),
  last_error TEXT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Song Platform Links
CREATE TABLE IF NOT EXISTS public.song_platform_links (
  id TEXT PRIMARY KEY,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  platform_slug TEXT NOT NULL REFERENCES public.platforms(slug) ON DELETE CASCADE,
  platform_track_id TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (song_id, platform_slug)
);

CREATE INDEX IF NOT EXISTS idx_song_platform_links_song ON public.song_platform_links (song_id);
CREATE INDEX IF NOT EXISTS idx_song_platform_links_platform ON public.song_platform_links (platform_slug);

-- 5. Chart Rankings (current & manual/API rankings)
CREATE TABLE IF NOT EXISTS public.chart_rankings (
  id TEXT PRIMARY KEY,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  platform_slug TEXT NOT NULL REFERENCES public.platforms(slug) ON DELETE CASCADE,
  chart_category TEXT NOT NULL DEFAULT 'Top Tracks',
  country TEXT NOT NULL DEFAULT 'TH',
  timeframe TEXT NOT NULL DEFAULT 'daily' CHECK (timeframe IN ('daily', 'weekly', 'monthly')),
  rank INTEGER NOT NULL CHECK (rank >= 1),
  previous_rank INTEGER NULL CHECK (previous_rank IS NULL OR previous_rank >= 1),
  peak_rank INTEGER NOT NULL CHECK (peak_rank >= 1),
  rank_delta INTEGER NULL,
  is_new BOOLEAN NOT NULL DEFAULT false,
  entry_type TEXT NOT NULL DEFAULT 'api' CHECK (entry_type IN ('api', 'manual')),
  metric_label TEXT NOT NULL DEFAULT '',
  metric_value BIGINT NULL,
  source_note TEXT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chart_rankings_platform_rank
  ON public.chart_rankings (platform_slug, country, timeframe, rank ASC);
CREATE INDEX IF NOT EXISTS idx_chart_rankings_song
  ON public.chart_rankings (song_id, platform_slug, recorded_at DESC);

-- 6. Streaming Statistics
CREATE TABLE IF NOT EXISTS public.streaming_statistics (
  id TEXT PRIMARY KEY,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  platform_slug TEXT NOT NULL REFERENCES public.platforms(slug) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  youtube_views BIGINT NULL,
  youtube_likes BIGINT NULL,
  youtube_comments BIGINT NULL,
  spotify_popularity INTEGER NULL CHECK (spotify_popularity IS NULL OR (spotify_popularity BETWEEN 0 AND 100)),
  daily_growth BIGINT NULL,
  weekly_growth BIGINT NULL,
  monthly_growth BIGINT NULL,
  entry_type TEXT NOT NULL DEFAULT 'api' CHECK (entry_type IN ('api', 'manual')),
  source_note TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_streaming_statistics_song_platform_time
  ON public.streaming_statistics (song_id, platform_slug, recorded_at DESC);

-- 7. Chart History (immutable snapshot log for historical growth & rank charts)
CREATE TABLE IF NOT EXISTS public.chart_history (
  id TEXT PRIMARY KEY,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  platform_slug TEXT NOT NULL REFERENCES public.platforms(slug) ON DELETE CASCADE,
  rank INTEGER NULL CHECK (rank IS NULL OR rank >= 1),
  metric_value BIGINT NULL,
  entry_type TEXT NOT NULL DEFAULT 'api' CHECK (entry_type IN ('api', 'manual')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chart_history_song_platform_time
  ON public.chart_history (song_id, platform_slug, recorded_at ASC);

-- 8. API Connections (STRICTLY server / service_role only — NEVER exposed via anon RLS)
CREATE TABLE IF NOT EXISTS public.api_connections (
  platform_slug TEXT PRIMARY KEY REFERENCES public.platforms(slug) ON DELETE CASCADE,
  provider_name TEXT NOT NULL,
  auth_mode TEXT NOT NULL DEFAULT 'env_secret',
  quota_daily_limit INTEGER NULL,
  rate_limit_rpm INTEGER NULL,
  last_token_refreshed_at TIMESTAMPTZ NULL,
  config_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Sync Logs
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id TEXT PRIMARY KEY,
  platform_slug TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'error', 'skipped')),
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('scheduled', 'manual')),
  songs_processed INTEGER NOT NULL DEFAULT 0,
  records_updated INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_created ON public.sync_logs (created_at DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.song_platform_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chart_rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streaming_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chart_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

-- Public read policies for non-sensitive catalog & chart tables
DROP POLICY IF EXISTS "Public read artists" ON public.artists;
CREATE POLICY "Public read artists" ON public.artists FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read songs" ON public.songs;
CREATE POLICY "Public read songs" ON public.songs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read platforms" ON public.platforms;
CREATE POLICY "Public read platforms" ON public.platforms FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read song_platform_links" ON public.song_platform_links;
CREATE POLICY "Public read song_platform_links" ON public.song_platform_links FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Public read chart_rankings" ON public.chart_rankings;
CREATE POLICY "Public read chart_rankings" ON public.chart_rankings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read streaming_statistics" ON public.streaming_statistics;
CREATE POLICY "Public read streaming_statistics" ON public.streaming_statistics FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read chart_history" ON public.chart_history;
CREATE POLICY "Public read chart_history" ON public.chart_history FOR SELECT USING (true);

-- api_connections and sync_logs intentionally have NO public SELECT policy (Admin / Service Role only)

-- ============================================================================
-- Seed Starter Data (Official DICE Artists, Platforms & Songs — NO Fake Metrics)
-- ============================================================================
INSERT INTO public.platforms (slug, display_name, subtitle, enabled, sync_interval_minutes, country_scope, last_status)
VALUES
  ('youtube', 'YouTube / YouTube Music', 'YouTube Data API v3 · Official Video & Views Tracking', true, 60, 'TH', 'not_connected'),
  ('spotify', 'Spotify', 'Spotify Charts · Thailand Daily & Weekly Top Songs', true, 60, 'TH', 'connected')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.api_connections (platform_slug, provider_name, auth_mode, quota_daily_limit, rate_limit_rpm)
VALUES
  ('youtube', 'YouTube Data API v3', 'env_secret', 10000, 60),
  ('spotify', 'Spotify Public Charts (No Key Required)', 'public_feed', NULL, 60)
ON CONFLICT (platform_slug) DO NOTHING;

INSERT INTO public.artists (id, name, unit_name, youtube_channel_id, is_primary)
VALUES
  ('art-dice', 'DICE', 'ALL 10 MEMBERS · SONRAY MUSIC', '@DICE.SONRAY', true),
  ('art-diceblue', 'DICEBLUE', 'ALEX · JAY · JISANG · OBO · CHEESE', '@DICE.SONRAY', false),
  ('art-dicered', 'DICERED', 'MIN · APO · MADDOC · OTTO · FRAME', '@DICE.SONRAY', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.songs (id, slug, title, subtitle, artist_id, artist_name, album_name, release_date, cover_url, description)
VALUES
  ('song-mona-lisa', 'mona-lisa', 'Mona Lisa', 'DICE Debut Digital Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2024-03-19', '/src/assets/images/work_mv_twilight_1795877649422.jpg', 'ซิงเกิลเดบิวต์แรกของ DICE กับสมาชิกทั้ง 10 คน ภายใต้สังกัด SONRAY MUSIC'),
  ('song-hey-i-like-you', 'hey-i-like-you', 'โคตรชอบเลยอ่ะ (Hey! I Like You)', 'DICE 2nd Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2024-05-20', '/src/assets/images/work_album_vinyl_1795877649867.jpg', 'ซิงเกิลลำดับที่ 2 จากอัลบั้ม POSSIBILITIES'),
  ('song-trap-u', 'trap-u', 'TRAP U', 'DICE 3rd Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2024-08-22', '/src/assets/images/hero_concert_stage_1795877648971.jpg', 'ซิงเกิลแดนซ์ป็อปลำดับที่ 3 จากอัลบั้ม POSSIBILITIES'),
  ('song-yes-man', 'yes-man', 'YES MAN', 'DICE 4th Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2024-11-12', '/src/assets/images/news_lead_showcase_1795877650029.jpg', 'ซิงเกิลลำดับที่ 4 จากสตูดิโออัลบั้ม POSSIBILITIES'),
  ('song-comeback-no-comeback', 'comeback-no-comeback', 'พูดไม่ฟัง (Comeback No Comeback)', 'DICE 5th Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2025-02-14', '/src/assets/images/work_mv_twilight_1795877649422.jpg', 'ซิงเกิลลำดับที่ 5 จากอัลบั้ม POSSIBILITIES'),
  ('song-why', 'why', 'ยิ่งคบยิ่งไม่รัก (Why?)', 'DICE 6th Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2025-04-28', '/src/assets/images/gallery_fan_ocean_1795877650776.jpg', 'ซิงเกิลอารมณ์ลึกซึ้งลำดับที่ 6 จากอัลบั้ม POSSIBILITIES'),
  ('song-bang', 'bang', 'BANG!', 'DICE 7th Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2025-06-19', '/src/assets/images/hero_concert_stage_1795877648971.jpg', 'ซิงเกิลจังหวะหนักแน่นทรงพลังจากอัลบั้ม POSSIBILITIES'),
  ('song-your-song', 'your-song', 'อยากแชร์เพลงรักทุกเพลงให้เธอ อยากแชร์เพลงรักให้เธอทุกวัน y(our) song', 'DICE 8th Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2025-08-05', '/src/assets/images/work_album_vinyl_1795877649867.jpg', 'ซิงเกิลลำดับที่ 8 จากอัลบั้ม POSSIBILITIES'),
  ('song-billionaire', 'billionaire', 'BILLIONAIRE', 'DICE 9th Single', 'art-dice', 'DICE', 'POSSIBILITIES (1st Studio Album)', '2025-09-01', '/src/assets/images/news_lead_showcase_1795877650029.jpg', 'ซิงเกิลลำดับที่ 9 ปิดท้ายอัลบั้ม POSSIBILITIES'),
  ('song-swipe-up', 'swipe-up', 'SWIPE UP', 'DICE 1st Single Album 2 · Track 01', 'art-dice', 'DICE', 'DICE 1st Single Album 2', '2026-01-15', '/src/assets/images/hero_concert_stage_1795877648971.jpg', 'เพลงเปิดจาก DICE 1st Single Album 2'),
  ('song-not-that-bad', 'not-that-bad', 'แค่อกยังไม่เท่าไหล่ (Not That Bad)', 'DICE 1st Single Album 2 · Track 02', 'art-dice', 'DICE', 'DICE 1st Single Album 2', '2026-02-10', '/src/assets/images/work_mv_twilight_1795877649422.jpg', 'ผลงานจาก DICE 1st Single Album 2'),
  ('song-so-dern', 'so-dern', 'โซ๊ะ เดิ้น (SO DERN)', 'DICE 1st Single Album 2 · Track 03', 'art-dice', 'DICE', 'DICE 1st Single Album 2', '2026-03-08', '/src/assets/images/gallery_fan_ocean_1795877650776.jpg', 'เพลงจังหวะสนุกจาก DICE 1st Single Album 2'),
  ('song-smoke', 'smoke', 'ลองกอด (smoke)', 'DICEBLUE Unit Debut Single', 'art-diceblue', 'DICEBLUE', 'DICEBLUE UNIT DEBUT SINGLE', '2026-07-22', '/src/assets/images/work_album_vinyl_1795877649867.jpg', 'ซิงเกิลเปิดตัวยูนิต DICEBLUE (อเล็กซ์, เจย์, จีซัง, โอโบ, ชีส)'),
  ('song-ter', 'ter', 'รอ SIS (TER)', 'DICEBLUE Unit Single', 'art-diceblue', 'DICEBLUE', 'DICEBLUE UNIT DEBUT SINGLE', '2026-08-18', '/src/assets/images/news_lead_showcase_1795877650029.jpg', 'ซิงเกิลจากยูนิต DICEBLUE'),
  ('song-lock-pao', 'lock-pao', 'ล็อกเป้า (LOCK PAO)', 'DICERED Unit Debut Single', 'art-dicered', 'DICERED', 'DICERED UNIT DEBUT SINGLE', '2026-07-29', '/src/assets/images/hero_concert_stage_1795877648971.jpg', 'ซิงเกิลเปิดตัวยูนิต DICERED (มิน, อาโป, แมดดอค, อ๊อตโต้, เฟรม)'),
  ('song-teach-me', 'teach-me', 'สอนที (Teach Me) ft. GALCHANIE', 'DICERED Collaboration Single', 'art-dicered', 'DICERED ft. GALCHANIE', 'DICERED UNIT DEBUT SINGLE', '2026-08-25', '/src/assets/images/work_mv_twilight_1795877649422.jpg', 'ผลงานคอลแลบส์ของยูนิต DICERED ร่วมกับ GALCHANIE')
ON CONFLICT (id) DO NOTHING;

-- Optional Supabase Realtime publication (safe idempotent block)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chart_rankings;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.streaming_statistics;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.platforms;
  END IF;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;
