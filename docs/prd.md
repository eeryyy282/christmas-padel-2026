# PRD: Padel Reserve Tournament Hub (v1.0 MVP + Multi-Event Foundation)

## 1. Objective & Launch Constraint

- **Primary Goal:** Provide a fast, mobile-first public tournament portal and a secure live Admin CRUD panel for **Christmas Mini Tournament Padel Beginner 2026 — Ladies Beginner (Women)** at Padel Reserve.
- **Hard Deadline:** Saturday, December 12, 2026 (prior to 12:00 WIB check-in).
- **Long-Term Vision (v2+):** Evolve into a reusable multi-tournament platform for Padel Reserve (event archive, self-registration, court assignment queue, dedicated TV/Venue scoreboard mode).

## 2. User Roles

1. **Public Viewer (Participant / Spectator / Venue TV):** Read-only access to Event Overview, Live Rundown, Group Pools & Standings, Interactive 8-Team Knockout Bracket, and Official Committee Rules (`Peraturan`) with real-time updates. No login required.
2. **Admin / Scorekeeper:** Authenticated via Supabase Auth. Full CRUD over Event Settings, Official Rules Announcement (`tournaments.rules_config` JSONB), Rundown Items, Pools, Teams/Pairs, Group Matches (Hybrid mode), Knockout Matches, and Head Referee Overrides.

## 3. Core Functional Requirements (v1.0 Scope — Official Committee PDF Alignment)

### 3.1 Public Portal (`/`)

- **Event Header:** Displays tournament title (`Christmas Mini Tournament Padel Beginner 2026`), category badge (`Ladies Beginner (Women)`), venue (`Padel Reserve`), date (`Sabtu, 12 Desember 2026`), time range, court count, quick Race-To overview with direct `Buka Peraturan Lengkap` link, and a highlighted "Sedang Berlangsung" rundown banner.
- **Tab 1 - Rundown (`Jadwal`):** Chronological sessions (normalized 24h WIB) with progressive status-connected vertical timeline rails, duration, title, technical details, court/area, PIC, and live status badge (`Pending`, `Berlangsung`, `Selesai`, `Tertunda`).
- **Tab 2 - Pool & Klasemen (`Pool & Grup`):** Displays 4 pools (`POOL A` to `POOL D`, each supporting 4–5 pairs) in a symmetrical `2x2` desktop grid. Shows Team/Pair Name (Player 1 & Player 2), `M`, `W`, `L`, and `%` (**Persentase Game**: `(GW / (GW + GL)) * 100`), official tie-breaker order (`1. Win` -> `2. Head-to-Head` for 2 teams -> `3. Persentase Game %` for 3+ teams), direct `8 Besar` qualification markers for Pool Winner and Runner-Up, and expandable match history per pool.
- **Tab 3 - Bagan Knockout (`Knockout`):** Direct 8-team visual bracket covering:
  - Cross-pool Quarter Finals (`QF-1`: Juara Pool A vs Runner-Up Pool B, `QF-2`: Juara Pool C vs Runner-Up Pool D, `QF-3`: Juara Pool B vs Runner-Up Pool A, `QF-4`: Juara Pool D vs Runner-Up Pool C; Race to 4)
  - Semi Finals (`SF-1`, `SF-2`; Race to 4), Perebutan Juara 3 (Race to 4), Grand Final (Race to 6), and Champion Podium (`Juara 1`, `Juara 2`, `Juara 3`).
- **Tab 4 - Peraturan Resmi (`Peraturan`):** Scannable rulebook covering Kategori & Format (Golden Point receiver choice, odd-point court change `1-2 / 2-1`), Penentuan Pemenang & Klasemen Pool (with `%` mathematical formula block), Ketentuan Peserta (Dewan Pengawas verification & post-drawing roster lock), and Kehadiran & Tata Tertib (`45 menit` check-in & `3 x 3 menit` Walkover rule).
- **Real-Time Sync:** Subscribes to Supabase Realtime changes on tournaments, rundown, pools, teams, and matches so public screens update automatically without manual refresh.

### 3.2 Admin Panel (`/admin`)

- **Authentication:** Email/password login via Supabase Auth (`/admin/login`). Zero hardcoded demo credentials. Protected via Next.js middleware and server-side session checks.
- **Event Settings & Official Rules CRUD:** Edit tournament title, venue, date, WIB time range, court count, per-stage `race_to` configuration, and structured `Pengumuman Peraturan Resmi` fields stored inside `tournaments.rules_config` JSONB (zero SQL schema migration required).
- **Rundown CRUD:** Create, edit, delete, auto-sort chronologically by WIB start time, and 1-click quick status toggle (`Pending` -> `Berlangsung` -> `Selesai` / `Tertunda`).
- **Pool & Team CRUD:** Create/edit/delete pools; add/edit/delete teams (supporting 4–5 pairs per pool with `display_name`, `player_1_name`, `player_2_name`).
- **Hybrid Group Scoring:**
  - **Primary Mode (Match-Based):** Dynamic circle-method round-robin fixture generator supporting 2–8 teams per pool (4 teams = 6 matches, 5 teams = 10 matches). Admin inputs game scores; system auto-computes `W`, `L`, `games_won`, `games_lost`, `game_diff`, `game_percentage`, and rankings.
  - **Fast Fallback Mode (Manual Adjustment):** Admin can override `W`, `L`, or final pool rank directly on a team row with an optional reason.
- **Knockout Engine & Overrides:**
  - Direct cross-pool seeding of Pool Winners and Runner-Ups from Pools A–D into `QF-1..QF-4` while respecting manually locked slots.
  - Entering QF scores advances winners to SF; entering SF scores advances winners to Grand Final and losers to 3rd Place Match; entering Final/3rd Place scores populates the Podium.
  - Downstream invalidation check warns Admin before editing an upstream match that already has completed downstream results.
- **Deterministic Initial Seeder:** Reusable TypeScript seed script (`scripts/seed-padel-event.ts`) committed to the repository to populate the Dec 12 Ladies Beginner event cleanly.

## 4. Out of Scope for v1.0 (Backlog v2+)

- Public player self-registration and payment gateway integration
- Multi-tournament switcher UI (DB schema supports it in v1, UI defaults to active tournament)
- Dedicated full-screen Venue TV auto-carousel mode
- Automated WhatsApp/email match-call notifications

## 5. Core User Flows

1. **Spectator / Participant Flow:** Open URL on mobile -> Check active session banner -> Tap `Peraturan` to review check-in (`45 menit`) & Golden Point rules -> Tap `Pool & Grup` to track team `%` standing -> Tap `Knockout` to trace 8 Besar bracket path.
2. **Scorekeeper Group Flow:** Login `/admin` -> Open `Pool & Tim` -> Select Pool A -> Enter score `4-2` -> Save -> Pool `%` standings & public view update immediately.
3. **Transition to Knockout Flow:** Group matches complete -> Pool A–D Winners and Runner-Ups route into `QF-1..QF-4` -> Scores progress through SF (`Race to 4`), 3rd Place (`Race to 4`), and Grand Final (`Race to 6`) to the Podium.
4. **Adversarial Correction Flow:** Admin edits `QF-1` score after `SF-1` already has a score -> System warns Admin that downstream matches (`SF-1`, `FINAL`, `3RD`) depend on `QF-1` and asks confirmation before resetting downstream slots.
