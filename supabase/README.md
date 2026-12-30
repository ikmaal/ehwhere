# Supabase SQL scripts

Run these in the Supabase **SQL Editor** (order matters for a new project).

## Initial setup

| Script | Purpose |
| --- | --- |
| [`schema.sql`](./schema.sql) | Profiles table and sign-up triggers |
| [`storage.sql`](./storage.sql) | `avatars` storage bucket |

## Lobbies & multiplayer

| Script | Purpose |
| --- | --- |
| [`lobbies.sql`](./lobbies.sql) | Lobbies and members |
| [`lobbies-realtime.sql`](./lobbies-realtime.sql) | Realtime for lobbies |
| [`lobby-member-ready.sql`](./lobby-member-ready.sql) | Ready state |
| [`lobby-member-rejoin.sql`](./lobby-member-rejoin.sql) | Rejoin flow |
| [`lobby-member-in-lobby.sql`](./lobby-member-in-lobby.sql) | In-lobby presence |
| [`lobby-round-timer.sql`](./lobby-round-timer.sql) | Round timer |
| [`lobby-host-transfer.sql`](./lobby-host-transfer.sql) | Host transfer |
| [`lobby-delete-waiting.sql`](./lobby-delete-waiting.sql) | Clean up waiting lobbies |
| [`rematch-lobby.sql`](./rematch-lobby.sql) | Rematch |

## Game & history

| Script | Purpose |
| --- | --- |
| [`game.sql`](./game.sql) | Online game state |
| [`game-history.sql`](./game-history.sql) | Past games |

## Solo leaderboard

| Script | Purpose |
| --- | --- |
| [`solo-leaderboard.sql`](./solo-leaderboard.sql) | Core leaderboard |
| [`solo-leaderboard-avatar.sql`](./solo-leaderboard-avatar.sql) | Avatar on entries |
| [`solo-leaderboard-games-played.sql`](./solo-leaderboard-games-played.sql) | Games played stat |
| [`solo-leaderboard-best-round.sql`](./solo-leaderboard-best-round.sql) | Best round |
| [`solo-leaderboard-five-k-rounds.sql`](./solo-leaderboard-five-k-rounds.sql) | 5K rounds column & RPC |

## Ranked (VS) matchmaking

| Script | Purpose |
| --- | --- |
| [`vs-matchmaking.sql`](./vs-matchmaking.sql) | Queue, ELO, VS lobbies |
| [`vs-queue-realtime.sql`](./vs-queue-realtime.sql) | Queue realtime |

## Feedback

| Script | Purpose |
| --- | --- |
| [`app-feedback.sql`](./app-feedback.sql) | In-app feedback table |

## One-off fixes & maintenance

Run only when you hit the issue described in the filename or in app copy:

- [`fix-vs-queue-rematch.sql`](./fix-vs-queue-rematch.sql) — **ranked queue re-matches finished games; only pair with active searchers**
- [`fix-profiles-permissions.sql`](./fix-profiles-permissions.sql)
- [`fix-lobby-members-rls.sql`](./fix-lobby-members-rls.sql)
- [`fix-app-feedback-permissions.sql`](./fix-app-feedback-permissions.sql)
- [`fix-vs-queue-stale-lobby.sql`](./fix-vs-queue-stale-lobby.sql)
- [`fix-vs-queue-sync.sql`](./fix-vs-queue-sync.sql)
- [`fix-vs-lobby-code-ambiguous.sql`](./fix-vs-lobby-code-ambiguous.sql)
- [`reset-multiplayer-game-counts.sql`](./reset-multiplayer-game-counts.sql)

The main app README links to the scripts most people need during setup.