/** Fruit Blade — slice flying fruit with fast fingertip swipes. */
import { MotionSDK, boot, setupCanvas, runLoop, handPointers, Particles, Floaters, Banner, RoundTimer, SpeedTracker, ScoreBoard, segDist, label, rand, pick, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const timer = new RoundTimer(60);
const speeds = new SpeedTracker();
const board = new ScoreBoard();
const FRUITS = [
  { name: 'watermelon', r: 44, skin: '#15803d', flesh: '#ef4444', pts: 10 },
  { name: 'orange', r: 32, skin: '#f97316', flesh: '#fdba74', pts: 10 },
  { name: 'apple', r: 30, skin: '#dc2626', flesh: '#fef3c7', pts: 10 },
  { name: 'kiwi', r: 28, skin: '#854d0e', flesh: '#84cc16', pts: 15 },
  { name: 'pineapple', r: 38, skin: '#eab308', flesh: '#fef08a', pts: 15 },
];
let items = []; let halves = []; let trails = { Left: [], Right: [] }; let spawn = 0.5; let running = false; let sliceCombo = [{ n: 0, t: 0 }, { n: 0, t: 0 }];

function launch() {
  const bomb = Math.random() < 0.16;
  const f = bomb ? { name: 'bomb', r: 30 } : pick(FRUITS);
  const x = rand(W() * 0.15, W() * 0.85);
  items.push({ ...f, bomb, x, y: H() + 50, vx: (W() / 2 - x) * rand(0.2, 0.5) + rand(-60, 60), vy: -rand(H() * 1.05, H() * 1.35), rot: 0, vr: rand(-4, 4) });
}

boot(() => { running = true; });

runLoop((dt, t) => {
  if (!running) return;
  if (timer.update(dt)) { running = false; MotionSDK.audio.sfx('win'); board.end(); return; }
  spawn -= dt;
  if (spawn <= 0) { const n = Math.random() < 0.3 ? 3 : Math.random() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) launch(); spawn = rand(0.7, 1.3); }
  const g = H() * 1.1;
  for (const it of items) { it.vy += g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt; }
  for (const h of halves) { h.vy += g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; }

  for (const p of handPointers(W(), H())) {
    const { speed, from } = speeds.update(p.hand, p, t);
    const tr = trails[p.hand] || (trails[p.hand] = []);
    tr.push({ x: p.x, y: p.y, life: 0.25 });
    if (speed < 900) continue;
    for (const it of items) {
      if (it.cut || segDist(it, from, p) > it.r + 10) continue;
      it.cut = true;
      if (it.bomb) {
        board.add(p.player, -50); MotionSDK.audio.sfx('hit'); fx.burst(it.x, it.y, '#fde68a', 40, 500); floaters.add('-50', it.x, it.y, '#F87171');
        banner.show(txt({ en: 'BOOM!', ar: 'بووم!' }), '#F87171', 0.8);
        continue;
      }
      board.add(p.player, it.pts); MotionSDK.audio.tone(rand(500, 800), 70, 'sawtooth', 0.06);
      fx.burst(it.x, it.y, it.flesh, 18, 300); floaters.add(`+${it.pts}`, it.x, it.y - 30, '#fff');
      const ang = Math.atan2(p.y - from.y, p.x - from.x);
      for (const s of [-1, 1]) halves.push({ ...it, side: s, ang, vx: it.vx + Math.cos(ang + s * Math.PI / 2) * 160, vy: it.vy * 0.3, vr: s * 5 });
      const sc = sliceCombo[p.player];
      if (t - sc.t < 0.35) sc.n += 1; else sc.n = 1;
      sc.t = t;
      if (sc.n === 3) { board.add(p.player, 30); MotionSDK.audio.sfx('bonus'); banner.show(`${txt({ en: 'Combo', ar: 'سلسلة' })} +30`, '#FDE047', 0.9); }
    }
  }
  items = items.filter((i) => !i.cut && i.y < H() + 120);
  halves = halves.filter((h) => h.y < H() + 120);
  for (const k of Object.keys(trails)) { for (const q of trails[k]) q.life -= dt; trails[k] = trails[k].filter((q) => q.life > 0); }
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, () => {
  env.draw(c, W(), H());
  for (const h of halves) drawHalf(h);
  for (const it of items) drawFruit(it);
  for (const tr of Object.values(trails)) {
    if (tr.length < 2) continue;
    c.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      c.strokeStyle = `rgba(255,255,255,${tr[i].life * 3})`; c.lineWidth = 3 + i * 0.8;
      c.beginPath(); c.moveTo(tr[i - 1].x, tr[i - 1].y); c.lineTo(tr[i].x, tr[i].y); c.stroke();
    }
  }
  if (!running) for (const p of handPointers(W(), H())) { c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, 10, 0, Math.PI * 2); c.fill(); }
  fx.draw(c); floaters.draw(c);
  if (MotionSDK.game.isStarted) { timer.draw(c, W() / 2, 48); board.draw(c, W(), H()); }
  banner.draw(c, W(), H());
});

function drawFruit(it) {
  c.save(); c.translate(it.x, it.y); c.rotate(it.rot);
  if (it.bomb) {
    c.fillStyle = '#111827'; c.beginPath(); c.arc(0, 0, it.r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ef4444'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, it.r - 6, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#a16207'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -it.r); c.quadraticCurveTo(10, -it.r - 16, 20, -it.r - 12); c.stroke();
    c.fillStyle = '#fde047'; c.beginPath(); c.arc(20, -it.r - 12, 5 + Math.random() * 3, 0, Math.PI * 2); c.fill();
    label(c, '✕', 0, 2, { size: 26, color: '#ef4444', stroke: false });
  } else {
    c.fillStyle = it.skin; c.beginPath(); c.arc(0, 0, it.r, 0, Math.PI * 2); c.fill();
    if (it.name === 'watermelon') { c.strokeStyle = '#166534'; c.lineWidth = 5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.ellipse(k * 12, 0, 4, it.r * 0.95, 0, 0, Math.PI * 2); c.stroke(); } }
    if (it.name === 'pineapple') { c.strokeStyle = '#a16207'; c.lineWidth = 2; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(k * 12 - 20, -it.r); c.lineTo(k * 12 + 20, it.r); c.stroke(); } c.fillStyle = '#15803d'; c.beginPath(); c.moveTo(-14, -it.r + 4); c.lineTo(0, -it.r - 26); c.lineTo(14, -it.r + 4); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-it.r * 0.35, -it.r * 0.4, it.r * 0.25, it.r * 0.15, -0.6, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

function drawHalf(h) {
  c.save(); c.translate(h.x, h.y); c.rotate(h.rot + h.ang);
  c.beginPath(); c.arc(0, 0, h.r, h.side > 0 ? 0 : Math.PI, h.side > 0 ? Math.PI : Math.PI * 2); c.closePath();
  c.fillStyle = h.skin; c.fill();
  c.beginPath(); c.arc(0, 0, h.r * 0.82, h.side > 0 ? 0 : Math.PI, h.side > 0 ? Math.PI : Math.PI * 2); c.closePath();
  c.fillStyle = h.flesh; c.fill();
  c.restore();
}
