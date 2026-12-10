# API & Server Actions Specification

## 1. Error Handling & Logging Contract

- **User-Facing Response:** Safe, localized Indonesian message (`{ ok: false, error: "Skor tidak valid. Pastikan kedua skor berupa angka non-negatif dan tidak seri pada babak gugur." }`). Never expose SQL errors or stack traces to clients.
- **Developer Logs:** Structured English server logs (`console.error("[MATCH_UPDATE_ERROR]", { matchId, userId, code, detail })`).

## 2. Public Read Queries (Cached / Server Components + Realtime)

- `getActiveTournamentSnapshot()`: Single parallelized fetch (`Promise.all`) selecting only required columns for `tournament`, `rundown_items`, `pools`, `teams`, and `matches`.
- Pure deterministic domain engine (`src/lib/tournament-engine/`):
  - `computePoolStandings(teams, groupMatches)`: Applies hybrid rules (auto from matches + manual override precedence) and returns sorted standings with tie-breaker metadata.
  - `computePlayoffBestTwo(playoffMatches, poolStandings)`: Ranks 3 Play-Off winners using Play-Off score diff -> Play-Off score won -> Group stats -> Manual override flag.
  - `resolveBracketState(matches, poolStandings)`: Computes derived slots for QF, SF, 3rd Place, Final, and Podium.

## 3. Authenticated Admin Server Actions (All verify `requireAdminSession()`)

| Module            | Action Name                                   | Validation / Business Rule                                                                                                                                                                                                         |
| :---------------- | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Event**         | `updateTournamentSettings(input)`             | Validates title, venue, date, court count > 0, `rules_config` schema.                                                                                                                                                              |
| **Rundown**       | `upsertRundownItem(input)`                    | Validates `end_time >= start_time`, auto-computes duration if omitted.                                                                                                                                                             |
| **Rundown**       | `updateRundownStatus(id, status)`             | 1-click transition. Optional flag to mark previously `ongoing` item as `completed`.                                                                                                                                                |
| **Rundown**       | `deleteRundownItem(id)`                       | Hard delete with confirmation dialog.                                                                                                                                                                                              |
| **Pools**         | `upsertPool(input)` / `deletePool(id)`        | Prevents silent cascade deletion: blocks delete if pool still has completed matches unless `force = true`.                                                                                                                         |
| **Teams**         | `upsertTeam(input)`                           | Validates non-empty display name or player names; enforces valid `pool_id`.                                                                                                                                                        |
| **Teams**         | `updateTeamManualStandings(input)`            | Hybrid override: sets/clears `manual_wins`, `manual_losses`, `manual_game_diff`, `manual_rank`, and `override_note`.                                                                                                               |
| **Teams**         | `deleteTeam(id)`                              | Blocks delete if team is referenced in a completed match unless admin confirms reset.                                                                                                                                              |
| **Group Matches** | `generatePoolRoundRobin(poolId)`              | Deterministically generates 6 fixtures for a 4-team pool (idempotent; does not overwrite completed matches).                                                                                                                       |
| **Matches**       | `saveMatchScore(input)`                       | Validates non-negative integers; rejects tied scores when `status === 'completed'` in knockout stages; automatically propagates winner/loser downstream; warns if changing a score invalidates an already-played downstream match. |
| **Knockout**      | `syncQualifiersToBracket(tournamentId, mode)` | `mode: 'performance'                                                                                                                                                                                                               | 'pool_order'`. Populates RU A-F into `PO-1..3`and Group Winners`#1..#6`into`QF-1..4` while respecting manually locked slots. |
| **Knockout**      | `overrideMatchSlot(input)`                    | Allows Head Referee to manually assign `team_a_id`, `team_b_id`, or `winner_team_id` with mandatory `override_reason`.                                                                                                             |
