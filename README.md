# Vortigate Motion

**Your body is the controller. · جسمك هو يد التحكم.**

Browser motion-gaming platform by **Vortigate**. Games are controlled with the hands and body through a normal
webcam (MediaPipe Hand + Pose Landmarker), the whole platform can be navigated with hand gestures, and every
client has its own branding, game library and subscription — using the **same client model as Doodle World**
(one `client.json` per client, no Supabase).

* Static site → **GitHub Pages** (`https://motion.vortigate.com/`). No server in production.
* HTML5 · CSS · JavaScript ES modules · Three.js · MediaPipe Tasks Vision · Canvas.
* Camera frames are processed **only in the browser** — never uploaded, recorded or stored.
* 1 or 2 players (local, same camera). No networking.

## Quick start

```bash
npm run serve                 # http://localhost:8080/            (public store)
                              # http://localhost:8080/?client=demo (public demo)
npm run admin                 # http://localhost:4180             (admin dashboard, local only)
npm test                      # unit tests (licence, gestures, games, clients, bowling scoring)
npm run check-clients         # subscription overview of every client
npm run check-games           # validate the game manifest + configs
```

Chrome or Edge, on `http://localhost` or HTTPS (the camera does not work on `file://`).

## What is where

| Path | What |
|---|---|
| `app/` | **Everything that is published** (GitHub Pages serves this folder). |
| `app/index.html`, `app/app.js` | Platform shell + boot (client → subscription → login → store). |
| `app/core/` | Platform engine: `license.js` + `access-provider.js` (clients & subscriptions), `camera-manager.js`, `vision.js`, `hand-tracking.js`, `pose-tracking.js`, `motion-engine.js`, `gesture-recognizer.js`, `gesture-controller.js`, `gesture-cursor.js`, `calibration.js`, `game-loader.js`, `game-sdk.js`, `game-manager.js`, `app-router.js`… |
| `app/store/` | Store screens: home, games catalogue, store, details, categories, search, library, subscription, settings, login/blocked gates. |
| `app/sdk/` | **Game SDK** (`motion-sdk.js`) + message protocol — the only platform code a game imports. |
| `app/games/` | `manifest.json` + one folder per game (`config.json`, `scene.html`, `game.js`, `environment.js`, `assets/`). `_kit/` = optional drawing helpers + test harness. |
| `app/clients/<id>/client.json` | One file per client (Doodle World model). `_template-*` = templates. |
| `app/config/` | `plans.json`, `product.config.json`, `gestures.config.json`, `vision.config.json`, `categories.json`. |
| `app/vendor/` | Three.js r170 + MediaPipe Tasks Vision 0.10.21 (WASM). Models are downloaded at deploy. |
| `admin/` | Local admin dashboard (`npm run admin`) — never published. |
| `tools/` | `new-client`, `hash-password`, `check-clients`, `new-game`, `check-games`, `serve`, `vendor-models`, art generator. |
| `docs/` | Guides (below). |

## Documentation

* [docs/00_PLAN_AR.md](docs/00_PLAN_AR.md) — الفهم والمعمارية (عربي)
* [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the platform works
* [docs/CUSTOMER_SYSTEM.md](docs/CUSTOMER_SYSTEM.md) — العملاء والخطط والديمو (عربي)
* [docs/SUBSCRIPTIONS.md](docs/SUBSCRIPTIONS.md) — plans, access rules, security limits
* [docs/ADMIN.md](docs/ADMIN.md) — لوحة الإدارة (عربي)
* [docs/GAME_SDK.md](docs/GAME_SDK.md) — the MotionSDK contract
* [docs/GAME_DEVELOPMENT.md](docs/GAME_DEVELOPMENT.md) — make and publish a new game
* [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — GitHub Pages + motion.vortigate.com (عربي)
* [docs/TESTING.md](docs/TESTING.md) — acceptance tests, what is tested, what needs a real device
