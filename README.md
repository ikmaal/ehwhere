# Eh Where?

Singapore-themed GeoGuessr-style mobile web app (Vite + React + TypeScript).

## Project layout

| Path | Purpose |
| --- | --- |
| [`src/`](./src/) | React app (pages, components, utils, data) |
| [`public/`](./public/) | Static images, video, PWA manifest — [asset notes](./public/README.md) |
| [`supabase/`](./supabase/) | SQL scripts for Supabase — [index](./supabase/README.md) |
| [`src/data/source/`](./src/data/source/) | Optional source data (e.g. boundary GeoJSON); runtime uses processed files in `src/data/` |

Put new **images and media in `public/`** only, not the repo root.

## Local development

```bash
npm ci
npm run dev
```

## Supabase (accounts)

Sign up / sign in use [Supabase Auth](https://supabase.com/docs/guides/auth). The app reads public env vars at build time:

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL (Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | `anon` / public key |
| `VITE_GIPHY_API_KEY` | Optional — [GIPHY API](https://developers.giphy.com/) beta key for searchable GIF avatars on Profile → Edit (free tier, ~100 requests/hour) |

Create `.env.local` in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Restart `npm run dev` after changing env vars.

### Supabase project setup

1. Create a project at [supabase.com](https://supabase.com).
2. **Authentication → Providers → Email** — enable email sign-up (confirm email on or off; both work with this app).
3. **Authentication → URL configuration** — set **Site URL** to where you actually run the app (local dev: `http://localhost:5173`, not `:3000`). Under **Redirect URLs**, allow every destination Supabase may send users to, for example:
   - `http://localhost:5173/**`
   - `https://<your-github-pages-user>.github.io/ehwhere/**` (or your custom domain)
   Email confirmation and password reset redirect to `/home` on the same origin you signed up from.
4. **SQL Editor** — run [`supabase/schema.sql`](./supabase/schema.sql) to create the `profiles` table and auto-fill display names on sign-up.
5. **SQL Editor** — run [`supabase/storage.sql`](./supabase/storage.sql) to enable profile picture uploads (`avatars` bucket).
6. **SQL Editor** — run [`supabase/lobbies.sql`](./supabase/lobbies.sql) for online lobby codes, player rosters, and shared game start.
7. **SQL Editor** — run [`supabase/game.sql`](./supabase/game.sql) for per-round guesses, synced next round, and final standings.
8. **SQL Editor** — run [`supabase/game-history.sql`](./supabase/game-history.sql) for multiplayer stats on Profile (optional).
9. **SQL Editor** — run [`supabase/solo-leaderboard.sql`](./supabase/solo-leaderboard.sql) so signed-in solo runs update the global leaderboard (best score only).
10. **SQL Editor** — run [`supabase/lobbies-realtime.sql`](./supabase/lobbies-realtime.sql) so roster and game-start updates are instant (optional; the app also polls every few seconds).

If saving a profile says **permission denied for table profiles**, run [`supabase/fix-profiles-permissions.sql`](./supabase/fix-profiles-permissions.sql) once in the SQL Editor.

If create/join lobby says **row-level security policy for table lobby_members**, run [`supabase/fix-lobby-members-rls.sql`](./supabase/fix-lobby-members-rls.sql) once in the SQL Editor. Also enable **Anonymous sign-ins** under Authentication → Providers if guests cannot join.

If **Start Game** fails to restart a lobby after game over, run [`supabase/rematch-lobby.sql`](./supabase/rematch-lobby.sql) once in the SQL Editor.

If the join list keeps showing old empty lobbies after hosts leave, run [`supabase/lobby-delete-waiting.sql`](./supabase/lobby-delete-waiting.sql) once in the SQL Editor.

For **leave mid-game and rejoin next round**, run [`supabase/lobby-member-rejoin.sql`](./supabase/lobby-member-rejoin.sql) once in the SQL Editor.

For **I'm Ready** in the lobby before start/rematch, run [`supabase/lobby-member-ready.sql`](./supabase/lobby-member-ready.sql) once in the SQL Editor.

For **synced round timers when players rejoin**, run [`supabase/lobby-round-timer.sql`](./supabase/lobby-round-timer.sql) once in the SQL Editor.

For **blocking rematch until everyone returns to the lobby**, run [`supabase/lobby-member-in-lobby.sql`](./supabase/lobby-member-in-lobby.sql) once in the SQL Editor.

For **host handoff when leaving a waiting lobby** (and rejoin from the join list), run [`supabase/lobby-host-transfer.sql`](./supabase/lobby-host-transfer.sql) once in the SQL Editor.

If the solo leaderboard was created before profile pictures were shown, run [`supabase/solo-leaderboard-avatar.sql`](./supabase/solo-leaderboard-avatar.sql) once in the SQL Editor (then play another solo run to refresh avatars).

For **solo games played** on Profile, run [`supabase/solo-leaderboard-games-played.sql`](./supabase/solo-leaderboard-games-played.sql) once after `solo-leaderboard.sql`.

**Multiplayer lobbies** use a lightweight **guest session** (Supabase anonymous auth) when someone is not signed in — no email or password needed for create/join. Optional: sign in on Profile for a display name and avatar that show in the lobby.

In Supabase **Authentication → Providers**, enable **Anonymous sign-ins**.

The host creates a lobby; friends join with the same code on **Join Game**. When the host taps **Start Game**, everyone in the lobby enters the same rounds together.

The **anon** key is safe in the frontend; do not put the **service_role** key in this app.

### GitHub Pages

Live app: **https://ikmaal.github.io/ehwhere/**

Add repository secrets so the deploy workflow can bake them into the static build: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and (optional) `VITE_GOOGLE_MAPS_API_KEY`, `VITE_CARTO_API_KEY`, `VITE_GIPHY_API_KEY` for GIF profile avatars.

**Pages settings (required — fixes a blank screen):** In the repo on GitHub → **Settings → Pages → Build and deployment**, set **Source** to either:

- **GitHub Actions** (recommended; uses the `Deploy to GitHub Pages` workflow), or
- **Deploy from a branch** → branch **`gh-pages`** → folder **`/ (root)`**

Do **not** publish from the **`main`** branch root. That serves unbuilt `index.html` (which loads `/src/main.tsx`) and the app stays blank.

After changing settings, run **Actions → Deploy to GitHub Pages → Run workflow**, or push to `main`.

## Singapore GeoGuessr game

From a lobby, **Start Game** opens `/game` with your rounds and timer settings.

- **Guess map** — CARTO Voyager basemap locked to Singapore bounds.
- **Locations** — curated coordinates across Singapore (`src/data/singaporeLocations.ts`).
- **Scoring** — GeoGuessr-style distance scoring (up to 5,000 points per round).

**CARTO basemaps** (guess map tiles) — required since CARTO raster tiles need a key:

```env
VITE_CARTO_API_KEY=your_carto_basemaps_key
```

Get a free key at [carto.com/basemaps/apikey](https://carto.com/basemaps/apikey/). (`VITE_CARTO_MAPS_API_KEY` also works.)

Optional **Google Street View** (recommended): add to `.env.local`:

```env
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

Enable **Maps JavaScript API** in Google Cloud. Without a Google key, the game falls back to a zoomed CARTO map preview at each location.

## Scripts

- `npm run build` — production build
- `npm run preview` — preview production build locally
- `npm run lint` — Oxlint