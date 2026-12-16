# Making a game

```bash
npm run new-game -- space-dodge --en "Space Dodge" --ar "تفادي الفضاء" --tracking upper-body --category arcade --access premium --players 2
```

Creates `app/games/space-dodge/` from the template **and** registers it in `games/manifest.json`. Then:

1. Write the game in `game.js` (logic) and `environment.js` (scenery). Canvas 2D or Three.js
   (`import * as THREE from '../../vendor/three/three.module.js'`). `../_kit/kit.js` has optional helpers
   (canvas setup, loop that respects pause, particles, labels, hand pointers, skeleton drawing, 2-player ScoreBoard).
2. Fill `config.json` (below) and replace `assets/thumb.svg` (16:9) and `assets/banner.svg` (wide). PNG/JPG/WebP work too.
3. Test without a camera: `npm run serve` → `http://localhost:8080/games/_kit/harness.html?game=space-dodge`.
   Test for real: open the store, pick the game, Play.
4. `npm run check-games && npm test`, commit, push → GitHub Pages publishes it. The store shows it automatically.

## config.json

| Field | Meaning |
|---|---|
| `id` | = folder name |
| `title`, `shortDescription`, `description` | `{ "en": "…", "ar": "…" }` |
| `howToPlay` | `{ "en": [steps], "ar": [steps] }` |
| `thumbnail`, `banner` | paths inside the game folder |
| `accent` | colour used for glows |
| `category`, `tags` | one main category + more categories it appears in (`config/categories.json`) |
| `tracking` | `hand` · `upper-body` · `full-body` (decides which model is loaded) |
| `capabilities` | optional `["hands","pose"]` |
| `players` | `{ "min": 1, "max": 1 | 2 }` |
| `requirements` | `{ "camera": true, "distanceMeters": 2, "webgl": true, "space": {en, ar} }` |
| `durationMinutes` | shown on the details page |
| `access` | `free` (public store can play it) or `premium` |
| `visibility`, `owners` | `private` + `["client-id"]` = an Enterprise client's own game |
| `version` | `1.0.0` — bump it when you publish; it busts the browser cache |
| `entry` | usually `scene.html` |
| `enabled` | `false` hides the game everywhere |
| `status` | `available` or `coming-soon` |
| `hud` | `"minimal"` = the platform shows only a small pause button (the game draws its own scoreboard) |
| `cameraPreview` | `"corners"` = the platform shows the player's camera view in the top corners (1P/2P) |

## manifest.json entry

`{ "id": "space-dodge", "enabled": true, "featured": false, "popularity": 50, "addedAt": "2026-12-20", "badge": {"en":"New","ar":"جديد"} }`
`featured` → home banner · `popularity` → "Popular" order · `addedAt` → "Recently added" · `enabled:false` → hidden.

## Rules

* Never access the camera or MediaPipe from a game — use MotionSDK.
* Do not touch `window.parent`; use the SDK.
* Work in mirrored screen space; test with 1 and (if supported) 2 players.
* Keep assets inside the game folder; relative paths only (GitHub Pages).
