-- ============================================================================
-- Padel Reserve Tournament Hub - PostgreSQL Schema (Supabase)
-- Human review required before applying migration.
-- ============================================================================
-- 1. ENUMS
CREATE TYPE rundown_status AS ENUM ('pending', 'ongoing', 'completed', 'delayed');
CREATE TYPE match_stage AS ENUM (
  'group',
  'playoff',
  'qf',
  'sf',
  'third_place',
  'final'
);
CREATE TYPE match_status AS ENUM ('scheduled', 'ongoing', 'completed', 'walkover');
CREATE TYPE admin_role AS ENUM ('super_admin', 'scorekeeper');
-- 2. ADMIN PROFILES (Linked to Supabase Auth)
CREATE TABLE admin_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role admin_role NOT NULL DEFAULT 'scorekeeper',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- 3. TOURNAMENTS (Multi-event ready from Day 1)
CREATE TABLE tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  venue TEXT NOT NULL,
  event_date DATE NOT NULL,
  time_range_label TEXT NOT NULL,
  -- e.g. '12.00 - 20.20 WIB'
  format_label TEXT NOT NULL,
  -- e.g. 'Round Robin + Knockout (4 Court)'
  court_count SMALLINT NOT NULL DEFAULT 4 CHECK (court_count > 0),
  rules_config JSONB NOT NULL DEFAULT '{
    "group_race_to": 4,
    "playoff_race_to": 3,
    "qf_race_to": 4,
    "sf_race_to": 5,
    "third_place_race_to": 5,
    "final_race_to": 6,
    "golden_point": true
  }'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- 4. RUNDOWN ITEMS
CREATE TABLE rundown_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  sort_order SMALLINT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_minutes SMALLINT NOT NULL CHECK (duration_minutes >= 0),
  title TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  area_court TEXT NOT NULL DEFAULT '',
  pic TEXT NOT NULL DEFAULT '',
  status rundown_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_rundown_tournament_order ON rundown_items(tournament_id, sort_order);
-- 5. POOLS
CREATE TABLE pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  -- 'A', 'B', 'C', 'D', 'E', 'F'
  name TEXT NOT NULL,
  -- 'POOL A'
  sort_order SMALLINT NOT NULL,
  UNIQUE (tournament_id, code)
);
CREATE INDEX idx_pools_tournament_order ON pools(tournament_id, sort_order);
-- 6. TEAMS / PAIRS (Supports Hybrid Standings + Manual Override)
CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  pool_id UUID REFERENCES pools(id) ON DELETE
  SET NULL,
    display_name TEXT NOT NULL,
    -- e.g. 'Pair A1' or 'Budi / Andi'
    player_1_name TEXT NOT NULL DEFAULT '',
    player_2_name TEXT NOT NULL DEFAULT '',
    slot_number SMALLINT,
    -- 1..4 inside pool
    -- Hybrid manual override fields (NULL = auto-calculated from group matches)
    manual_wins SMALLINT CHECK (manual_wins >= 0),
    manual_losses SMALLINT CHECK (manual_losses >= 0),
    manual_game_diff SMALLINT,
    manual_rank SMALLINT CHECK (manual_rank >= 1),
    override_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_teams_tournament_pool ON teams(tournament_id, pool_id, slot_number);
-- 7. MATCHES (Covers Group Stage + Knockout Bracket)
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  stage match_stage NOT NULL,
  pool_id UUID REFERENCES pools(id) ON DELETE CASCADE,
  -- Non-null for group stage
  match_code TEXT NOT NULL,
  -- e.g. 'GRP-A-1', 'PO-1', 'QF-1', 'SF-1', '3RD', 'FINAL'
  label TEXT NOT NULL,
  -- e.g. 'MATCH PO-1', 'QUARTER FINAL 1'
  court_name TEXT,
  -- e.g. 'Court 1'
  race_to SMALLINT NOT NULL DEFAULT 4 CHECK (race_to > 0),
  team_a_id UUID REFERENCES teams(id) ON DELETE
  SET NULL,
    team_b_id UUID REFERENCES teams(id) ON DELETE
  SET NULL,
    team_a_placeholder TEXT,
    -- e.g. 'Juara Grup #1', 'RU Grup A'
    team_b_placeholder TEXT,
    -- e.g. 'Pemenang PO #1', 'RU Grup B'
    score_a SMALLINT CHECK (score_a >= 0),
    score_b SMALLINT CHECK (score_b >= 0),
    winner_team_id UUID REFERENCES teams(id) ON DELETE
  SET NULL,
    status match_status NOT NULL DEFAULT 'scheduled',
    is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
    override_reason TEXT,
    sort_order SMALLINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tournament_id, match_code),
    CHECK (
      team_a_id IS NULL
      OR team_b_id IS NULL
      OR team_a_id <> team_b_id
    )
);
CREATE INDEX idx_matches_tournament_stage ON matches(tournament_id, stage, sort_order);
CREATE INDEX idx_matches_pool ON matches(pool_id)
WHERE pool_id IS NOT NULL;
-- 8. ROW LEVEL SECURITY (RLS)
ALTER TABLE admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE rundown_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
-- Helper function: verify authenticated admin
CREATE OR REPLACE FUNCTION public.is_tournament_admin() RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER
SET search_path = public AS $$
SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
  );
$$;
-- Public READ-ONLY policies
CREATE POLICY "Public can read tournaments" ON tournaments FOR
SELECT USING (TRUE);
CREATE POLICY "Public can read rundown" ON rundown_items FOR
SELECT USING (TRUE);
CREATE POLICY "Public can read pools" ON pools FOR
SELECT USING (TRUE);
CREATE POLICY "Public can read teams" ON teams FOR
SELECT USING (TRUE);
CREATE POLICY "Public can read matches" ON matches FOR
SELECT USING (TRUE);
-- Admin WRITE policies
CREATE POLICY "Admins read own profile" ON admin_profiles FOR
SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins manage tournaments" ON tournaments FOR ALL USING (is_tournament_admin()) WITH CHECK (is_tournament_admin());
CREATE POLICY "Admins manage rundown" ON rundown_items FOR ALL USING (is_tournament_admin()) WITH CHECK (is_tournament_admin());
CREATE POLICY "Admins manage pools" ON pools FOR ALL USING (is_tournament_admin()) WITH CHECK (is_tournament_admin());
CREATE POLICY "Admins manage teams" ON teams FOR ALL USING (is_tournament_admin()) WITH CHECK (is_tournament_admin());
CREATE POLICY "Admins manage matches" ON matches FOR ALL USING (is_tournament_admin()) WITH CHECK (is_tournament_admin());
-- Enable Realtime publication for live public updates
ALTER PUBLICATION supabase_realtime
ADD TABLE tournaments,
  rundown_items,
  pools,
  teams,
  matches;
GRANT USAGE ON SCHEMA public TO anon,
  authenticated,
  service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON TABLE public.tournaments,
  public.rundown_items,
  public.pools,
  public.teams,
  public.matches TO anon;
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;
GRANT SELECT,
  INSERT,
  UPDATE,
  DELETE ON TABLE public.tournaments,
  public.rundown_items,
  public.pools,
  public.teams,
  public.matches TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_tournament_admin() TO anon,
  authenticated,
  service_role;