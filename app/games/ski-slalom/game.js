/** Snow Slalom — lean to steer between the gates. */
import { MotionSDK, boot, setupCanvas, runLoop, drawSkeleton, Particles, Floaters, Banner, RoundTimer, label, rand, clamp, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const timer = new RoundTimer(90);
const J = MotionSDK.pose.JOINTS;
let skier = { x: 0.5, vx: 0, lean: 0 }; let objs = []; let scroll = 0; let speed = 320; let next = 200; let running = false; let gates = 0; let slow = 0; let base = null; let calib = 1;

function leanAmount() {
  const lm = MotionSDK.pose.getLandmarks(); if (!lm) return null;
  const ls = lm[J.leftShoulder]; const rs = lm[J.rightShoulder]; const lh = lm[J.leftHip]; const rh = lm[J.rightHip];
  if ((ls.visibility ?? 1) < 0.5 || (rs.visibility ?? 1) < 0.5) return null;
  const sw = Math.abs(ls.x - rs.x) || 0.15;
  const tilt = (ls.y - rs.y) / sw; // mirror view: lean to your right → right shoulder lower
  const shift = (((ls.x + rs.x) / 2) - ((lh.x + rh.x) / 2 || (ls.x + rs.x) / 2)) / sw;
  const pos = ((ls.x + rs.x) / 2);
  return { v: -tilt * 0.9 + shift * 0.8, pos, sw };
}

boot(() => { running = true; });

runLoop((dt) => {
  if (!running) return;
  if (timer.update(dt)) { running = false; MotionSDK.audio.sfx('win'); MotionSDK.game.end({ score: MotionSDK.score.get(), stats: { gates } }); return; }
  const l = leanAmount();
  if (calib > 0) { calib -= dt; if (l) base = base == null ? l.pos : base * 0.9 + l.pos * 0.1; return; }
  if (l) {
    const sidestep = base != null ? (l.pos - base) / l.sw : 0;
    skier.lean = clamp(l.v + sidestep * 0.6, -1.2, 1.2);
  }
  skier.vx = skier.lean * 0.9;
  skier.x = clamp(skier.x + skier.vx * dt, 0.05, 0.95);
  slow = Math.max(0, slow - dt);
  speed = Math.min(700, speed + dt * 6) * (slow > 0 ? 0.985 : 1);
  const dy = speed * dt * (slow > 0 ? 0.5 : 1);
  scroll += dy;
  next -= dy;
  if (next <= 0) {
    if (Math.random() < 0.7) { const gx = rand(0.2, 0.8); objs.push({ type: 'gate', x: gx, w: rand(0.16, 0.22), y: H() + 40, color: Math.random() < 0.5 ? '#ef4444' : '#2563eb' }); }
    else objs.push({ type: 'tree', x: rand(0.1, 0.9), y: H() + 40 });
    if (Math.random() < 0.5) objs.push({ type: 'flake', x: rand(0.1, 0.9), y: H() + 160 });
    next = rand(200, 320);
  }
  const sy = H() * 0.3; const sx = skier.x * W();
  for (const o of objs) {
    o.y -= dy;
    if (!o.done && o.y < sy + 10 && o.y > sy - 30) {
      if (o.type === 'gate') {
        o.done = true;
        const inside = Math.abs(skier.x - o.x) < o.w / 2;
        if (inside) { gates += 1; MotionSDK.score.add(50); MotionSDK.audio.sfx('coin'); floaters.add('+50', sx, sy - 40, '#1d4ed8'); fx.burst(sx, sy, '#93c5fd', 14); }
        else { MotionSDK.audio.sfx('miss'); floaters.add(txt({ en: 'missed gate', ar: 'فاتتك البوابة' }), o.x * W(), o.y, '#64748b', 22); }
      } else if (o.type === 'tree' && Math.abs(o.x * W() - sx) < 50) {
        o.done = true; slow = 1.2; speed *= 0.6; MotionSDK.audio.sfx('hit'); fx.burst(sx, sy, '#fff', 30, 300); banner.show(txt({ en: 'Oops!', ar: 'أوه!' }), '#334155', 0.8);
      } else if (o.type === 'flake' && Math.abs(o.x * W() - sx) < 50) {
        o.done = true; o.gone = true; MotionSDK.score.add(10); MotionSDK.audio.tone(1200, 60, 'triangle', 0.08); floaters.add('+10', sx, sy - 40, '#0ea5e9');
      }
    }
  }
  objs = objs.filter((o) => o.y > -80 && !o.gone);
  if (Math.floor(scroll / 400) > Math.floor((scroll - dy) / 400)) MotionSDK.score.add(1);
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  env.draw(c, W(), H(), t, scroll);
  for (const o of objs) {
    const x = o.x * W();
    if (o.type === 'gate') {
      for (const s of [-1, 1]) { const fx2 = x + (s * o.w * W()) / 2; c.strokeStyle = '#334155'; c.lineWidth = 4; c.beginPath(); c.moveTo(fx2, o.y + 30); c.lineTo(fx2, o.y - 30); c.stroke(); c.fillStyle = o.color; c.beginPath(); c.moveTo(fx2, o.y - 30); c.lineTo(fx2 + 30 * -s, o.y - 20); c.lineTo(fx2, o.y - 10); c.fill(); }
    } else if (o.type === 'tree') {
      c.fillStyle = '#78350f'; c.fillRect(x - 6, o.y + 10, 12, 22);
      c.fillStyle = '#166534'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 40 + k * 8, o.y + 14 - k * 22); c.lineTo(x, o.y - 40 - k * 22); c.lineTo(x + 40 - k * 8, o.y + 14 - k * 22); c.fill(); }
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 12, o.y - 60); c.lineTo(x, o.y - 84); c.lineTo(x + 12, o.y - 60); c.fill();
    } else { label(c, '❄', x, o.y, { size: 40, color: '#38bdf8', stroke: false }); }
  }
  // skier
  const sx = skier.x * W(); const sy = H() * 0.3;
  c.save(); c.translate(sx, sy); c.rotate(skier.lean * 0.35);
  c.strokeStyle = '#1f2937'; c.lineWidth = 6; c.lineCap = 'round';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 12, -38); c.lineTo(s * 12, 40); c.stroke(); }
  c.fillStyle = '#dc2626'; c.beginPath(); c.roundRect(-18, -20, 36, 34, 10); c.fill();
  c.fillStyle = '#fde68a'; c.beginPath(); c.arc(0, -30, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2563eb'; c.beginPath(); c.arc(0, -36, 13, Math.PI, 0); c.fill();
  c.strokeStyle = '#64748b'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 18, -8); c.lineTo(s * 34, 30); c.stroke(); }
  c.restore();
  // mini view of the player
  const lm = MotionSDK.pose.getLandmarks();
  const bw = 170; const bh = 128; const bx = W() - bw - 20; const by = H() - bh - 20;
  c.fillStyle = 'rgba(15,23,42,.55)'; c.fillRect(bx, by, bw, bh);
  if (lm) drawSkeleton(c, lm, (p) => ({ x: bx + p.x * bw, y: by + p.y * bh }), '#38bdf8', 4);
  c.fillStyle = '#0ea5e9'; c.fillRect(bx, by - 12, bw / 2 + (skier.lean / 1.2) * (bw / 2), 6);
  fx.draw(c); floaters.draw(c);
  if (MotionSDK.game.isStarted) { timer.draw(c, W() / 2, 48); label(c, `${txt({ en: 'Gates', ar: 'بوابات' })}: ${gates}`, W() / 2, 92, { size: 24, color: '#0f172a', stroke: false }); }
  if (calib > 0 && running) label(c, txt({ en: 'Stand straight…', ar: 'قف مستقيماً…' }), W() / 2, H() * 0.6, { size: 40, color: '#0f172a', stroke: false });
  banner.draw(c, W(), H());
});
