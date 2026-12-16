/** Goal Keeper — save penalty shots with your hands. */
import { MotionSDK, boot, setupCanvas, runLoop, drawSkeleton, poseToScreen, Particles, Floaters, Banner, label, rand, lerp, dist, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const J = MotionSDK.pose.JOINTS;
const SHOTS = 20;
let shot = null; let n = 0; let saves = 0; let wait = 1.2; let running = false;

function newShot() {
  const g = env.goal(W(), H());
  n += 1;
  const dur = Math.max(0.75, 1.6 - n * 0.04);
  shot = { t: 0, dur, sx: W() / 2 + rand(-60, 60), sy: H() * 0.9, tx: rand(g.x + 50, g.x + g.w - 50), ty: rand(g.y + 50, g.y + g.h - 40), curve: rand(-120, 120) };
  MotionSDK.audio.tone(180, 80, 'square', 0.15);
}
function hands() {
  const lm = MotionSDK.pose.getLandmarks(); if (!lm) return [];
  return [J.leftWrist, J.rightWrist].filter((i) => (lm[i].visibility ?? 1) > 0.4).map((i) => poseToScreen(lm[i], W(), H()));
}

boot(() => { running = true; });

runLoop((dt) => {
  if (!running) return;
  if (!shot) {
    wait -= dt;
    if (wait <= 0) { if (n >= SHOTS) { running = false; MotionSDK.audio.sfx('win'); MotionSDK.game.end({ score: MotionSDK.score.get(), stats: { saves, shots: SHOTS } }); return; } newShot(); }
  } else {
    shot.t += dt;
    const k = Math.min(1, shot.t / shot.dur);
    shot.x = lerp(shot.sx, shot.tx, k) + Math.sin(k * Math.PI) * shot.curve;
    shot.y = lerp(shot.sy, shot.ty, k);
    shot.r = lerp(70, 26, k);
    if (k > 0.72) {
      for (const hpos of hands()) {
        if (dist(hpos, shot) < shot.r + 55) {
          saves += 1; const pts = 100 + n * 5;
          MotionSDK.score.add(pts); MotionSDK.audio.sfx('bonus');
          fx.burst(shot.x, shot.y, '#fff', 30, 400); floaters.add(`+${pts}`, shot.x, shot.y - 40, '#BBF7D0');
          banner.show(txt({ en: 'SAVE!', ar: 'تصدّي!' }), '#4ADE80', 0.9);
          shot = null; wait = 1.1; break;
        }
      }
    }
    if (shot && k >= 1) {
      MotionSDK.audio.sfx('miss'); banner.show(txt({ en: 'GOAL…', ar: 'هدف…' }), '#FCA5A5', 0.9);
      fx.burst(shot.x, shot.y, '#f8fafc', 14, 200);
      shot = null; wait = 1.2;
    }
  }
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  env.draw(c, W(), H(), t);
  const lm = MotionSDK.pose.getLandmarks();
  if (lm) {
    drawSkeleton(c, lm, (p) => poseToScreen(p, W(), H()), '#FACC15', Math.max(9, W() / 150));
    for (const hpos of hands()) { c.fillStyle = 'rgba(250,204,21,.35)'; c.beginPath(); c.arc(hpos.x, hpos.y, 55, 0, Math.PI * 2); c.fill(); c.fillStyle = '#facc15'; c.beginPath(); c.arc(hpos.x, hpos.y, 30, 0, Math.PI * 2); c.fill(); }
  } else label(c, txt({ en: 'Step into view', ar: 'ادخل في مجال الكاميرا' }), W() / 2, H() / 2, { size: 38 });
  if (shot) {
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(shot.x, shot.y + shot.r * 1.1, shot.r, shot.r * 0.3, 0, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(shot.x, shot.y); c.rotate(shot.t * 10);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, shot.r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * shot.r * 0.6, Math.sin(a) * shot.r * 0.6, shot.r * 0.22, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); c.arc(0, 0, shot.r * 0.25, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  fx.draw(c); floaters.draw(c);
  if (MotionSDK.game.isStarted) label(c, `${txt({ en: 'Shot', ar: 'تسديدة' })} ${Math.min(n, SHOTS)}/${SHOTS} · ${txt({ en: 'Saves', ar: 'صدّات' })} ${saves}`, W() / 2, H() * 0.95, { size: 26 });
  banner.draw(c, W(), H());
});
