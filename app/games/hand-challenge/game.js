/** Star Catcher — hand tracking: touch to catch, pinch golden stars, avoid meteors. */
import { MotionSDK, boot, setupCanvas, runLoop, handPointers, drawHandCursor, Particles, Floaters, RoundTimer, Banner, ScoreBoard, PLAYER_COLORS, label, rand, dist, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const timer = new RoundTimer(60);
const board = new ScoreBoard();
let items = []; let spawn = 0; let combos = [0, 0]; let best = 0; let running = false; let pointers = [];

function spawnItem() {
  const r = Math.random();
  const kind = r < 0.12 ? 'gold' : r < 0.3 ? 'meteor' : 'star';
  const speed = rand(170, 260) + (60 - timer.left) * 3;
  items.push({ kind, x: rand(W() * 0.08, W() * 0.92), y: -40, vy: speed, vx: rand(-40, 40), r: kind === 'gold' ? 34 : kind === 'meteor' ? 32 : 28, rot: rand(0, 6), held: false });
}

function catchItem(it, bonus, player) {
  it.dead = true;
  const combo = ++combos[player]; best = Math.max(best, combo);
  const mult = 1 + Math.floor(combo / 5);
  const pts = (bonus ? 50 : 10) * mult;
  board.add(player, pts);
  MotionSDK.audio.sfx(bonus ? 'bonus' : 'catch');
  fx.burst(it.x, it.y, bonus ? '#FCD34D' : '#93C5FD', bonus ? 30 : 16);
  floaters.add(`+${pts}`, it.x, it.y, bonus ? '#FCD34D' : '#BFDBFE');
  if (combo % 5 === 0) banner.show(`${txt({ en: 'Combo', ar: 'سلسلة' })} ×${mult}`, '#5EEAD4');
}

boot(() => { running = true; });

runLoop((dt) => {
  if (!running) return;
  pointers = handPointers(W(), H());
  if (timer.update(dt)) { running = false; MotionSDK.audio.sfx('win'); board.end({ bestCombo: best }); return; }
  spawn -= dt;
  if (spawn <= 0) { spawnItem(); spawn = Math.max(0.28, 0.75 - (60 - timer.left) * 0.008); }
  for (const it of items) {
    it.y += it.vy * dt; it.x += it.vx * dt; it.rot += dt * 2;
    for (const p of pointers) {
      const touching = dist(p, it) < it.r + 26 || (p.palm && dist(p.palm, it) < it.r + 30);
      if (!touching) continue;
      if (it.dead) continue;
      if (it.kind === 'star') catchItem(it, false, p.player);
      else if (it.kind === 'gold') { if (p.pinch) catchItem(it, true, p.player); else it.held = true; }
      else if (it.kind === 'meteor') {
        it.dead = true; combos[p.player] = 0; board.add(p.player, -30); MotionSDK.audio.sfx('hit');
        fx.burst(it.x, it.y, '#F87171', 26, 320); floaters.add('-30', it.x, it.y, '#F87171');
      }
    }
    if (it.y > H() + 60) it.dead = true;
  }
  items = items.filter((i) => !i.dead);
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  env.draw(c, W(), H(), t);
  for (const it of items) drawItem(it);
  fx.draw(c); floaters.draw(c);
  for (const p of (running ? pointers : handPointers(W(), H()))) drawHandCursor(c, p, board.two ? PLAYER_COLORS[p.player] : '#60A5FA');
  if (running || MotionSDK.game.isStarted) {
    timer.draw(c, W() / 2, 48);
    board.draw(c, W(), H());
    if (!board.two && combos[0] >= 2) label(c, `${txt({ en: 'Combo', ar: 'سلسلة' })} ${combos[0]}`, W() / 2, 96, { size: 24, color: '#5EEAD4' });
  }
  banner.draw(c, W(), H());
});

function drawItem(it) {
  c.save(); c.translate(it.x, it.y); c.rotate(it.rot);
  if (it.kind === 'meteor') {
    c.rotate(-it.rot);
    const g = c.createLinearGradient(0, -110, 0, 0); g.addColorStop(0, 'rgba(251,146,60,0)'); g.addColorStop(1, 'rgba(251,146,60,.8)');
    c.fillStyle = g; c.beginPath(); c.moveTo(-18, 0); c.lineTo(0, -120); c.lineTo(18, 0); c.fill();
    c.fillStyle = '#7f1d1d'; c.shadowColor = '#f97316'; c.shadowBlur = 30;
    c.beginPath(); c.arc(0, 0, it.r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#b91c1c'; c.beginPath(); c.arc(-8, -6, it.r * 0.35, 0, Math.PI * 2); c.arc(10, 8, it.r * 0.25, 0, Math.PI * 2); c.fill();
  } else {
    const gold = it.kind === 'gold';
    c.shadowColor = gold ? '#FBBF24' : '#60A5FA'; c.shadowBlur = gold ? 40 : 24;
    c.fillStyle = gold ? '#FCD34D' : '#93C5FD';
    star(c, it.r, it.r * 0.45);
    if (gold && it.held) { c.rotate(-it.rot); c.shadowBlur = 0; label(c, 'PINCH', 0, it.r + 22, { size: 16, color: '#FCD34D' }); }
  }
  c.restore();
}

function star(c2, R, r) {
  c2.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2; const rr = i % 2 ? r : R; c2.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c2.closePath(); c2.fill();
}
