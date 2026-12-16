/**
 * Vortigate Motion — platform ⇄ game message protocol (window.postMessage, same origin).
 * Version bump = breaking change for games. Documented in docs/GAME_SDK.md.
 */
export const PROTOCOL_VERSION = 1;
export const NS = 'vm';

/** platform → game */
export const TO_GAME = Object.freeze({
  INIT: 'init',          // { game, lang, sound, session:{timeLimitSec}, players:{count,max}, capabilities }
  START: 'start',        // the player is ready (after the countdown)
  FRAME: 'frame',        // { t, hands?, pose? }  only the capabilities the game asked for (pose.players = up to 2 bodies)
  GESTURE: 'gesture',    // { type: pinchStart|pinchEnd|swipeLeft|swipeRight|palmHold|fistHold, hand, x, y }
  TRACKING: 'tracking',  // { hands:'detected'|'lost'|…, pose:… }
  PAUSE: 'pause',
  RESUME: 'resume',
  LANG: 'lang',          // { lang }
});

/** game → platform */
export const TO_PLATFORM = Object.freeze({
  READY: 'ready',        // { protocol, version }
  SCORE: 'score',        // { value, players? }
  END: 'end',            // { score, players?, stats }
  PAUSE: 'request-pause',
  EXIT: 'exit',
  ERROR: 'error',        // { message }
});

export function msg(type, data = {}) { return { ns: NS, v: PROTOCOL_VERSION, type, data }; }
export function isMsg(m) { return !!m && m.ns === NS && typeof m.type === 'string'; }
