-- Public leaderboard for the Orbidrop planet merge game.
-- One row per finished game; the API shows each player's best score.
-- Run this in the Supabase SQL editor (or via supabase db push) before the
-- leaderboard can store scores. Until then the game shows a local fallback.

CREATE TABLE IF NOT EXISTS public.planet_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 16),
  score integer NOT NULL CHECK (score >= 0 AND score <= 500000),
  biggest integer NOT NULL CHECK (biggest >= 0 AND biggest <= 9),
  player_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS planet_scores_score_idx
  ON public.planet_scores (score DESC);
CREATE INDEX IF NOT EXISTS planet_scores_created_idx
  ON public.planet_scores (created_at DESC);
CREATE INDEX IF NOT EXISTS planet_scores_player_idx
  ON public.planet_scores (player_key);

ALTER TABLE public.planet_scores ENABLE ROW LEVEL SECURITY;
-- No public policies: reads/writes go through the Next.js API route with the
-- service-role key, which bypasses RLS.
