/**
 * Motion Engine — one camera, one loop, only the models that someone currently needs.
 *
 *   motionEngine.require('nav',  { hands: true })   // gesture navigation
 *   motionEngine.require('game', { pose: true })    // a pose game
 *   motionEngine.release('game')
 *
 * Emits (core/events.js):
 *   motion:frame   { t, hands:[…], pose:{landmarks, players:[…]}|null }
 *   motion:status  { hands:'idle'|'loading'|'detected'|'lost'|'error', pose:…, fps, inferMs }
 */
import { emit } from './events.js';
import { config } from './config.js';
import { settings } from './settings.js';
import { startCamera, cameraStatus, cameraVideo } from './camera-manager.js';
import { getLandmarker, setPlayers } from './vision.js';
import { processHands } from './hand-tracking.js';
import { processPose } from './pose-tracking.js';

class MotionEngine {
  constructor() {
    this.consumers = new Map();
    this.state = { hands: 'idle', pose: 'idle' };
    this.errors = {};
    this.last = { t: 0, hands: [], pose: null };
    this.lastSeen = { hands: 0, pose: 0 };
    this.running = false;
    this.lastVideoTime = -1;
    this.lastTs = 0;
    this.frames = 0; this.fpsT = performance.now(); this.fps = 0; this.inferMs = 0;
    this.minInterval = 0; this.lastRun = 0; this.toggle = false;
  }

  needs() {
    const n = { hands: false, pose: false, players: 1 };
    for (const c of this.consumers.values()) { n.hands ||= !!c.hands; n.pose ||= !!c.pose; n.players = Math.max(n.players, c.players || 1); }
    return n;
  }

  /** Register a consumer; starts the camera (must be called from a user action the first time) and loads models. */
  async require(id, caps) {
    this.consumers.set(id, caps);
    const vc = config().vision;
    if (cameraStatus().status !== 'on') await startCamera({ ...vc.camera, deviceId: settings().cameraId || null });
    const n = this.needs();
    const loads = [];
    if (n.hands) loads.push(this.load('hand', 'hands'));
    if (n.pose) loads.push(this.load('pose', 'pose'));
    await Promise.all(loads);
    if (n.hands) await setPlayers('hand', n.players);
    if (n.pose) await setPlayers('pose', n.players);
    this.start();
  }

  async load(kind, key) {
    if (this.state[key] === 'detected' || this.state[key] === 'lost') return;
    this.setState(key, 'loading');
    try {
      await getLandmarker(kind);
      this.setState(key, 'lost');
    } catch (err) {
      this.errors[key] = err?.message || String(err);
      this.setState(key, 'error');
      throw err;
    }
  }

  release(id) {
    this.consumers.delete(id);
    const n = this.needs();
    if (!n.hands) this.setState('hands', 'idle');
    if (!n.pose) this.setState('pose', 'idle');
    if (!n.hands && !n.pose) this.running = false;
    setPlayers('hand', n.players).catch(() => {});
    setPlayers('pose', n.players).catch(() => {});
  }

  has(id) { return this.consumers.has(id); }

  setState(key, value) {
    if (this.state[key] === value) return;
    this.state[key] = value;
    this.emitStatus();
  }

  emitStatus() {
    emit('motion:status', { ...this.state, fps: this.fps, inferMs: this.inferMs, errors: { ...this.errors } });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.gen = (this.gen || 0) + 1;
    const gen = this.gen;
    const video = cameraVideo();
    const step = () => {
      if (!this.running || gen !== this.gen) return;
      if (!this.busy) {
        this.busy = true;
        this.tick().catch((err) => console.error('[motion]', err)).finally(() => { this.busy = false; });
      }
      if (video?.requestVideoFrameCallback) video.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    };
    if (video?.requestVideoFrameCallback) video.requestVideoFrameCallback(step); else requestAnimationFrame(step);
  }

  async tick() {
    const video = cameraVideo();
    if (!video || video.readyState < 2 || cameraStatus().status !== 'on') return;
    if (video.currentTime === this.lastVideoTime) return;
    const now = performance.now();
    if (now - this.lastRun < this.minInterval) return;
    this.lastVideoTime = video.currentTime;
    this.lastRun = now;
    const ts = Math.max(this.lastTs + 1, Math.round(now));
    this.lastTs = ts;

    const n = this.needs();
    const handL = n.hands ? (await getLandmarker('hand').catch(() => null)) : null;
    const poseL = n.pose ? (await getLandmarker('pose').catch(() => null)) : null;
    const opts = { mirror: settings().mirror !== false, players: n.players };
    const t0 = performance.now();
    // Both models on a slow device: alternate frames.
    const both = handL && poseL;
    const slow = this.inferMs > 40;
    let hands = this.last.hands;
    let pose = this.last.pose;
    if (handL && (!both || !slow || this.toggle)) {
      hands = processHands(handL.task.detectForVideo(video, ts), ts, opts);
      if (hands.length) this.lastSeen.hands = ts;
    } else if (!handL) hands = [];
    if (poseL && (!both || !slow || !this.toggle)) {
      pose = processPose(poseL.task.detectForVideo(video, ts), ts, opts);
      if (pose) this.lastSeen.pose = ts;
    } else if (!poseL) pose = null;
    this.toggle = !this.toggle;
    const dt = performance.now() - t0;
    this.inferMs = this.inferMs ? this.inferMs * 0.9 + dt * 0.1 : dt;

    const lostMs = config().vision.trackingLostMs || 900;
    if (handL) this.setState('hands', ts - this.lastSeen.hands < lostMs ? 'detected' : 'lost');
    if (poseL) this.setState('pose', ts - this.lastSeen.pose < lostMs ? 'detected' : 'lost');

    // Adaptive frame rate on slow devices (Settings → Performance).
    const perf = settings().performance;
    this.minInterval = perf === 'battery' ? 66 : perf === 'quality' ? 0 : (this.inferMs > 55 ? 66 : this.inferMs > 35 ? 40 : 0);

    this.frames += 1;
    if (now - this.fpsT > 1000) { this.fps = Math.round((this.frames * 1000) / (now - this.fpsT)); this.frames = 0; this.fpsT = now; this.emitStatus(); }

    this.last = { t: ts, hands, pose };
    emit('motion:frame', this.last);
  }

  snapshot() { return this.last; }
}

export const motionEngine = new MotionEngine();
