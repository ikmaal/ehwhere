# Static assets (`public/`)

Files here are served from the site root. In code, reference them with:

```ts
const url = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
```

On GitHub Pages the base is `/ehwhere/`; locally it is `/`.

## What lives here

- **Brand & UI** — `ehwhere_icon.jpg`, `ehwhere_favicon.jpg`, `ehwhere_home_page.png`, PWA icons, `manifest.webmanifest`
- **Screen art** — `ehwhere_signin.jpg`, `ehwhere_soloplay.jpg`, `ehwhere_ranked.jpg`, `create_lobby.jpg`, leaderboard heroes, etc.
- **Achievement badges** — `ehwhere_day1.png`, `ehwhere_*game.png`, `ehwhere_*win.png`, `ehwhere_5k.png`, `ehwhere_season1.png`
- **Ranked** — `ehwhere_matched.png`
- **Splash** — `ehwhere_animated.mp4`, `ehwhere_animated.webm`
- **Maps / globe** — `earth_globe.jpg`, `earth_globe_2k.jpg`

Add new images here (not the repo root). Keep filenames lowercase with underscores to match existing assets.