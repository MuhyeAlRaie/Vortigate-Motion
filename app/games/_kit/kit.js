/**
 * Optional helper kit for Canvas games (drawing, loop, particles). It contains NO tracking code:
 * tracking always comes from MotionSDK. A game may use it or not — copy it into the game folder
 * if the game must be 100% self-contained.
 */
import MotionSDK from '../../sdk/motion-sdk.js';

export { MotionSDK };
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => a + (b - a) * t;
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const txt = (o) => MotionSDK.game.text(o);

/** Full-window canvas with devicePixelRatio. W()/H() are CSS pixels. */
export function setupCanvas(id = 'game') {
  const canvas = document.getElementById(id) || Object.assign(document.createElement('canvas'), { id });
  if (!canvas.isConnected) document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let w = 0; let h = 0;
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  addEventListener('resize', resize); resize();
  return { canvas, ctx, W: () => w, H: () => h };
}

/**
 * Normalised tracking point (0..1, camera space) → screen pixels. A margin stretches the central part
 * of the camera image to the whole screen so players can reach the edges comfortably.
 */
export function toScreen(p, W, H, margin = 0.12) {
  if (!p) return null;
  return { x: clamp((p.x - margin) / (1 - 2 * margin), 0, 1) * W, y: clamp((p.y - margin * 0.8) / (1 - 1.6 * margin), 0, 1) * H };
}

/** All visible hand pointers (index fingertips) in screen pixels, with pinch state. */
export function handPointers(W, H) {
  return MotionSDK.hands.getLandmarks().map((h) => {
    const lm = h.landmarks;
    const size = Math.max(1e-4, Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y));
    const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / size < 0.35;
    const tip = toScreen(lm[8], W, H);
    const palm = toScreen({ x: (lm[0].x + lm[9].x) / 2, y: (lm[0].y + lm[9].y) / 2 }, W, H);
    return { hand: `${h.player ?? 0}${h.handedness}`, handedness: h.handedness, player: h.player ?? 0, x: tip.x, y: tip.y, palm, pinch };
  });
}

/** Game loop: update() runs only while the round is started and not paused. */
export function runLoop(update, render) {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (MotionSDK.game.isStarted && !MotionSDK.game.isPaused) update(dt, now / 1000);
    render(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export class Particles {
  constructor() { this.list = []; }
  burst(x, y, color, n = 16, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2; const s = rand(speed * 0.3, speed);
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: rand(0.4, 0.9), max: 0.9, r: rand(2, 6), color });
    }
  }
  update(dt) {
    for (const p of this.list) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(c) {
    for (const p of this.list) { c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill(); }
    c.globalAlpha = 1;
  }
}

export class Floaters {
  constructor() { this.list = []; }
  add(text, x, y, color = '#fff', size = 34) { this.list.push({ text, x, y, color, size, life: 1 }); }
  update(dt) { for (const f of this.list) { f.life -= dt * 1.2; f.y -= 70 * dt; } this.list = this.list.filter((f) => f.life > 0); }
  draw(c) {
    for (const f of this.list) {
      c.globalAlpha = Math.max(0, f.life); c.font = `900 ${f.size}px system-ui, "Segoe UI", Tahoma, sans-serif`;
      c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(f.text, f.x, f.y); c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
  }
}

export function drawHandCursor(c, p, color = '#17A49C') {
  c.save();
  c.lineWidth = 5; c.strokeStyle = '#fff'; c.fillStyle = p.pinch ? color : 'rgba(255,255,255,.25)';
  c.shadowColor = color; c.shadowBlur = 20;
  c.beginPath(); c.arc(p.x, p.y, p.pinch ? 16 : 22, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
}

const LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
/** Neon avatar from pose landmarks. map(p) → screen point. */
export function drawSkeleton(c, lm, map, color = '#06B6D4', width = 10) {
  if (!lm) return;
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = color; c.lineWidth = width; c.shadowColor = color; c.shadowBlur = 24;
  for (const [a, b] of LINKS) {
    if ((lm[a].visibility ?? 1) < 0.4 || (lm[b].visibility ?? 1) < 0.4) continue;
    const p = map(lm[a]); const q = map(lm[b]);
    c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
  }
  const head = map(lm[0]); const sw = Math.hypot(map(lm[11]).x - map(lm[12]).x, map(lm[11]).y - map(lm[12]).y);
  c.fillStyle = color; c.beginPath(); c.arc(head.x, head.y, Math.max(16, sw * 0.32), 0, Math.PI * 2); c.fill();
  for (const i of [15, 16]) { if ((lm[i].visibility ?? 1) < 0.4) continue; const p = map(lm[i]); c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, width * 1.3, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

export function label(c, text, x, y, { size = 32, color = '#fff', align = 'center', weight = 900, stroke = true } = {}) {
  c.font = `${weight} ${size}px system-ui, "Segoe UI", Tahoma, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  if (stroke) { c.lineWidth = Math.max(4, size / 6); c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(text, x, y); }
  c.fillStyle = color; c.fillText(text, x, y);
}

/** Round timer drawn by the game (the platform HUD only shows session limits). */
export class RoundTimer {
  constructor(seconds) { this.total = seconds; this.left = seconds; this.lastTick = Math.ceil(seconds); }
  update(dt) {
    this.left = Math.max(0, this.left - dt);
    const s = Math.ceil(this.left);
    if (s !== this.lastTick && s <= 5 && s > 0) MotionSDK.audio.sfx('tick');
    this.lastTick = s;
    return this.left <= 0;
  }
  draw(c, x, y) {
    const s = Math.ceil(this.left);
    label(c, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, x, y, { size: 38, color: s <= 10 ? '#FCA5A5' : '#fff' });
  }
}

/** Standard start: wait for the platform, then call start() once the countdown ends. */
export async function boot(start) {
  await MotionSDK.ready();
  MotionSDK.audio.unlock();
  MotionSDK.game.onStart(() => { MotionSDK.audio.sfx('go'); start(); });
}

/** Big centred message for a moment (combo, level…). */
export class Banner {
  constructor() { this.text = ''; this.t = 0; this.color = '#fff'; }
  show(text, color = '#fff', time = 1.4) { this.text = text; this.t = time; this.color = color; }
  update(dt) { this.t = Math.max(0, this.t - dt); }
  draw(c, W, H) { if (this.t <= 0) return; c.globalAlpha = Math.min(1, this.t * 2); label(c, this.text, W / 2, H * 0.3, { size: Math.min(90, W / 12), color: this.color }); c.globalAlpha = 1; }
}

/** Pose landmark → screen (whole camera image stretched to the screen, mirror view). */
export const poseToScreen = (p, W, H) => ({ x: p.x * W, y: p.y * H });

/** Tracks positions of named points and returns their speed in px/s. */
export class SpeedTracker {
  constructor() { this.prev = new Map(); }
  update(key, p, t) {
    const q = this.prev.get(key);
    this.prev.set(key, { ...p, t });
    if (!q || t - q.t <= 0 || t - q.t > 0.2) return { speed: 0, from: p };
    return { speed: Math.hypot(p.x - q.x, p.y - q.y) / (t - q.t), from: { x: q.x, y: q.y } };
  }
}

/** Distance from point p to segment a–b. */
export function segDist(p, a, b) {
  const dx = b.x - a.x; const dy = b.y - a.y; const l2 = dx * dx + dy * dy;
  const tt = l2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + tt * dx), p.y - (a.y + tt * dy));
}

/** 1–2 player score keeping. With 2 players the screen is split: player 1 = left, player 2 = right. */
export class ScoreBoard {
  constructor() { this.s = [0, 0]; }
  get two() { return MotionSDK.players.count === 2; }
  add(player, pts) {
    if (!this.two) { this.s[0] += pts; MotionSDK.score.add(pts); return; }
    this.s[player] += pts;
    MotionSDK.score.setPlayers(this.s);
  }
  end(stats = null) { MotionSDK.game.end(this.two ? { score: this.s[0] + this.s[1], players: [...this.s], stats } : { score: MotionSDK.score.get(), stats }); }
  draw(c, W, H) {
    if (!this.two) return;
    c.save(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.setLineDash([14, 12]); c.lineWidth = 3;
    c.beginPath(); c.moveTo(W / 2, 110); c.lineTo(W / 2, H); c.stroke(); c.restore();
    label(c, `P1  ${this.s[0]}`, W * 0.22, 48, { size: 34, color: '#5EEAD4' });
    label(c, `P2  ${this.s[1]}`, W * 0.78, 48, { size: 34, color: '#FDBA74' });
  }
}
export const PLAYER_COLORS = ['#22D3EE', '#FB923C'];
