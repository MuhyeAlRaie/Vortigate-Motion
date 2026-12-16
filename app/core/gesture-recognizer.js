/**
 * Gesture recognizer — pure logic on 21 hand landmarks (screen space, 0..1). No DOM, unit-tested.
 *
 * Gestures
 *   pinchStart / pinchEnd   thumb tip ↔ index tip close (hysteresis → one click per pinch)
 *   swipeLeft / swipeRight  fast horizontal move of an OPEN hand
 *   palmHold                open palm held still (configurable: pause / home / none)
 *   fistHold                closed fist held (Back)
 */
export const LM = { wrist: 0, thumbTip: 4, thumbIp: 3, indexMcp: 5, indexPip: 6, indexTip: 8, middleMcp: 9, middlePip: 10, middleTip: 12, ringPip: 14, ringTip: 16, pinkyMcp: 17, pinkyPip: 18, pinkyTip: 20 };

const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function handSize(lm) { return Math.max(1e-4, d(lm[LM.wrist], lm[LM.middleMcp])); }
export function pinchRatio(lm) { return d(lm[LM.thumbTip], lm[LM.indexTip]) / handSize(lm); }

/** A finger is extended when its tip is clearly farther from the wrist than its PIP joint. */
export function fingerStates(lm) {
  const w = lm[LM.wrist];
  const ext = (tip, pip) => d(w, lm[tip]) > d(w, lm[pip]) * 1.15;
  const curled = (tip, pip) => d(w, lm[tip]) < d(w, lm[pip]) * 1.02;
  return {
    index: ext(LM.indexTip, LM.indexPip), middle: ext(LM.middleTip, LM.middlePip),
    ring: ext(LM.ringTip, LM.ringPip), pinky: ext(LM.pinkyTip, LM.pinkyPip),
    thumb: d(lm[LM.thumbTip], lm[LM.pinkyMcp]) > handSize(lm) * 1.1,
    curled: [curled(LM.indexTip, LM.indexPip), curled(LM.middleTip, LM.middlePip), curled(LM.ringTip, LM.ringPip), curled(LM.pinkyTip, LM.pinkyPip)],
  };
}

export function isOpenPalm(lm) {
  const f = fingerStates(lm);
  return f.index && f.middle && f.ring && f.pinky && f.thumb && pinchRatio(lm) > 0.7;
}

export function isFist(lm) {
  const f = fingerStates(lm);
  return f.curled.every(Boolean);
}

export function palmCenter(lm) {
  const ids = [LM.wrist, LM.indexMcp, LM.middleMcp, LM.pinkyMcp];
  return { x: ids.reduce((s, i) => s + lm[i].x, 0) / 4, y: ids.reduce((s, i) => s + lm[i].y, 0) / 4 };
}

export const DEFAULTS = {
  pinchEnter: 0.32, pinchExit: 0.48, pinchSensitivity: 0.5,
  swipeMinDistance: 0.22, swipeMaxMs: 450, swipeCooldownMs: 700,
  palmHoldMs: 900, fistHoldMs: 700, holdStillness: 0.06,
};

export class GestureRecognizer {
  constructor(opts = {}) { this.setOptions(opts); this.reset(); }

  setOptions(opts) {
    this.o = { ...DEFAULTS, ...this.o, ...opts };
    // sensitivity 0..1 → thresholds × 0.75..1.25 (higher sensitivity = easier pinch)
    const k = 0.75 + 0.5 * (this.o.pinchSensitivity ?? 0.5);
    this.enter = this.o.pinchEnter * k;
    this.exit = Math.max(this.enter + 0.08, this.o.pinchExit * k);
  }

  reset() {
    this.pinching = false;
    this.trail = [];
    this.lastSwipe = -Infinity;
    this.palm = null; this.palmFired = false;
    this.fist = null; this.fistFired = false;
  }

  /**
   * @param lm 21 landmarks or null (no hand)
   * @param t  time in ms
   * @returns { events: string[], state: {pinching, pinch, open, fist, palmProgress, fistProgress} }
   */
  update(lm, t) {
    const events = [];
    if (!lm) {
      if (this.pinching) events.push('pinchEnd');
      this.reset();
      return { events, state: { pinching: false, pinch: 1, open: false, fist: false, palmProgress: 0, fistProgress: 0 } };
    }
    const pr = pinchRatio(lm);
    if (!this.pinching && pr < this.enter) { this.pinching = true; events.push('pinchStart'); }
    else if (this.pinching && pr > this.exit) { this.pinching = false; events.push('pinchEnd'); }

    const open = isOpenPalm(lm);
    const fist = !open && isFist(lm);
    const c = palmCenter(lm);

    // Swipe: open hand travelling horizontally fast.
    this.trail.push({ x: c.x, y: c.y, t, open });
    while (this.trail.length && t - this.trail[0].t > this.o.swipeMaxMs) this.trail.shift();
    if (open && !this.pinching && t - this.lastSwipe > this.o.swipeCooldownMs && this.trail.length >= 3) {
      const first = this.trail.find((p) => p.open) || this.trail[0];
      const dx = c.x - first.x; const dy = c.y - first.y;
      if (Math.abs(dx) > this.o.swipeMinDistance && Math.abs(dy) < Math.abs(dx) * 0.6) {
        events.push(dx > 0 ? 'swipeRight' : 'swipeLeft');
        this.lastSwipe = t;
        this.trail = [];
        this.palm = null; // a swipe is not a palm hold
      }
    }

    // Holds (palm / fist) need the hand to stay roughly still.
    const hold = (key, active, ms, evt) => {
      const firedKey = `${key}Fired`;
      if (!active) { this[key] = null; this[firedKey] = false; return 0; }
      if (!this[key] || Math.hypot(c.x - this[key].x, c.y - this[key].y) > this.o.holdStillness) {
        this[key] = { x: c.x, y: c.y, t };
      }
      const p = Math.min(1, (t - this[key].t) / ms);
      if (p >= 1 && !this[firedKey]) { this[firedKey] = true; events.push(evt); }
      return this[firedKey] ? 0 : p;
    };
    const palmProgress = hold('palm', open && !this.pinching, this.o.palmHoldMs, 'palmHold');
    const fistProgress = hold('fist', fist, this.o.fistHoldMs, 'fistHold');

    return { events, state: { pinching: this.pinching, pinch: pr, open, fist, palmProgress, fistProgress } };
  }
}

/** Map the index fingertip into the screen using the calibrated reach box. */
export function mapToScreen(p, reach, w, h) {
  const nx = (p.x - reach.minX) / Math.max(0.05, reach.maxX - reach.minX);
  const ny = (p.y - reach.minY) / Math.max(0.05, reach.maxY - reach.minY);
  return { x: Math.min(1, Math.max(0, nx)) * w, y: Math.min(1, Math.max(0, ny)) * h };
}

/** Reach box from calibration samples (with a small margin so edges are easy to reach). */
export function reachFromSamples(samples, margin = 0.04) {
  if (!samples.length) return null;
  const xs = samples.map((s) => s.x); const ys = samples.map((s) => s.y);
  let minX = Math.min(...xs) + margin; let maxX = Math.max(...xs) - margin;
  let minY = Math.min(...ys) + margin; let maxY = Math.max(...ys) - margin;
  if (maxX - minX < 0.2) { const c = (minX + maxX) / 2; minX = c - 0.1; maxX = c + 0.1; }
  if (maxY - minY < 0.15) { const c = (minY + maxY) / 2; minY = c - 0.075; maxY = c + 0.075; }
  const r = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  return { minX: r(minX), maxX: r(maxX), minY: r(minY), maxY: r(maxY) };
}
