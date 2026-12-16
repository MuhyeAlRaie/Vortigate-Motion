/** Bubble Letters — pop the bubble with the target letter or number. */
import { MotionSDK, boot, setupCanvas, runLoop, handPointers, drawHandCursor, Particles, Floaters, Banner, RoundTimer, label, rand, pick, dist, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const timer = new RoundTimer(75);
const SETS = {
  en: ['ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), '123456789'.split('')],
  ar: ['أ ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي'.split(' '), '١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩'.split(' ')],
};
const COLORS = ['#f472b6', '#a78bfa', '#60a5fa', '#34d399', '#fbbf24', '#fb923c'];
let bubbles = []; let target = ''; let pool = []; let correct = 0; let spawn = 0; let running = false;

function newTarget() {
  const lang = MotionSDK.game.lang === 'ar' ? 'ar' : 'en';
  pool = Math.random() < 0.65 ? SETS[lang][0] : SETS[lang][1];
  let n; do { n = pick(pool); } while (n === target);
  target = n; correct = 0;
  banner.show(`${txt({ en: 'Find', ar: 'ابحث عن' })} ${target}`, '#fff', 1.5);
  MotionSDK.audio.tone(700, 120, 'triangle', 0.12);
}
function spawnBubble() {
  const isTarget = Math.random() < 0.38;
  let s; if (isTarget) s = target; else do { s = pick(pool); } while (s === target);
  bubbles.push({ s, x: rand(W() * 0.1, W() * 0.9), y: H() + 60, r: rand(46, 62), vy: rand(70, 120), wob: rand(0, 6), color: pick(COLORS) });
}

boot(() => { running = true; newTarget(); });

runLoop((dt, t) => {
  if (!running) return;
  if (timer.update(dt)) { running = false; MotionSDK.audio.sfx('win'); MotionSDK.game.end({ score: MotionSDK.score.get() }); return; }
  spawn -= dt; if (spawn <= 0) { spawnBubble(); spawn = rand(0.55, 0.95); }
  const ptrs = handPointers(W(), H());
  for (const b of bubbles) {
    b.y -= b.vy * dt; b.x += Math.sin(t * 2 + b.wob) * 20 * dt;
    if (b.shake) b.shake = Math.max(0, b.shake - dt);
    for (const p of ptrs) {
      if (b.popped || dist(p, b) > b.r + 16) continue;
      if (b.s === target) {
        b.popped = true; correct += 1; MotionSDK.score.add(20); MotionSDK.audio.sfx('catch');
        fx.burst(b.x, b.y, b.color, 24); floaters.add('+20', b.x, b.y, '#fff');
        if (correct >= 3) { MotionSDK.score.add(30); MotionSDK.audio.sfx('bonus'); banner.show(txt({ en: 'Super! +30', ar: 'رائع! 30+' }), '#FDE047', 1); setTimeout(newTarget, 900); correct = -99; }
      } else if (!b.shake) {
        b.shake = 0.5; MotionSDK.score.add(-5); MotionSDK.audio.sfx('miss'); floaters.add('-5', b.x, b.y, '#FCA5A5', 26);
      }
    }
  }
  bubbles = bubbles.filter((b) => !b.popped && b.y > -80);
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  env.draw(c, W(), H(), t);
  for (const b of bubbles) {
    const x = b.x + (b.shake ? Math.sin(b.shake * 60) * 8 : 0);
    const g = c.createRadialGradient(x - b.r * 0.3, b.y - b.r * 0.3, 4, x, b.y, b.r);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.25, `${b.color}aa`); g.addColorStop(1, `${b.color}55`);
    c.fillStyle = g; c.beginPath(); c.arc(x, b.y, b.r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.stroke();
    label(c, b.s, x, b.y + 2, { size: b.r * 0.95, color: '#fff' });
  }
  for (const p of handPointers(W(), H())) drawHandCursor(c, p, '#22D3EE');
  fx.draw(c); floaters.draw(c);
  if (running && target) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(W() / 2 - 150, 74, 300, 110, 24); c.fill();
    label(c, txt({ en: 'Pop', ar: 'افقع' }), W() / 2, 100, { size: 22, color: '#a5f3fc' });
    label(c, target, W() / 2, 148, { size: 64, color: '#FDE047' });
  }
  if (MotionSDK.game.isStarted) timer.draw(c, W() / 2, 40);
  banner.draw(c, W(), H());
});
