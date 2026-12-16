/**
 * MotionSDK — the ONLY thing a game imports from the platform.
 *
 *   import MotionSDK from '../../sdk/motion-sdk.js';
 *   await MotionSDK.ready();                       // platform sent init
 *   MotionSDK.game.onStart(() => loop());          // after the countdown
 *   const hand = MotionSDK.hands.getPrimary();     // { handedness, landmarks:[21×{x,y,z}] } | null
 *   const body = MotionSDK.pose.getLandmarks();    // [33×{x,y,z,visibility}] | null
 *   MotionSDK.gestures.on('pinchStart', fn);
 *   MotionSDK.score.add(10);  MotionSDK.game.end({ score });
 *
 * The game never touches the camera or MediaPipe: the platform runs ONE shared Motion Engine and
 * streams landmarks here. Coordinates are 0..1 in screen space, already mirrored (like a mirror).
 *
 * Opened directly (not inside the platform) the SDK runs in DEV mode: the mouse acts as a hand
 * (move = index fingertip, hold the button = pinch). Pose games show a hint instead.
 */
import { TO_GAME, TO_PLATFORM, msg, isMsg, PROTOCOL_VERSION } from './protocol.js';

const POSE = {
  nose: 0, leftEye: 2, rightEye: 5, leftEar: 7, rightEar: 8,
  leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14, leftWrist: 15, rightWrist: 16,
  leftHip: 23, rightHip: 24, leftKnee: 25, rightKnee: 26, leftAnkle: 27, rightAnkle: 28,
};
const HAND = { wrist: 0, thumbTip: 4, indexMcp: 5, indexTip: 8, middleMcp: 9, middleTip: 12, ringTip: 16, pinkyTip: 20 };

const host = window.parent !== window ? window.parent : null;
const dev = !host;
const listeners = new Map();
const emitLocal = (name, data) => { for (const fn of listeners.get(name) || []) { try { fn(data); } catch (e) { console.error(e); } } };
const onLocal = (name, fn) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); return () => listeners.get(name)?.delete(fn); };
const send = (type, data) => { if (host) host.postMessage(msg(type, data), location.origin); };

const state = {
  info: null, started: false, paused: false, score: 0, ended: false, playerScores: null,
  hands: [], pose: null, frameT: 0,
  tracking: { hands: 'idle', pose: 'idle' },
};
let readyResolve;
const readyPromise = new Promise((r) => { readyResolve = r; });

window.addEventListener('message', (e) => {
  if (e.source !== host || !isMsg(e.data)) return;
  const { type, data } = e.data;
  switch (type) {
    case TO_GAME.INIT: state.info = data; readyResolve(data); emitLocal('init', data); break;
    case TO_GAME.START: state.started = true; state.paused = false; emitLocal('start'); break;
    case TO_GAME.FRAME:
      state.frameT = data.t;
      if (data.hands) { state.hands = data.hands; emitLocal('hands', data.hands); }
      if ('pose' in data) { state.pose = data.pose; emitLocal('pose', data.pose); }
      emitLocal('frame', data);
      break;
    case TO_GAME.GESTURE: emitLocal(`gesture:${data.type}`, data); emitLocal('gesture', data); break;
    case TO_GAME.TRACKING: state.tracking = data; emitLocal('tracking', data); break;
    case TO_GAME.PAUSE: if (!state.paused) { state.paused = true; emitLocal('pause'); } break;
    case TO_GAME.RESUME: if (state.paused) { state.paused = false; emitLocal('resume'); } break;
    case TO_GAME.LANG: if (state.info) state.info.lang = data.lang; emitLocal('lang', data.lang); break;
    default: break;
  }
});

/* ---------- audio: a tiny synth so games need no sound files ---------- */
let actx = null;
function ctx() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } }
  if (actx?.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function tone(freq = 440, ms = 120, type = 'sine', vol = 0.15, when = 0) {
  if (state.info && state.info.sound === false) return;
  const a = ctx(); if (!a) return;
  const t0 = a.currentTime + when;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + ms / 1000 + 0.02);
}
const SFX = {
  coin: () => { tone(880, 90, 'square', 0.08); tone(1320, 140, 'square', 0.08, 0.07); },
  hit: () => { tone(160, 220, 'sawtooth', 0.15); },
  catch: () => { tone(660, 80, 'triangle', 0.15); tone(990, 120, 'triangle', 0.12, 0.06); },
  bonus: () => { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 110, 'triangle', 0.12, i * 0.07)); },
  tick: () => tone(1000, 40, 'square', 0.05),
  go: () => { tone(523, 120, 'triangle', 0.15); tone(784, 220, 'triangle', 0.15, 0.12); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 180, 'triangle', 0.14, i * 0.12)); },
  miss: () => { tone(300, 120, 'sine', 0.1); tone(220, 180, 'sine', 0.1, 0.1); },
};

/* ---------- DEV mode (game opened directly) ---------- */
function startDevMode() {
  const info = { dev: true, game: { id: location.pathname.split('/').slice(-2)[0] }, lang: document.documentElement.lang || 'en', sound: true, session: { timeLimitSec: null }, players: { count: Number(new URLSearchParams(location.search).get('players')) === 2 ? 2 : 1, max: 2 } };
  state.info = info;
  let mouse = null; let down = false;
  const fakeHand = () => {
    if (!mouse) return [];
    const { x, y } = mouse;
    const lm = Array.from({ length: 21 }, () => ({ x, y: y + 0.12, z: 0 }));
    lm[HAND.wrist] = { x, y: y + 0.18, z: 0 }; lm[HAND.indexMcp] = { x: x - 0.02, y: y + 0.08, z: 0 }; lm[HAND.middleMcp] = { x, y: y + 0.08, z: 0 };
    lm[HAND.indexTip] = { x, y, z: 0 };
    lm[HAND.thumbTip] = down ? { x: x + 0.005, y: y + 0.005, z: 0 } : { x: x + 0.07, y: y + 0.06, z: 0 };
    return [{ handedness: 'Right', score: 1, landmarks: lm }];
  };
  addEventListener('pointermove', (e) => { mouse = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; });
  addEventListener('pointerdown', () => { down = true; emitLocal('gesture:pinchStart', { type: 'pinchStart', ...mouse }); emitLocal('gesture', { type: 'pinchStart' }); });
  addEventListener('pointerup', () => { down = false; emitLocal('gesture:pinchEnd', { type: 'pinchEnd', ...mouse }); });
  addEventListener('keydown', (e) => { if (e.key === 'p') MotionSDK.game.pause(); });
  const loop = () => {
    state.hands = fakeHand(); state.frameT = performance.now();
    emitLocal('hands', state.hands); emitLocal('frame', { t: state.frameT, hands: state.hands, pose: null });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  state.tracking = { hands: 'detected', pose: 'idle' };
  const badge = document.createElement('div');
  badge.textContent = 'DEV MODE — mouse = hand (hold button = pinch). Open from the platform for camera tracking.';
  Object.assign(badge.style, { position: 'fixed', left: '8px', bottom: '8px', padding: '6px 10px', background: '#000a', color: '#fff', font: '12px system-ui', borderRadius: '6px', zIndex: 99999, pointerEvents: 'none' });
  addEventListener('DOMContentLoaded', () => document.body.appendChild(badge));
  if (document.body) document.body.appendChild(badge);
  readyResolve(info);
  setTimeout(() => { state.started = true; emitLocal('start'); }, 300);
}

const MotionSDK = {
  version: PROTOCOL_VERSION,
  dev,

  /** Resolves with { game, lang, sound, session, players, capabilities } once the platform has initialised the game. */
  ready() {
    if (!this._announced) {
      this._announced = true;
      if (dev) startDevMode(); else send(TO_PLATFORM.READY, { protocol: PROTOCOL_VERSION });
    }
    return readyPromise;
  },
  get info() { return state.info; },

  camera: {
    /** The camera belongs to the platform; games only learn whether tracking is running. */
    get active() { return dev || state.tracking.hands !== 'idle' || state.tracking.pose !== 'idle'; },
  },

  hands: {
    LANDMARKS: HAND,
    /** [{ handedness:'Left'|'Right', score, landmarks:[21×{x,y,z}] }] — screen space 0..1, mirrored. */
    getLandmarks() { return state.hands; },
    /** The right hand if visible, otherwise the first hand, otherwise null. */
    getPrimary() { return state.hands.find((h) => h.handedness === 'Right') || state.hands[0] || null; },
    /** Hands of one player (0 = left side of the screen, 1 = right side) in 2-player mode. */
    getForPlayer(i) { return state.hands.filter((h) => (h.player ?? 0) === i); },
    /** Index fingertip of the primary hand {x,y} or null. */
    getPointer() { const h = MotionSDK.hands.getPrimary(); return h ? h.landmarks[HAND.indexTip] : null; },
    onUpdate(fn) { return onLocal('hands', fn); },
  },

  pose: {
    JOINTS: POSE,
    /** 33 landmarks {x,y,z,visibility} (indices in JOINTS = the player's own left/right) or null. */
    getLandmarks() { return state.pose?.landmarks || null; },
    getJoint(name) { const lm = state.pose?.landmarks; return lm ? lm[POSE[name]] : null; },
    /** One landmark list per visible player, sorted left → right on screen (player 1 = left). Max 2. */
    getPlayers() { return state.pose?.players || (state.pose?.landmarks ? [state.pose.landmarks] : []); },
    onUpdate(fn) { return onLocal('pose', (p) => fn(p?.landmarks || null)); },
  },

  gestures: {
    /** name: pinchStart | pinchEnd | pinch (= pinchStart) | swipeLeft | swipeRight | palmHold | fistHold | * */
    on(name, fn) {
      const n = name === 'pinch' ? 'pinchStart' : name;
      return n === '*' ? onLocal('gesture', fn) : onLocal(`gesture:${n}`, fn);
    },
    off(name, fn) { listeners.get(`gesture:${name}`)?.delete(fn); },
  },

  tracking: {
    /** { hands, pose }: 'idle' | 'loading' | 'detected' | 'lost' | 'error' */
    get status() { return state.tracking; },
    on(name, fn) { return onLocal(name === 'change' ? 'tracking' : name, fn); },
  },

  players: {
    /** 1 or 2 — chosen by the player in the launcher (only games with players.max = 2 get 2). */
    get count() { return state.info?.players?.count ?? 1; },
    get max() { return state.info?.players?.max ?? 1; },
  },

  audio: {
    tone,
    sfx(name) { SFX[name]?.(); },
    unlock() { ctx(); },
  },

  score: {
    get() { return state.score; },
    set(v) { state.score = Math.round(Number(v) || 0); send(TO_PLATFORM.SCORE, { value: state.score }); emitLocal('score', state.score); return state.score; },
    add(n = 1) { return MotionSDK.score.set(state.score + n); },
    reset() { return MotionSDK.score.set(0); },
    /** 2-player games: report each player's score, e.g. setPlayers([120, 90]). The total is the sum. */
    setPlayers(arr) {
      state.playerScores = arr.map((v) => Math.round(Number(v) || 0));
      state.score = state.playerScores.reduce((a, b) => a + b, 0);
      send(TO_PLATFORM.SCORE, { value: state.score, players: state.playerScores });
      return state.playerScores;
    },
  },

  session: {
    /** Time limit of this session in seconds (demo / plan) or null. The platform enforces it. */
    get timeLimitSec() { return state.info?.session?.timeLimitSec ?? null; },
  },

  game: {
    get isStarted() { return state.started; },
    get isPaused() { return state.paused; },
    get lang() { return state.info?.lang || 'en'; },
    /** Pick the current language from { en, ar }. */
    text(obj) { if (typeof obj === 'string') return obj; const l = MotionSDK.game.lang; return obj?.[l] ?? obj?.en ?? ''; },
    onStart(fn) { if (state.started) setTimeout(fn, 0); return onLocal('start', fn); },
    onPause(fn) { return onLocal('pause', fn); },
    onResume(fn) { return onLocal('resume', fn); },
    onLang(fn) { return onLocal('lang', fn); },
    /** Ask the platform to show its pause menu. */
    pause() { if (dev) { state.paused = !state.paused; emitLocal(state.paused ? 'pause' : 'resume'); } else send(TO_PLATFORM.PAUSE, {}); },
    /** The round is over: the platform shows the result screen (score, best, play again, exit). */
    end(result = {}) {
      if (state.ended) return;
      state.ended = true;
      const score = result.score ?? state.score;
      const players = result.players || state.playerScores || null;
      if (dev) { alert(`Game over — score ${score}${players ? ` (${players.join(' / ')})` : ''}`); return; }
      send(TO_PLATFORM.END, { score, players, stats: result.stats || null });
    },
    exit() { MotionSDK.exit(); },
    error(message) { send(TO_PLATFORM.ERROR, { message: String(message) }); },
  },

  /** Leave the game and return to the store. */
  exit() { if (dev) history.back(); else send(TO_PLATFORM.EXIT, {}); },
};

export default MotionSDK;
export { MotionSDK, POSE, HAND };
