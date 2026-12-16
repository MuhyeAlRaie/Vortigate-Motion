# Testing

## Automated (`npm test`) — 21 tests

* Licence: client id resolution, dates (end day included), expired / not started / suspended, trusted clock,
  public / demo / paid / enterprise access rules, login required.
* Gestures: pinch hysteresis (one click per pinch), open palm, fist, fist hold fires once, swipe, reach mapping,
  One-Euro smoothing.
* Games: manifest + every config + files exist, no unlisted folders, every client file valid and only lists existing
  games, bilingual search, bowling scoring (300 game, all spares, open frames).

`npm run check-clients` and `npm run check-games` also run in the deploy workflow.

## Browser tests done during development (Chrome headless)

Store pages in Arabic and English, demo, login (wrong password / right password), remembered client, expired,
suspended, unknown client, school client sees only its 5 games, admin API (create, update, invalid dates rejected,
archive). Every game was run through `games/_kit/harness.html` with synthetic 1- and 2-player tracking: they load,
receive frames, report scores (2-player scores per player) and draw without errors.

## Acceptance checklist (needs the real camera — Chrome/Edge on a Windows laptop)

| # | Scenario | How |
|---|---|---|
| 1 | Public website opens without login | `https://motion.vortigate.com/` |
| 2 | Browse games without login | Games / Store / Categories / Search |
| 3 | Start a public demo game | `/?client=demo` → Star Catcher → Play |
| 4 | Navigate with hand gestures | camera chip → Enable → calibrate → point + pinch, swipe a carousel, fist = back |
| 5 | Open an active client | `/?client=uno` (test password in the delivery message — change it) |
| 6 | Client branding | UNO logo + orange accent + welcome text |
| 7 | Only authorised games | `/?client=school01` → 5 games |
| 8 | Premium blocked | public → Strike Bowling → "Unlock with a plan" |
| 9 | Expired detected | `/?client=test-expired` |
| 10 | Suspended detected | `/?client=test-suspended` |
| 11 | Change enabled games in admin | `npm run admin` → school01 → games → save → publish → reload |
| 12 | Change expiry date | admin → uno → end date in the past → publish → "Subscription expired" |

## Needs real-device testing (cannot be tested without a camera)

* Feel of the hand cursor (smoothing, reach, pinch thresholds) in different light — tune in Settings / Calibration.
* Swipe and fist reliability for different hand sizes.
* Body games at 2–2.5 m with a laptop webcam vs an external webcam; full-body framing.
* Bowling swing detection (arm down by the hip → forward/up) for children and adults.
* 2-player mode: two people side by side in one camera view.
* Performance on low-end laptops (Settings → Performance → Light, Pose model Lite).
* First load of the MediaPipe models (~8 MB hand, ~6 MB pose lite) on slow internet.
