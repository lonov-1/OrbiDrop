-- Public leaderboard for the Orbidrop planet merge game.
-- Scores save automatically after every game, but the API keeps at
-- most two rows per player in this table: their all-time best and,
-- when that best is from an earlier week, their best score of the
-- current week. No schema change is needed for that; the API updates
-- the kept rows in place instead of inserting a row per game, and
-- shows the top 10 players (one best score per player).
-- Run this in the Supabase SQL editor (or via supabase db push) before the
-- leaderboard can store scores. Until then the game shows a local fallback.
--
-- Schema expected by src/app/api/leaderboard/route.ts:
--   name       text        (2-16 chars, validated again in the API)
--   score      integer     (0-500000)
--   biggest    integer     (planet tier 0-9, Moon..Sun)
--   player_key text        (anonymous per-device key, 8-64 chars)
--   created_at timestamptz (defaults to now(), used for the weekly board)
-- This script is idempotent and also repairs a table that was created from
-- an earlier draft (largest_body / best_planet instead of biggest, or a
-- missing player_key column).

CREATE TABLE IF NOT EXISTS public.planet_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 16),
  score integer NOT NULL CHECK (score >= 0 AND score <= 500000),
  biggest integer NOT NULL CHECK (biggest >= 0 AND biggest <= 9),
  player_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Repair earlier drafts: rename the planet-tier column to `biggest`.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'planet_scores'
               AND column_name = 'largest_body')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'planet_scores'
               AND column_name = 'biggest') THEN
    ALTER TABLE public.planet_scores RENAME COLUMN largest_body TO biggest;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'planet_scores'
               AND column_name = 'best_planet')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'planet_scores'
               AND column_name = 'biggest') THEN
    ALTER TABLE public.planet_scores RENAME COLUMN best_planet TO biggest;
  END IF;
END $$;

-- Add any columns the deployed code reads or writes that are still missing.
ALTER TABLE public.planet_scores ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE public.planet_scores ADD COLUMN IF NOT EXISTS score integer;
ALTER TABLE public.planet_scores ADD COLUMN IF NOT EXISTS biggest integer;
ALTER TABLE public.planet_scores ADD COLUMN IF NOT EXISTS player_key text;
ALTER TABLE public.planet_scores ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- Backfill rows created before player_key existed, then enforce NOT NULL.
UPDATE public.planet_scores
SET player_key = 'legacy-' || id::text
WHERE player_key IS NULL;
UPDATE public.planet_scores SET biggest = 0 WHERE biggest IS NULL;
UPDATE public.planet_scores SET score = 0 WHERE score IS NULL;
ALTER TABLE public.planet_scores ALTER COLUMN player_key SET NOT NULL;
ALTER TABLE public.planet_scores ALTER COLUMN biggest SET NOT NULL;
ALTER TABLE public.planet_scores ALTER COLUMN score SET NOT NULL;
ALTER TABLE public.planet_scores ALTER COLUMN name SET NOT NULL;

CREATE INDEX IF NOT EXISTS planet_scores_score_idx
  ON public.planet_scores (score DESC);
CREATE INDEX IF NOT EXISTS planet_scores_created_idx
  ON public.planet_scores (created_at DESC);
CREATE INDEX IF NOT EXISTS planet_scores_player_idx
  ON public.planet_scores (player_key);

ALTER TABLE public.planet_scores ENABLE ROW LEVEL SECURITY;
-- No public policies: reads/writes go through the Next.js API route with the
-- service-role key, which bypasses RLS.
