# API & Server Actions Specification

## 1. Error Handling & Logging Contract

- **User-Facing Response:** Safe, localized Indonesian message (`{ ok: false, error: "Skor tidak valid. Pastikan kedua skor berupa angka non-negatif dan tidak seri pada babak gugur." }`). Never expose SQL errors or stack traces to clients.
- **Developer Logs:** Structured English server logs (`console.error("[MATCH_UPDATE_ERROR]", { matchId, userId, code, detail })`).

## 2. Public Read Queries (Cached / Server Components + Realtime)

- `getActiveTournamentSnapshot()`: Single parallelized fetch (`Promise.all`) selecting only required columns for `tournament`, `rundown_items`, `pools`, `teams`, and `matches`.
- Pure deterministic domain engine (`src/lib/tournament-engine/`):
  - `computePoolStandings(teams, groupMatches)`: Applies hybrid rules (auto from matches + manual override precedence) and official PDF tie-breaker hierarchy (`wins` -> 2-way `head_to_head` -> `gamePercentage` -> `needsRefereeDecision`).
  - `seedDirectEightTeamBracket(poolsWithStandings)`: Cross-seeds Pool A–D Winners and Runner-Ups directly into `QF-1..QF-4` once pool activity begins.
  - `resolveBracketState(matches, poolsWithStandings)`: Computes derived slots for `QF-1..QF-4`, `SF-1..SF-2`, `3RD`, `FINAL`, and `Podium`.
  - `generateRoundRobinFixtures(input)`: Circle-method round-robin generator supporting 2–8 teams per pool (4 teams = 6 matches, 5 teams = 10 matches) idempotently.

## 3. Authenticated Admin Server Actions (All verify `requireAdminSession()`)

| Module            | Action Name                                   | Validation / Business Rule                                                                                                                                                                                                         |
| :---------------- | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Event**         | `updateTournamentSettings(input)`             | Validates title, venue, date, court count > 0, and `rules_config` schema (including optional structured `announcement` rules stored inside JSONB).                                                                                 |
| **Rundown**       | `upsertRundownItem(input)`                    | Validates `end_time >= start_time`, auto-computes duration, and re-indexes chronological `sort_order`.                                                                                                                             |
| **Rundown**       | `updateRundownStatus(id, status)`             | 1-click transition. Optional flag to mark previously `ongoing` item as `completed`.                                                                                                                                                |
| **Rundown**       | `deleteRundownItem(id)`                       | Hard delete with confirmation dialog and contiguous `sort_order` re-indexing.                                                                                                                                                      |
| **Pools**         | `upsertPool(input)` / `deletePool(id)`        | Prevents silent cascade deletion: blocks delete if pool still has completed matches unless `force = true`.                                                                                                                         |
| **Teams**         | `upsertTeam(input)`                           | Validates non-empty display name or player names; enforces valid `pool_id` and `slot_number` (1–8).                                                                                                                                |
| **Teams**         | `updateTeamManualStandings(input)`            | Hybrid override: sets/clears `manual_wins`, `manual_losses`, `manual_game_diff`, `manual_rank`, and `override_note`.                                                                                                               |
| **Teams**         | `deleteTeam(id)`                              | Blocks delete if team is referenced in a completed match unless admin confirms reset.                                                                                                                                              |
| **Group Matches** | `generatePoolRoundRobin(poolId)`              | Deterministically generates round-robin fixtures via circle method (e.g., 6 fixtures for 4 teams, 10 fixtures for 5 teams; idempotent).                                                                                            |
| **Matches**       | `saveMatchScore(input)`                       | Validates non-negative integers; rejects tied scores when `status === 'completed'` in knockout stages; automatically propagates winner/loser downstream; warns if changing a score invalidates an already-played downstream match. |
| **Knockout**      | `syncQualifiersToBracket(tournamentId, mode)` | Populates Pool A–D Winners and Runner-Ups directly into `QF-1..QF-4` while respecting manually locked slots.                                                                                                                       |
| **Knockout**      | `overrideMatchSlot(input)`                    | Allows Head Referee to manually assign `team_a_id`, `team_b_id`, or `winner_team_id` with mandatory `override_reason`.                                                                                                             |
