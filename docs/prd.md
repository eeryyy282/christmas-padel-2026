# PRD: Padel Tournament Hub (v1.0 Production Specification)

## 1. Objective & Event Context

- **Primary Goal:** Provide a fast, mobile-first public tournament portal and a secure live Admin control panel for **Christmas Mini Tournament Padel Beginner 2026 (Ladies Beginner / Women)**, hosted at Padel Reserve.
- **Target Event Schedule:** Saturday, December 12, 2026 (`12.00 - 18.00 WIB`, 4 Courts, 9 contiguous sessions totaling 360 minutes).
- **Multi-Event Foundation (v2+):** Designed around a multi-tournament PostgreSQL schema so the software can serve future community and club padel events (event archive, self-registration, court assignment queue, dedicated TV scoreboard mode). **Padel Reserve** is strictly the event venue, not the software owner or publisher.

## 2. User Roles

1. **Public Viewer (Participant / Spectator / Venue Screen):** Read-only access to the Event Header, Live Matchday Countdown, Rundown, 4-Pool Standings, Direct 8-Team Knockout Bracket, Official Tournament Rules (`Peraturan`), Event Documentation shortcut (`Dokumentasi`), and Official Sponsors showcase with live updates. No login required.
2. **Admin / Scorekeeper:** Authenticated via Supabase Auth and verified against `admin_profiles` (`super_admin` or `scorekeeper`). Full CRUD over Event Settings, Official Rules Announcement & Documentation URL (`tournaments.rules_config` JSONB), Rundown Items, Pools, Teams/Pairs, Group Matches (Hybrid mode), Knockout Matches, and Head Referee Overrides.

## 3. Production Functional Capabilities (v1.0)

### 3.1 Public Live Portal (`/`)

- **Event Header & Countdown:** Displays tournament title (`Christmas Mini Tournament Padel Beginner 2026`), category badge (`Ladies Beginner (Women)`), venue (`Padel Reserve`), date (`Sabtu, 12 Desember 2026`), time range (`12.00 - 18.00 WIB`), court count (`4`), live `MatchdayCountdown`, live Realtime connection badge, quick Race-To popover with a direct `Buka Peraturan Lengkap` action, and a highlighted active/upcoming rundown banner.
- **Sticky Navigation & Documentation Menu:** Single-row `.no-scrollbar` navigation bar with zero-latency client-side tab switching (`window.history.pushState` and `popstate` supporting native Browser Back and mobile back-gesture navigation without SSR roundtrips) across `Jadwal`, `Pool & Grup`, `Knockout`, and `Peraturan`, plus the `Dokumentasi` external Google Drive shortcut (read from `tournaments.rules_config.documentation_url` with a default fallback link and an informational `<dialog>` notice when explicitly cleared by an admin).
- **Tab 1 - Rundown (`Jadwal`):** 9 chronological sessions (normalized 24-hour WIB) with automatic WIB live-session progression, completion progress indicator, status filter chips (`Semua`, `Berlangsung`, `Pending`, `Selesai`), progressive status-connected vertical timeline rails, duration, technical details, court/area, PIC, and status badge (`Pending`, `Berlangsung`, `Selesai`, `Tertunda`).
- **Tab 2 - Pool & Klasemen (`Pool & Grup`):** Displays 4 pools (`POOL A` through `POOL D`, supporting 4 to 5 pairs per pool) in an `items-start` 2-column desktop grid (preventing adjacent card height stretching). Uses smart team/player name deduplication (`resolveTeamDisplayLines`), shows `M`, `W`, `L`, and `%` (**Persentase Game**: `(GW / (GW + GL)) * 100`), official tie-breaker order (`1. Wins`, `2. Head-to-Head` for 2-team ties, `3. Game Percentage %` for 3+ teams), instant team/player search, portaled `Keterangan` formula popover, direct `8 Besar` qualification markers for Pool Winner and Runner-Up, and expandable Mini Broadcast Match Cards per pool.
- **Tab 3 - Bagan Knockout (`Knockout`):** Direct 8-team visual bracket covering:
  - Cross-pool Quarter Finals (`QF-1`: Juara Pool A vs Runner-Up Pool B, `QF-2`: Juara Pool C vs Runner-Up Pool D, `QF-3`: Juara Pool B vs Runner-Up Pool A, `QF-4`: Juara Pool D vs Runner-Up Pool C; Race to 4).
  - Semi Finals (`SF-1`, `SF-2`; Race to 4), Perebutan Juara 3 (Race to 4), Grand Final (Race to 6), and Champion Podium (`Juara 1`, `Juara 2`, `Juara 3`).
  - Mobile 3-stage segmented switcher (`8 Besar`, `Semi Final`, `Final & Juara`) plus toggle for the full horizontally scrollable bracket.
- **Tab 4 - Peraturan Resmi (`Peraturan`):** 4-section rulebook covering Kategori & Format (Golden Point receiver choice, odd-point court change `1-2 / 2-1`), Penentuan Pemenang & Klasemen Pool (with mathematical `%` formula block), Ketentuan Peserta (verification & post-drawing roster lock), and Kehadiran & Tata Tertib (`45 menit` check-in & `3 x 3 menit` Walkover rule).
- **Official Sponsors Showcase:** Static 21-logo multi-row white card grid (`public/images/sponsors/1.webp` through `21.webp`, 3 columns on mobile, 4 on small tablets, 7 on desktop) mounted consistently below `<main>` across all public tabs.
- **Real-Time Sync, Loading & Social Metadata:** Subscribes to Supabase Realtime across 5 tables (`tournaments`, `rundown_items`, `pools`, `teams`, `matches`). Provides a center-stage `BrandedLoadingBar` with `.skeleton-shimmer` across `/`, `/admin`, and `/admin/login`, and serves a static CDN WhatsApp-ready Open Graph thumbnail (`public/og-image.jpg`, `1200x630` baseline JPEG) with synchronous `<head>` metadata.

### 3.2 Admin Control Panel (`/admin`)

- **Authentication & Role Guard:** Email/password sign-in via Supabase Auth (`/admin/login`) protected by Next.js middleware and server-side `verifyAdminOrFailure()` checks against `admin_profiles` (`super_admin`, `scorekeeper`). Zero hardcoded credentials.
- **5-Tab Matchday Workflow:**
  1. **Jadwal (`?tab=rundown`):** Create, edit, delete, chronologically auto-sort sessions by WIB start time, and toggle live status in 1 click (`Pending`, `Berlangsung`, `Selesai`, `Tertunda`) with optional auto-completion of the previously ongoing session.
  2. **Pool & Tim (`?tab=pools`):** Alphanumerically auto-sorted pools (`comparePoolsByCode`), pair/roster CRUD (Pemain 1 and Pemain 2 first, optional team nickname), hybrid manual standings overrides, `"Isi Skor Pool Ini"` deep-link shortcut (`?tab=scores&pool=<poolId>`), `"Lengkapi Jadwal (+N Laga)"` healing button for out-of-sync pools, and guarded `"Hapus Jadwal Laga"`.
  3. **Skor Grup (`?tab=scores`):** Dedicated group-stage scoring workspace with pool filter chips showing completion counts (`done/total`), status filters (`Semua`, `Belum Selesai`, `Selesai`), high-visibility match card headers (`MATCH N`, pool name, code badge, status pill), and streamlined score inputs. Group stage matches inherit their pool's dedicated court (court input is shown only on Knockout matches).
  4. **Knockout (`?tab=knockout`):** Automatic 4-Pool to Quarter Final qualifier seeding (`runAutoSyncQualifiersToBracket`) triggered whenever group scores, manual standings, group fixtures, or teams change (protecting manually locked or already-scored QF matches). Includes an emergency manual resync tool, Head Referee slot/winner override locks with mandatory `override_reason`, automatic QF/SF/3RD/FINAL propagation, and downstream cascade conflict confirmation.
  5. **Pengaturan (`?tab=settings`):** Edit tournament title, venue, date, paired WIB start/end time pickers, court count, per-stage `race_to` configuration, Golden Point toggle, structured `Pengumuman Peraturan Resmi` fields, and the configurable Google Drive `documentation_url` stored in `tournaments.rules_config` JSONB (zero extra SQL migration).
- **Incremental Automatic Group Schedule Sync:** Powered by `computeMissingGroupFixtures` and `syncPoolGroupFixtures`. When adding or moving a team into an already-scheduled pool, unplayed pools automatically regenerate a balanced round-robin rotation (upgrading 4-team 6-match pools to balanced 5-team 10-match bye rotations), while pools with any started or scored match preserve all existing rows untouched and append only the missing pairings with non-colliding `GRP-{CODE}-{N}` codes. Moving a team that already has recorded group scores is blocked to protect standings integrity.
- **Operational Safeguards:** Global floating toast notifications (`AdminToastProvider`) and two-step mobile-safe `<AdminDialog>` confirmation modals across all 9 destructive or score-overwriting actions.
- **Deterministic Seeder:** Reusable TypeScript seed script (`scripts/seed-padel-event.ts`) with unit test coverage (`scripts/seed-padel-event.test.ts`).

## 4. Future Backlog (v2+)

- Public player self-registration and payment gateway integration
- Multi-tournament switcher UI (the database schema already supports multiple tournaments; v1 UI displays the active tournament)
- Dedicated full-screen Venue TV auto-carousel mode
- Automated WhatsApp or email match-call notifications

## 5. Core User Flows

1. **Spectator / Participant Flow:** Open public URL on mobile, check the active session banner and countdown, open `Peraturan` to review check-in (`45 menit`) and Golden Point rules, switch to `Pool & Grup` to inspect team `%` standings and expandable match cards, trace `Knockout` progress to the Podium, or tap `Dokumentasi` to open event photos.
2. **Scorekeeper Group Flow:** Sign in at `/admin`, open `Skor Grup` (or tap `"Isi Skor Pool Ini"` from `Pool & Tim`), filter by pool and `Belum Selesai`, enter match scores (e.g., `4-2`), and save. Pool `%` standings, public views, and unlocked `QF-1..QF-4` qualifiers update automatically.
3. **Late Roster Addition Flow:** Admin adds a 5th pair to a pool that already has 6 scheduled matches. The server automatically upgrades the schedule to 10 matches (preserving existing scores if play has begun) and surfaces a toast confirmation (`+4 laga`).
4. **Knockout & Adversarial Correction Flow:** Entering QF scores advances winners to SF; entering SF scores advances winners to Grand Final and losers to 3rd Place. Editing an upstream knockout match (e.g., `QF-1`) after downstream matches (`SF-1`, `FINAL`, `3RD`) have scores or locks triggers a downstream conflict warning and confirmation dialog before resetting unlocked downstream slots.

## 6. Quality & Verification Baseline

- **Type Safety:** Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) with zero errors via `npx tsc --noEmit`.
- **Automated Tests:** `12` Vitest test files totaling `90` passing unit and adversarial action tests (`npm test`).
- **Build & Lint Gates:** Clean passes across `npm run lint`, `npm run format:check`, and `npm run build`.
