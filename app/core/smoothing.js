/**
 * One Euro filter (Casiez et al. 2012) — low jitter when still, low lag when moving fast.
 * Used for the hand cursor and for landmark smoothing.
 */
function alpha(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuro {
  constructor({ minCutoff = 1.2, beta = 0.02, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = null; this.dx = 0; this.t = null;
  }
  reset() { this.x = null; this.dx = 0; this.t = null; }
  filter(value, tMs) {
    if (this.x == null || this.t == null) { this.x = value; this.t = tMs; return value; }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000);
    this.t = tMs;
    const dxRaw = (value - this.x) / dt;
    const ad = alpha(this.dCutoff, dt);
    this.dx = ad * dxRaw + (1 - ad) * this.dx;
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    const a = alpha(cutoff, dt);
    this.x = a * value + (1 - a) * this.x;
    return this.x;
  }
}

/** 0 (no smoothing) … 1 (very smooth) → One Euro parameters for screen-space pixels. */
export function cursorFilterParams(smoothing = 0.5) {
  const s = Math.min(1, Math.max(0, smoothing));
  return { minCutoff: 3.0 - 2.6 * s, beta: 0.02 - 0.015 * s, dCutoff: 1 };
}

/** Smooths a whole landmark list (x/y/z) with one filter per coordinate. */
export class LandmarkSmoother {
  constructor(params = { minCutoff: 1.8, beta: 0.4 }) { this.params = params; this.filters = []; }
  reset() { this.filters = []; }
  apply(landmarks, tMs) {
    if (!landmarks) { this.reset(); return landmarks; }
    return landmarks.map((p, i) => {
      if (!this.filters[i]) this.filters[i] = [new OneEuro(this.params), new OneEuro(this.params), new OneEuro(this.params)];
      const [fx, fy, fz] = this.filters[i];
      return { ...p, x: fx.filter(p.x, tMs), y: fy.filter(p.y, tMs), z: fz.filter(p.z || 0, tMs) };
    });
  }
}
