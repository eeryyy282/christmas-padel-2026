# Database Schema Reference: Padel Tournament Hub

## 1. Canonical Migration & Schema Strategy

- **Migration File:** `supabase/migrations/20261210000001_initial_tournament_schema.sql`
- **Multi-Event Design:** All domain tables scope rows by `tournament_id` with cascading foreign keys so multiple tournaments can coexist in one PostgreSQL database while the v1 portal queries the active tournament (`is_active = TRUE`).
- **Zero-Migration JSONB Extensibility:** Tournament scoring rules, official rulebook announcement copy (`announcement`), and the Google Drive photo documentation link (`documentation_url`) are stored inside `tournaments.rules_config` (`JSONB`), allowing live configuration updates without schema migrations.

## 2. PostgreSQL Enums

| Enum Name        | Allowed Values                                                                                                                                                                            |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rundown_status` | `'pending'`, `'ongoing'`, `'completed'`, `'delayed'`                                                                                                                                      |
| `match_stage`    | `'group'`, `'playoff'`, `'qf'`, `'sf'`, `'third_place'`, `'final'` (v1 uses `'group'`, `'qf'`, `'sf'`, `'third_place'`, `'final'`; `'playoff'` is retained for backward schema stability) |
| `match_status`   | `'scheduled'`, `'ongoing'`, `'completed'`, `'walkover'`                                                                                                                                   |
| `admin_role`     | `'super_admin'`, `'scorekeeper'`                                                                                                                                                          |

## 3. Tables, Constraints & Indexes

### `admin_profiles`

Links Supabase Auth users (`auth.users.id`) to admin panel access.

- `user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `full_name TEXT NOT NULL`
- `role admin_role NOT NULL DEFAULT 'scorekeeper'`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### `tournaments`

Stores tournament metadata and JSONB configuration.

- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `slug TEXT UNIQUE NOT NULL`
- `title TEXT NOT NULL` (e.g., `'Christmas Mini Tournament Padel Beginner 2026'`)
- `venue TEXT NOT NULL` (event venue only, e.g., `'Padel Reserve'`)
- `event_date DATE NOT NULL` (e.g., `'2026-12-12'`)
- `time_range_label TEXT NOT NULL` (e.g., `'12.00 - 18.00 WIB'`)
- `format_label TEXT NOT NULL` (e.g., `'Ladies Beginner · 4 Pool Round Robin + Knockout (4 Court)'`)
- `court_count SMALLINT NOT NULL DEFAULT 4 CHECK (court_count > 0)`
- `rules_config JSONB NOT NULL` (production JSONB payload shape below)
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

Production `tournaments.rules_config` JSONB shape:

```json
{
  "group_race_to": 4,
  "qf_race_to": 4,
  "sf_race_to": 4,
  "third_place_race_to": 4,
  "final_race_to": 6,
  "golden_point": true,
  "documentation_url": "https://drive.google.com/drive/folders/...",
  "announcement": {
    "categoryLabel": "Ladies Beginner (Women)",
    "formatDescription": "...",
    "servicePointRule": "...",
    "courtChangeRule": "...",
    "verificationRule": "...",
    "rosterLockRule": "...",
    "arrivalMinutes": 45,
    "arrivalRule": "...",
    "woCallRule": "...",
    "scheduleComplianceRule": "...",
    "refereeFinalRule": "..."
  }
}
```

Note: When `documentation_url` is absent (`undefined`) in legacy JSONB rows, the application resolves a default fallback URL via `resolveDocumentationUrl()`; setting `documentation_url` explicitly to `null` hides the link and shows an informational notice dialog on the public site.

### `rundown_items`

Chronological matchday sessions (9 seeded sessions from `12:00` to `18:00` WIB).

- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE`
- `sort_order SMALLINT NOT NULL`
- `start_time TIME NOT NULL`, `end_time TIME NOT NULL`
- `duration_minutes SMALLINT NOT NULL CHECK (duration_minutes >= 0)`
- `title TEXT NOT NULL`, `details TEXT NOT NULL DEFAULT ''`, `area_court TEXT NOT NULL DEFAULT ''`, `pic TEXT NOT NULL DEFAULT ''`
- `status rundown_status NOT NULL DEFAULT 'pending'`
- `notes TEXT`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Index:** `idx_rundown_tournament_order ON rundown_items(tournament_id, sort_order)`

### `pools`

Tournament pools (4 seeded pools `A` through `D`, automatically ordered alphanumerically by `code`).

- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE`
- `code TEXT NOT NULL` (1 to 4 uppercase alphanumeric characters, unique per tournament)
- `name TEXT NOT NULL` (e.g., `'POOL A'`)
- `sort_order SMALLINT NOT NULL` (auto-reindexed contiguously on pool upsert/delete)
- **Constraint:** `UNIQUE (tournament_id, code)`
- **Index:** `idx_pools_tournament_order ON pools(tournament_id, sort_order)`

### `teams`

Registered doubles pairs with hybrid automatic/manual standings support.

- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE`
- `pool_id UUID REFERENCES pools(id) ON DELETE SET NULL`
- `display_name TEXT NOT NULL`
- `player_1_name TEXT NOT NULL DEFAULT ''`, `player_2_name TEXT NOT NULL DEFAULT ''`
- `slot_number SMALLINT` (supports `1..8` inside a pool; 4 to 5 pairs in standard event pools)
- Hybrid manual override fields (`NULL` means calculated automatically from group matches):
  - `manual_wins SMALLINT CHECK (manual_wins >= 0)`
  - `manual_losses SMALLINT CHECK (manual_losses >= 0)`
  - `manual_game_diff SMALLINT`
  - `manual_rank SMALLINT CHECK (manual_rank >= 1)`
  - `override_note TEXT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Index:** `idx_teams_tournament_pool ON teams(tournament_id, pool_id, slot_number)`

### `matches`

Unified table for group stage fixtures (`stage = 'group'`) and direct 8-team knockout matches (`qf`, `sf`, `third_place`, `final`).

- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE`
- `stage match_stage NOT NULL`
- `pool_id UUID REFERENCES pools(id) ON DELETE CASCADE` (non-null for `group` matches, `NULL` for knockout matches)
- `match_code TEXT NOT NULL` (e.g., `'GRP-A-1'`, `'QF-1'`, `'SF-1'`, `'3RD'`, `'FINAL'`)
- `label TEXT NOT NULL`, `court_name TEXT` (assigned on knockout matches; group matches inherit pool court)
- `race_to SMALLINT NOT NULL DEFAULT 4 CHECK (race_to > 0)`
- `team_a_id UUID REFERENCES teams(id) ON DELETE SET NULL`
- `team_b_id UUID REFERENCES teams(id) ON DELETE SET NULL`
- `team_a_placeholder TEXT`, `team_b_placeholder TEXT` (e.g., `'Juara Pool A'`, `'Runner-Up Pool B'`)
- `score_a SMALLINT CHECK (score_a >= 0)`, `score_b SMALLINT CHECK (score_b >= 0)`
- `winner_team_id UUID REFERENCES teams(id) ON DELETE SET NULL`
- `status match_status NOT NULL DEFAULT 'scheduled'`
- `is_manual_override BOOLEAN NOT NULL DEFAULT FALSE`, `override_reason TEXT`
- `sort_order SMALLINT NOT NULL DEFAULT 0`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Constraints:** `UNIQUE (tournament_id, match_code)` and `CHECK (team_a_id IS NULL OR team_b_id IS NULL OR team_a_id <> team_b_id)`
- **Indexes:**
  - `idx_matches_tournament_stage ON matches(tournament_id, stage, sort_order)`
  - `idx_matches_pool ON matches(pool_id) WHERE pool_id IS NOT NULL`

## 4. Row Level Security (RLS), Grants & Realtime

- **RLS Enabled:** All 6 tables (`admin_profiles`, `tournaments`, `rundown_items`, `pools`, `teams`, `matches`) enforce RLS.
- **Admin Helper Function:** `public.is_tournament_admin()` (`SECURITY DEFINER`, `STABLE`, `SET search_path = public`) checks whether `auth.uid()` exists in `public.admin_profiles`.
- **Policies:**
  - `anon` and `authenticated` users have `SELECT` access on `tournaments`, `rundown_items`, `pools`, `teams`, and `matches`.
  - Authenticated users can read only their own `admin_profiles` row (`auth.uid() = user_id`).
  - Full `ALL` write access on the 5 tournament tables requires `is_tournament_admin()`.
- **Role Grants:** Explicit `USAGE` on `public`, `SELECT` for `anon` on the 5 public tables, `SELECT` on `admin_profiles` plus `SELECT, INSERT, UPDATE, DELETE` on the 5 tournament tables for `authenticated` (enforced by RLS), full privileges for `service_role`, and `EXECUTE` on `public.is_tournament_admin()`.
- **Supabase Realtime Publication:** `ALTER PUBLICATION supabase_realtime ADD TABLE tournaments, rundown_items, pools, teams, matches;`
