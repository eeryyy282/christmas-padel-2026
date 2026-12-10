# PRD: Padel Reserve Tournament Hub (v1.0 MVP + Multi-Event Foundation)

## 1. Objective & Launch Constraint

- **Primary Goal:** Provide a fast, mobile-first public tournament portal and a secure live Admin CRUD panel for Mini Turnamen Padel at Padel Reserve.
- **Hard Deadline:** Saturday, December 12, 2026 (prior to 12:00 WIB check-in).
- **Long-Term Vision (v2+):** Evolve into a reusable multi-tournament platform for Padel Reserve (event archive, self-registration, court assignment queue, dedicated TV/Venue scoreboard mode).

## 2. User Roles

1. **Public Viewer (Participant / Spectator / Venue TV):** Read-only access to Event Overview, Live Rundown, Group Pools & Standings, and Interactive Knockout Bracket with real-time updates. No login required.
2. **Admin / Scorekeeper:** Authenticated via Supabase Auth. Full CRUD over Event Settings, Rundown Items, Pools, Teams/Pairs, Group Matches (Hybrid mode), Knockout Matches, and Head Referee Overrides.

## 3. Core Functional Requirements (v1.0 Scope)

### 3.1 Public Portal (`/`)

- **Event Header:** Displays tournament title, venue (`Padel Reserve`), date (`Sabtu, 12 Desember 2026`), time range, court count, active race-to rules, and a highlighted "Sedang Berlangsung" (Currently Active) rundown banner.
- **Tab 1 - Rundown (`Jadwal`):** Lists chronological sessions with start/end time (normalized 24h WIB), duration, title, technical details, court/area, PIC, and live status badge (`Pending`, `Berlangsung`, `Selesai`, `Tertunda`).
- **Tab 2 - Pool & Klasemen (`Pool & Grup`):** Displays 6 pools (Pool A to F) with 4 pairs each. Shows Team/Pair Name (Player 1 & Player 2), `W`, `L`, `GD` (Game Diff), and visual markers for Pool Winner and Runner-Up. Expandable/viewable match history per pool when match scores are entered.
- **Tab 3 - Bagan Knockout (`Knockout`):** Interactive visual bracket covering:
  - Play-Off Runner-Up (3 matches: RU A vs B, RU C vs D, RU E vs F)
  - Automatic "2 Tiket Terbaik Play-Off" summary box showing rank criteria and qualified pairs
  - Quarter Finals (QF 1-4), Semi Finals (SF 1-2), Grand Final, 3rd Place Match, and Champion Podium (Juara 1, 2, 3).
- **Real-Time Sync:** Subscribes to Supabase Realtime changes on rundown, pools, teams, and matches so public screens update automatically without manual refresh.

### 3.2 Admin Panel (`/admin`)

- **Authentication:** Email/password login via Supabase Auth (`/admin/login`). Zero hardcoded demo credentials. Protected via Next.js middleware and server-side session checks.
- **Event Settings CRUD:** Edit tournament title, venue, date, schedule notes, court count, and per-stage `race_to` configuration.
- **Rundown CRUD:** Create, edit, delete, reorder sessions, and 1-click quick status toggle (`Pending` -> `Berlangsung` -> `Selesai`).
- **Pool & Team CRUD:** Create/edit/delete pools; add/edit/delete teams (supporting `team_name`, `player_1_name`, `player_2_name`), move teams between pools.
- **Hybrid Group Scoring:**
  - **Primary Mode (Match-Based):** Auto-generate the 6 round-robin fixtures per 4-team pool (36 matches total). Admin inputs game scores (e.g., `4 - 2`). System auto-computes `W`, `L`, `games_won`, `games_lost`, `game_diff`, and rankings.
  - **Fast Fallback Mode (Manual Adjustment):** Admin can override `W`, `L`, or final pool rank directly on a team row (flagged as `is_manual_override = true` with optional reason) if event-day speed demands direct standings edits.
- **Knockout Engine & Overrides:**
  - Action to "Sync Qualifiers from Pools" (populates Play-Off Runner-Ups and seeds Group Winners #1-#6) without destroying manually locked slots.
  - Entering Play-Off scores automatically ranks the 3 winners by: (1) Play-Off score diff, (2) Play-Off games won, (3) Group stage stats (`W`, `GD`, `GW`), and routes Ticket #1 -> QF 1 and Ticket #2 -> QF 4.
  - Entering QF scores advances winners to SF; entering SF scores advances winners to Grand Final and losers to 3rd Place Match; entering Final/3rd Place scores populates the Podium.
  - Admin can manually override any slot/winner (e.g., Walkover / tie-break coin toss) with a logged note.
- **Deterministic Initial Seeder:** Reusable TypeScript seed script (`scripts/seed-padel-event.ts`) committed to the repository to populate the Dec 12 event cleanly from the normalized Excel structure (fixing time formats and missing start times).

## 4. Out of Scope for v1.0 (Backlog v2+)

- Public player self-registration and payment gateway integration
- Multi-tournament switcher UI (DB schema supports it in v1, UI defaults to active tournament)
- Dedicated full-screen Venue TV auto-carousel mode
- Automated WhatsApp/email match-call notifications

## 5. Core User Flows

1. **Spectator Flow:** Open URL on mobile -> See active session banner -> Tap `Pool & Grup` to check team standing -> Tap `Knockout` to trace bracket path -> Receive live score updates automatically.
2. **Scorekeeper Group Flow:** Login `/admin` -> Open `Pool & Match` -> Select Pool A -> Enter score `4-2` for Match 1 -> Save -> Standings & public view update immediately.
3. **Transition to Knockout Flow:** All group matches complete -> Admin clicks `Sinkronkan Lolos ke Knockout` -> Reviews seeded Group Winners (#1-#6) and Play-Off pairs -> Adjusts any seed if Referee requests -> Inputs Play-Off scores -> System auto-fills QF 1 & QF 4 -> Bracket progresses to Podium.
4. **Adversarial Correction Flow:** Admin notices typo in QF 1 score after SF 1 already has a score -> System warns Admin that downstream match (SF 1) depends on QF 1 and asks confirmation to reset/re-evaluate downstream bracket slots cleanly.
