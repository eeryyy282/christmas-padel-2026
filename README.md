# Padel Tournament Hub

Real-time, mobile-first tournament management and live scoring platform built for **Christmas Mini Tournament Padel Beginner 2026 (Ladies Beginner / Women)**, hosted at Padel Reserve.

**Live Deployment:** [https://christmas-padel-2026.vercel.app/](https://christmas-padel-2026.vercel.app/)

![Padel Tournament Hub - Christmas Mini Tournament Padel Beginner 2026](./public/og-image.jpg)

## Key Features

### Public Live Portal (`/`)

- **Real-Time Live Sync:** Subscribes to Supabase Realtime across 5 tables (`tournaments`, `rundown_items`, `pools`, `teams`, `matches`) so standings, scores, and bracket changes appear immediately without manual page reloads.
- **Matchday Rundown Timeline:** 9-session chronological schedule with automatic WIB (`UTC+7`) live-session tracking, progress summary, and kickoff countdown.
- **4-Pool Round-Robin Standings:** Supports 4 to 5 teams per pool ranked by Wins, Head-to-Head (for 2-team ties), and official Game Percentage (`%`), paired with instant team/player search and expandable Mini Broadcast Match Cards.
- **Direct 8-Team Knockout Bracket:** Cross-pool Quarter Final, Semi Final, 3rd Place, and Grand Final bracket with a mobile stage switcher, full desktop bracket view, and live Podium display.
- **Rules, Documentation & Sponsors:** Structured official tournament rules view, direct Google Drive event documentation menu, and an Official Sponsors showcase.

### Admin Control Panel (`/admin`)

- **Role-Gated Access:** Enforces Supabase Auth alongside `admin_profiles` RLS role verification (`super_admin`, `admin`, `scorekeeper`) before every Server Action read or write.
- **5-Tab Matchday Workflow:**
  - `Jadwal`: Chronologically auto-sorted rundown management with 1-click live status updates.
  - `Pool & Tim`: Alphanumerically auto-sorted pools, pair/roster CRUD, and hybrid manual standings overrides.
  - `Skor Grup`: Dedicated group-stage scoring workspace with pool completion counts and match status filters.
  - `Knockout`: Automatic 4-Pool to Quarter Final qualifier seeding, Head Referee slot/winner override locks, and downstream cascade conflict detection.
  - `Pengaturan`: Event metadata, Race-To stage rules, official announcement text editor, and configurable Google Drive documentation URL.
- **Incremental Automatic Group Schedule Sync:** Adding or moving a pair into an already-scheduled pool automatically regenerates a balanced rotation if all matches are unplayed, or appends only the missing fixtures with non-colliding match codes while leaving existing scores untouched.
- **Operational Safeguards:** Floating toast notifications and two-step confirmation dialogs protect all destructive and score-overwriting actions.

## Engineering Highlights & Architecture Decisions

- **Decoupled Pure Tournament Engine (`src/lib/tournament-engine/`):** Standings computation, tie-breaker resolution (`Wins`, `Head-to-Head`, `Game Percentage %`), dynamic N-team round-robin pairing, and direct 8-team bracket seeding are isolated as pure TypeScript functions independent of UI and database layers.
- **Contract-First Validation:** Every admin Server Action validates its payload with Zod schemas at the boundary, executes `verifyAdminOrFailure()` prior to database access, logs structured server errors, and returns safe localized Indonesian messages to clients.
- **Zero-Latency Navigation & Top-Layer-Safe Popovers:** Tab transitions update local state synchronously with `window.history.pushState` / `popstate` support (avoiding redundant SSR roundtrips and scroll jumps). Custom floating controls (`CustomSelect`, `DatePicker`, `TimePicker`) render through top-layer-safe React portals with viewport edge clamping and automatic top-flip positioning.
- **Strict Type Safety & Automated Testing:** Built under strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) with `90` passing Vitest unit and adversarial action tests across `12` test files.

## Tech Stack

| Category             | Technologies                                        |
| -------------------- | --------------------------------------------------- |
| Framework            | Next.js 15 (App Router), React 19, TypeScript 5.8   |
| Styling & UI         | Tailwind CSS v4, Framer Motion, Lucide React        |
| Backend & Realtime   | Supabase Postgres, Supabase Auth, Supabase Realtime |
| Validation & Testing | Zod, Vitest                                         |
| Deployment           | Vercel                                              |

## Project Structure

```text
.
├── public/
│   ├── og-image.jpg                 # Static 1200x630 Open Graph preview image
│   └── images/sponsors/             # Official event sponsor WebP assets
├── scripts/
│   ├── seed-padel-event.ts          # Deterministic event & bracket seeder
│   └── seed-padel-event.test.ts     # Seeder dataset verification tests
├── supabase/
│   └── migrations/
│       └── 20261210000001_initial_tournament_schema.sql
└── src/
    ├── app/                         # Next.js App Router pages, layouts, and loading states
    ├── components/
    │   ├── admin/                   # 5-tab admin panel, dialogs, toasts, and scoreboards
    │   ├── public/                  # Public live portal views, bracket, and sponsors wall
    │   └── ui/                      # Portaled CustomSelect, DatePicker, TimePicker, loading UI
    ├── i18n/                        # Indonesian UI copy dictionary and message formatter
    └── lib/
        ├── actions/                 # Auth-guarded Server Actions and sync helpers
        ├── queries/                 # Shared server/client tournament snapshot queries
        ├── supabase/                # Browser, server, middleware clients, and DB types
        ├── tournament-engine/       # Pure standings, round-robin, and bracket domain logic
        └── validators/              # Zod input schemas and validator tests
```

## Local Setup & Scripts

### Prerequisites

- Node.js 20+ and npm
- A Supabase project with Realtime enabled for `tournaments`, `rundown_items`, `pools`, `teams`, and `matches`

### Setup Steps

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/eeryyy282/christmas-padel-2026.git
   cd christmas-padel-2026
   npm install
   ```

2. Create your local environment file from the template:

   ```bash
   cp .env.example .env.local
   ```

   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (required only for local CLI seeding), and `NEXT_PUBLIC_SITE_URL`.

3. Apply the database schema migration (`supabase/migrations/20261210000001_initial_tournament_schema.sql`) via the Supabase CLI or SQL Editor, then register your admin user ID in the `admin_profiles` table.

4. Seed the tournament structure locally:

   ```bash
   npx tsx scripts/seed-padel-event.ts
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

### Available Scripts

| Command                | Description                                                                  |
| ---------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`          | Start the Next.js development server                                         |
| `npm run build`        | Build the production application                                             |
| `npm run start`        | Run the compiled production server                                           |
| `npm run lint`         | Run ESLint across the repository                                             |
| `npm run typecheck`    | Run TypeScript type checking (`tsc --noEmit`)                                |
| `npm test`             | Execute the Vitest suite (`vitest run`)                                      |
| `npm run test:watch`   | Run Vitest in interactive watch mode                                         |
| `npm run format`       | Format files with Prettier                                                   |
| `npm run format:check` | Verify Prettier formatting                                                   |
| `npm run seed`         | Run the idempotent tournament seeder (`scripts/seed-padel-event.ts`)         |
| `npm run seed:reset`   | Reset and reseed event rows (development only; do not run against live data) |

## License & Third-Party Notice

The source code in this repository is licensed under the **MIT License** (see [`LICENSE`](./LICENSE)).

Third-party sponsor logos under `public/images/sponsors/`, event branding, and venue names (including **Padel Reserve**, referenced strictly as the event venue) remain the property of their respective owners and are excluded from the MIT license.
