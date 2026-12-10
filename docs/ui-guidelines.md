# UI/UX Design Guidelines: Padel Reserve Tournament Hub

## 1. Visual Direction & Anti-AI Slop Rules

- **Aesthetic:** Crisp athletic editorial scoreboard inspired by outdoor padel court surfaces (clean warm-off-white surface, deep court-slate ink, and **one bright accent moment**: vivid padel-court blue or electric lime-green strictly for active match badges, qualified borders, and primary CTAs).
- **Strictly Forbidden:** Purple gradients, gradient text, glowing cards, floating decorative blobs, pill badges stacked above headlines, tiny ALL CAPS micro-labels everywhere, decorative boxes around every icon, bouncing animations, or defaulting to `Inter`.
- **Typography:** Self-hosted via `next/font/google`:
  - Headings & Team Names: `Plus Jakarta Sans` (weights 600, 700)
  - Body & UI Controls: `DM Sans` (weights 400, 500, 600)
  - Scores, Timestamps & Standings Numbers: `JetBrains Mono` with `tabular-nums` so numbers align cleanly vertically.
- **Grid & Spacing:** Strict 4-point grid system (`4px, 8px, 12px, 16px, 24px, 32px`). Left-aligned layouts for tables, schedules, and forms; center alignment only where proportionally fitting (e.g., Podium cards).
- **Motion:** Subtle state transitions (`150ms ease-out`) for score highlight flashes and tab switches; honor `prefers-reduced-motion`.

## 2. Layout & Responsive Behavior

- **Public Shell:**
  - Compact top header with event title, venue, date, and subtle live connection dot (`Live` / `Sinkronisasi`).
  - Single-row sticky tab navigation (`Jadwal`, `Pool & Grup`, `Knockout`) with one clear active underline indicator.
  - Skeleton loaders matching exact card/table heights during initial data hydration.
- **Rundown View:**
  - Mobile: Clean stacked timeline cards showing `HH:mm - HH:mm WIB`, bold session title, court badge, PIC, and status indicator.
  - Desktop: Clean structured table matching the clarity of the spreadsheet without visual clutter.
- **Pool & Standings View:**
  - Responsive 1-col (mobile) -> 2-col (tablet) -> 3-col (desktop) grid for Pools A-F.
  - Each pool card shows Rank, Pair Name (with Player 1 & 2 subtitle), `W`, `L`, `GD`, and clean subtle left-border highlights for Rank 1 (Juara Grup) and Rank 2 (Play-Off RU).
  - Collapsible drawer/modal per pool to inspect individual match scores.
- **Knockout Bracket View:**
  - Desktop/Tablet: Horizontal scrollable SVG/CSS connected bracket (Play-Off -> 2 Tiket Terbaik Summary -> Quarter Final -> Semi Final -> Grand Final & 3rd Place -> Podium).
  - Mobile: Stage-switcher segmented control (`Play-Off` | `8 Besar` | `Semi Final` | `Final & Juara`) so participants never have to pinch-zoom a cramped full bracket on a phone screen, with a button to view full horizontal bracket if desired.
- **Admin Panel (`/admin`):**
  - High-utility layout with large touch targets (`min-h-[44px]`) for court-side mobile scorekeepers.
  - Optimistic UI feedback with clear rollback toast if network fails.
  - Explicit confirmation modals for destructive actions (deleting teams/pools or overwriting downstream knockout scores).

## 3. Localization Structure (`src/i18n/id.ts`)

- All UI copy externalized into `src/i18n/id.ts` (zero hardcoded Indonesian strings scattered in components).
- Clear functional copy ("Simpan Skor", "Tandai Sedang Berlangsung", "Sinkronkan ke Bagan") instead of hype wording.
