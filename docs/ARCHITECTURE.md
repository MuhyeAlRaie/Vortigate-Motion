# Architecture

```
 Browser (Chrome / Edge, Windows)                                        GitHub Pages (static)
 ─────────────────────────────────                                        ─────────────────────
 app.js ── config ─► access-provider ── clients/<id>/client.json ◄────────  app/ folder
   │                   (license.js: plan, dates, login, games)
   ├─ store/*  (home · games · store · details · categories · search · library · subscription · settings)
   │
   ├─ gesture-controller ◄── gesture-recognizer ◄─┐
   │        │ (cursor, pinch, dwell, swipe, fist)  │
   │        ▼                                      │
   │   gesture-cursor (DOM)              motion-engine ── camera-manager (ONE camera, after a click)
   │                                         │   └─ vision.js (MediaPipe, lazy: hand and/or pose model)
   │                                         ├─ hand-tracking (mirror, smoothing, player side)
   │                                         └─ pose-tracking (mirror, smoothing, up to 2 players)
   │
   └─ game-loader (#/play/<id>) ── game-sdk (bridge) ══ postMessage ══► <iframe> games/<id>/scene.html
                                                                            └─ sdk/motion-sdk.js (MotionSDK)
```

## Principles

* **One camera, one Motion Engine.** Consumers register what they need (`nav` → hands, `game` → hands and/or pose,
  `players: 2`). Only those MediaPipe models are created; models are reused; the hand model used by gesture
  navigation is paused while a body-only game runs.
* **Games are isolated.** Each game runs in its own iframe and talks to the platform only through the protocol in
  `app/sdk/protocol.js`. A game can be added, updated or disabled without touching the platform.
* **Everything the store shows comes from data.** `games/manifest.json` + each `config.json`; the client file
  decides what a client sees and can play (`core/license.js → computeAccess`).
* **One access layer.** The platform never reads `client.json` directly; it asks `core/access-provider.js`. Today
  that is the static Doodle World model; a backend provider can replace it later without changing the store.
* **Privacy.** Frames are read by MediaPipe inside the page. Nothing is uploaded or stored; games never receive
  video, only landmarks. The optional corner camera views in some games are drawn by the platform, locally.

## Coordinates

All landmarks given to games are normalised 0..1 **screen space, mirrored** (like a mirror). Hand `handedness`
and pose indices (e.g. `leftWrist`) refer to the player's **own** left/right. With 2 players, `pose.players[0]`
is the person on the left of the screen and hands carry `player: 0 | 1` by screen side.

## Gestures (navigation)

| Gesture | Action |
|---|---|
| Index finger | moves the cursor (reach box from calibration, One-Euro smoothing) |
| Pinch (thumb + index) | select on release (no repeat while held; drag = scroll / move a carousel / slider) |
| Hold on a control (dwell) | select when the ring fills (configurable time, can be turned off) |
| Open hand, fast left/right | previous / next item in the carousel under the cursor |
| Fist held ~0.7 s | Back (in games: pause menu) |
| Open palm held still | configurable: pause/resume gestures · go Home · nothing |
| Cursor at the bottom/top edge | scroll the page |
| Body games: crossed arms | pause; the raised wrist is the cursor in the pause menu (dwell) |

Mouse and keyboard keep working everywhere (Esc / Backspace = back, arrows in carousels, P = pause in games).
