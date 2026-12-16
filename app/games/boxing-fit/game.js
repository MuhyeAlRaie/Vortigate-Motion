/** Boxing Fit — punch the lit pads around your body with fast hand movements. */
import { MotionSDK, boot, setupCanvas, runLoop, drawSkeleton, poseToScreen, SpeedTracker, Particles, Floaters, Banner, RoundTimer, ScoreBoard, PLAYER_COLORS, label, rand, pick, dist, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const timer = new RoundTimer(60);
const speeds = new SpeedTracker();
const J = MotionSDK.pose.JOINTS;
// pad slots relative to the shoulders centre, in shoulder widths (mirror view)
const SLOTS = [[-1.6, -0.9], [1.6, -0.9], [-1.9, 0.1], [1.9, 0.1], [-0.9, -1.8], [0.9, -1.8], [0, -2.1]];
const board = new ScoreBoard();
let pads = []; let running = false; let streaks = [0, 0]; let hits = 0; let spawn = [0.6, 0.9];
const nP = () => (board.two ? 2 : 1);

function body(i = 0) {
  const lm = MotionSDK.pose.getPlayers()[i];
  if (!lm || (lm[J.leftShoulder].visibility ?? 1) < 0.5 || (lm[J.rightShoulder].visibility ?? 1) < 0.5) return null;
  const ls = poseToScreen(lm[J.leftShoulder], W(), H()); const rs = poseToScreen(lm[J.rightShoulder], W(), H());
  return { lm, mid: { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }, sw: Math.max(60, Math.hypot(ls.x - rs.x, ls.y - rs.y)) };
}

boot(() => { running = true; });

runLoop((dt, t) => {
  if (!running) return;
  if (timer.update(dt)) { running = false; MotionSDK.audio.sfx('win'); board.end({ hits, kcal: Math.round(hits * 0.4) }); return; }
  for (let i = 0; i < nP(); i++) {
    const b = body(i);
    spawn[i] -= dt;
    const mine = pads.filter((p) => p.owner === i);
    if (spawn[i] <= 0 && b && mine.length < 2) {
      let s; do { s = pick(SLOTS); } while (mine.some((p) => p.slot === s));
      pads.push({ owner: i, slot: s, life: 1.8 - Math.min(0.8, (60 - timer.left) * 0.012), age: 0, r: b.sw * 0.42 });
      spawn[i] = rand(0.35, 0.8);
    }
    for (const p of pads) if (p.owner === i && b) { p.x = b.mid.x + p.slot[0] * b.sw; p.y = b.mid.y + p.slot[1] * b.sw; p.r = b.sw * 0.42; }
    if (!b) continue;
    for (const [key, idx] of [[`L${i}`, J.leftWrist], [`R${i}`, J.rightWrist]]) {
      const w = b.lm[idx]; if ((w.visibility ?? 1) < 0.4) continue;
      const pt = poseToScreen(w, W(), H());
      const { speed } = speeds.update(key, pt, t);
      for (const p of pads) {
        if (p.owner !== i || p.hit || p.x == null || dist(pt, p) > p.r) continue;
        if (speed < b.sw * 4) continue; // a real punch, not a slow touch
        p.hit = true; hits += 1; streaks[i] += 1;
        const timing = 1 - p.age / p.life;
        const pts = Math.round(20 + timing * 30) + Math.min(50, streaks[i] * 2);
        board.add(i, pts); MotionSDK.audio.tone(140, 90, 'square', 0.2); MotionSDK.audio.tone(90, 120, 'sine', 0.25);
        fx.burst(p.x, p.y, '#fde047', 26, 420); floaters.add(`+${pts}`, p.x, p.y - p.r, '#FDE68A');
        if (streaks[i] % 10 === 0) banner.show(`${streaks[i]} ${txt({ en: 'streak!', ar: 'متتالية!' })}`, '#F87171', 1);
      }
    }
  }
  for (const p of pads) { p.age += dt; if (!p.hit && p.age > p.life) { p.miss = true; streaks[p.owner] = 0; MotionSDK.audio.sfx('miss'); } }
  pads = pads.filter((p) => !p.hit && !p.miss);
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  env.draw(c, W(), H(), t);
  let any = false;
  for (let i = 0; i < nP(); i++) { const b = body(i); if (b) { any = true; drawSkeleton(c, b.lm, (p) => poseToScreen(p, W(), H()), nP() === 2 ? PLAYER_COLORS[i] : '#38BDF8', Math.max(9, W() / 150)); } }
  if (!any) label(c, txt({ en: 'Step into view', ar: 'ادخل في مجال الكاميرا' }), W() / 2, H() / 2, { size: 38 });
  for (const p of pads) {
    if (p.x == null) continue;
    const k = 1 - p.age / p.life;
    c.save(); c.shadowColor = '#f43f5e'; c.shadowBlur = 30;
    c.fillStyle = '#dc2626'; c.beginPath(); c.arc(p.x, p.y, p.r * 0.8, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fef2f2'; c.beginPath(); c.arc(p.x, p.y, p.r * 0.35, 0, Math.PI * 2); c.fill();
    c.restore();
    c.strokeStyle = '#fde047'; c.lineWidth = 6; c.beginPath(); c.arc(p.x, p.y, p.r * (0.8 + k * 0.7), 0, Math.PI * 2); c.stroke();
  }
  fx.draw(c); floaters.draw(c);
  board.draw(c, W(), H());
  if (MotionSDK.game.isStarted) { timer.draw(c, W() / 2, board.two ? 100 : 48); label(c, `${hits} ${txt({ en: "hits", ar: "ضربة" })}  ·  ${Math.round(hits * 0.4)} kcal`, W() / 2, board.two ? 144 : 92, { size: 22, color: '#FECACA' }); }
  banner.draw(c, W(), H());
});
