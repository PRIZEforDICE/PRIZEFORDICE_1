-- ============================================================================
-- Cloudflare R2 Media Assets Registry — PRIZE FOR DICE
-- Stores Object Key and CDN Public URL metadata in Supabase PostgreSQL
-- while binary media files are served from Cloudflare R2 (cdn.prizefordice.com).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.media_assets (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'prizefordice-media',
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video', 'audio')),
  category TEXT NOT NULL DEFAULT 'admin' CHECK (category IN ('admin', 'fan-gallery', 'fan-avatar', 'fansub', 'migrated')),
  uploaded_by TEXT NULL,
  source TEXT NOT NULL DEFAULT 'r2' CHECK (source IN ('r2', 'migrated-supabase', 'local-fallback')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_media_assets_category_created
  ON public.media_assets (category, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_media_assets_public_url
  ON public.media_assets (public_url);

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read media_assets" ON public.media_assets;
CREATE POLICY "Public read media_assets"
  ON public.media_assets FOR SELECT
  USING (true);
