-- ============================================================================
-- PRIZE FOR DICE — DICE GAME WORLD Database Schema & RLS Policies
-- Stores dynamic admin-managed game content + optional guest/member cloud sync
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Dynamic Game Catalog State (published modules managed via Admin Dashboard)
CREATE TABLE IF NOT EXISTS public.dice_game_catalog (
  id TEXT PRIMARY KEY DEFAULT 'main',
  version INTEGER NOT NULL DEFAULT 1,
  catalog_json JSONB NOT NULL,
  updated_by TEXT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Individual Normalized Content Tables (for relational querying & admin workflows)
CREATE TABLE IF NOT EXISTS public.dice_game_photocards (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK (rarity IN ('Common', 'Rare', 'Super Rare', 'Limited')),
  is_limited BOOLEAN NOT NULL DEFAULT false,
  published BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dice_game_missions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  mission_type TEXT NOT NULL CHECK (mission_type IN ('daily', 'collection', 'exploration', 'mini-game', 'achievement', 'event')),
  trigger_key TEXT NOT NULL,
  requirement INTEGER NOT NULL DEFAULT 1 CHECK (requirement >= 1),
  reward_xp INTEGER NOT NULL DEFAULT 0 CHECK (reward_xp >= 0),
  reward_points INTEGER NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
  start_date DATE NULL,
  end_date DATE NULL,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dice_game_achievements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  trigger_key TEXT NOT NULL,
  requirement INTEGER NOT NULL DEFAULT 1 CHECK (requirement >= 1),
  reward_xp INTEGER NOT NULL DEFAULT 0,
  reward_points INTEGER NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dice_game_quiz_questions (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  prompt TEXT NOT NULL,
  choices JSONB NOT NULL,
  correct_index SMALLINT NOT NULL CHECK (correct_index >= 0),
  explanation TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Optional Player Cloud Save Sync (supports Guest export or signed-in Member sync)
CREATE TABLE IF NOT EXISTS public.dice_game_player_saves (
  player_key TEXT PRIMARY KEY,
  member_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  nickname TEXT NOT NULL DEFAULT 'PRIZE Player',
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  dice_points INTEGER NOT NULL DEFAULT 0 CHECK (dice_points >= 0),
  save_payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dice_game_player_saves_member
  ON public.dice_game_player_saves (member_user_id);

-- 4. Row Level Security (Public read for published game content; user-scoped sync for own save)
ALTER TABLE public.dice_game_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dice_game_photocards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dice_game_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dice_game_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dice_game_quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dice_game_player_saves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read dice_game_catalog" ON public.dice_game_catalog;
CREATE POLICY "Public read dice_game_catalog"
  ON public.dice_game_catalog FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read published game photocards" ON public.dice_game_photocards;
CREATE POLICY "Public read published game photocards"
  ON public.dice_game_photocards FOR SELECT
  USING (published = true);

DROP POLICY IF EXISTS "Public read published game missions" ON public.dice_game_missions;
CREATE POLICY "Public read published game missions"
  ON public.dice_game_missions FOR SELECT
  USING (published = true);

DROP POLICY IF EXISTS "Public read published game achievements" ON public.dice_game_achievements;
CREATE POLICY "Public read published game achievements"
  ON public.dice_game_achievements FOR SELECT
  USING (published = true);

DROP POLICY IF EXISTS "Public read published quiz questions" ON public.dice_game_quiz_questions;
CREATE POLICY "Public read published quiz questions"
  ON public.dice_game_quiz_questions FOR SELECT
  USING (published = true);

DROP POLICY IF EXISTS "Members read own game save" ON public.dice_game_player_saves;
CREATE POLICY "Members read own game save"
  ON public.dice_game_player_saves FOR SELECT
  USING (auth.uid() IS NOT NULL AND auth.uid() = member_user_id);

DROP POLICY IF EXISTS "Members upsert own game save" ON public.dice_game_player_saves;
CREATE POLICY "Members upsert own game save"
  ON public.dice_game_player_saves FOR ALL
  USING (auth.uid() IS NOT NULL AND auth.uid() = member_user_id)
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = member_user_id);
