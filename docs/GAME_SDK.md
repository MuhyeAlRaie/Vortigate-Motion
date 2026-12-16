# MotionSDK — the game contract (protocol v1)

A game is a normal web page (`games/<id>/scene.html`) that imports **one** platform file:

```js
import MotionSDK from '../../sdk/motion-sdk.js';
```

The platform owns the camera, MediaPipe and all tracking. It runs the game in an isolated iframe and streams
landmarks to it. Games never get camera images.

## Lifecycle

```js
const info = await MotionSDK.ready();     // { game, lang, sound, session:{timeLimitSec}, players:{count,max}, capabilities }
MotionSDK.game.onStart(() => { … });      // after the platform's check + 3-2-1 countdown
MotionSDK.game.onPause(() => { … });      // platform pause menu open (fist / palm / crossed arms / Esc)
MotionSDK.game.onResume(() => { … });
MotionSDK.game.end({ score, players?, stats? });   // platform shows the result screen (best score, play again…)
MotionSDK.exit();                          // back to the store
```

While paused the platform stops sending frames. Restart = the platform reloads the iframe (no restart code needed).
The session time limit (demo / plan) is enforced by the platform.

## Tracking

```js
MotionSDK.hands.getLandmarks()   // [{ handedness:'Left'|'Right', score, player:0|1, landmarks:[21×{x,y,z}] }]
MotionSDK.hands.getPrimary()     // right hand if visible, else first hand, else null
MotionSDK.hands.getPointer()     // index fingertip {x,y} of the primary hand or null
MotionSDK.hands.getForPlayer(i)  // hands on the left (0) / right (1) side of the screen
MotionSDK.hands.onUpdate(fn)

MotionSDK.pose.getLandmarks()    // player 1: 33×{x,y,z,visibility} or null
MotionSDK.pose.getPlayers()      // [lm, lm?] sorted left → right on screen (max 2)
MotionSDK.pose.getJoint('leftWrist')
MotionSDK.pose.JOINTS            // nose, leftShoulder … rightAnkle (MediaPipe indices)
MotionSDK.pose.onUpdate(fn)

MotionSDK.tracking.status        // { hands, pose }: 'idle' | 'loading' | 'detected' | 'lost' | 'error'
MotionSDK.tracking.on('change', fn)
```

Coordinates: 0..1, screen space, **mirrored** (player moves right → x grows). `left*/right*` = the player's own side.

A game only receives what its `config.json` asks for: `tracking: "hand"` → hands; `"upper-body"`/`"full-body"` →
pose. Override with `"capabilities": ["hands", "pose"]` if a game needs both.

## Gestures

```js
MotionSDK.gestures.on('pinchStart' | 'pinch' | 'pinchEnd' | 'swipeLeft' | 'swipeRight' | 'palmHold' | '*', fn)
```
(`fistHold` is reserved by the platform for the pause menu.) Gesture events come from the primary hand. For
per-player pinch use the landmarks (`_kit/kit.js → handPointers()` does it).

## Players, score, audio

```js
MotionSDK.players.count            // 1 or 2 (chosen in the launcher; only if config players.max = 2)
MotionSDK.score.add(10); MotionSDK.score.set(n); MotionSDK.score.get();
MotionSDK.score.setPlayers([p1, p2]) // 2-player games
MotionSDK.audio.sfx('coin'|'hit'|'catch'|'bonus'|'tick'|'go'|'win'|'miss'); MotionSDK.audio.tone(freq, ms, type, vol)
MotionSDK.game.lang; MotionSDK.game.text({ en, ar })
```

## DEV mode

Opening `games/<id>/scene.html` directly runs the SDK in DEV mode (mouse = hand, hold button = pinch,
`?players=2`). For body games use the harness, which plays the game exactly like the platform with synthetic
players: `games/_kit/harness.html?game=<id>&players=2&lang=ar`.

## Messages (for reference)

`platform → game`: `init`, `start`, `frame {t, hands?, pose?}`, `gesture`, `tracking`, `pause`, `resume`, `lang`
`game → platform`: `ready`, `score {value, players?}`, `end {score, players?, stats}`, `request-pause`, `exit`, `error`
Every message is `{ ns:'vm', v:1, type, data }`, same origin only (`app/sdk/protocol.js`).
