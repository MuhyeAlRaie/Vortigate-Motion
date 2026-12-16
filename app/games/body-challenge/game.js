/** Move Match — full-body pose matching. */
import { MotionSDK, boot, setupCanvas, runLoop, drawSkeleton, Particles, Floaters, Banner, ScoreBoard, PLAYER_COLORS, label, txt, pick } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const J = MotionSDK.pose.JOINTS;
const vis = (p) => (p?.visibility ?? 1) > 0.5;

/** Each pose: name, check(lm, base) → bool, and a target stick figure (mirror view). */
const POSES = [
  { id: 'hands-up', name: { en: 'Hands up!', ar: 'ارفع يديك!' }, check: (l) => l[J.leftWrist].y < l[J.nose].y && l[J.rightWrist].y < l[J.nose].y,
    fig: { lw: [-0.35, -1.25], rw: [0.35, -1.25] } },
  { id: 't-pose', name: { en: 'T-pose', ar: 'وضعية T' }, check: (l, b) => tArms(l, b), fig: { lw: [-1, -0.75], rw: [1, -0.75] } },
  { id: 'left-up', name: { en: 'Left hand up', ar: 'ارفع اليد اليسرى' }, check: (l) => l[J.leftWrist].y < l[J.nose].y && l[J.rightWrist].y > l[J.rightShoulder].y,
    fig: { lw: [-0.35, -1.25], rw: [0.3, -0.1] } },
  { id: 'right-up', name: { en: 'Right hand up', ar: 'ارفع اليد اليمنى' }, check: (l) => l[J.rightWrist].y < l[J.nose].y && l[J.leftWrist].y > l[J.leftShoulder].y,
    fig: { lw: [-0.3, -0.1], rw: [0.35, -1.25] } },
  { id: 'squat', name: { en: 'Squat!', ar: 'قرفصاء!' }, check: (l, b) => b && hipY(l) > b.hipY + b.torso * 0.28, fig: { lw: [-0.5, -0.6], rw: [0.5, -0.6], squat: true } },
  { id: 'star', name: { en: 'Star jump!', ar: 'قفزة النجمة!' }, check: (l, b) => l[J.leftWrist].y < l[J.nose].y && l[J.rightWrist].y < l[J.nose].y && feetApart(l, b),
    fig: { lw: [-0.8, -1.2], rw: [0.8, -1.2], legs: 0.55 } },
  { id: 'head', name: { en: 'Hands on head', ar: 'يداك على رأسك' }, check: (l, b) => near(l[J.leftWrist], l[J.nose], b) && near(l[J.rightWrist], l[J.nose], b) && l[J.leftWrist].y < l[J.leftShoulder].y,
    fig: { lw: [-0.2, -1.0], rw: [0.2, -1.0] } },
  { id: 'lean-left', name: { en: 'Lean left', ar: 'مِل لليسار' }, check: (l, b) => lean(l, b) < -0.3, fig: { lw: [-0.6, -0.1], rw: [-0.1, -1.1], tilt: -0.3 } },
  { id: 'lean-right', name: { en: 'Lean right', ar: 'مِل لليمين' }, check: (l, b) => lean(l, b) > 0.3, fig: { lw: [0.1, -1.1], rw: [0.6, -0.1], tilt: 0.3 } },
];
const hipY = (l) => (l[J.leftHip].y + l[J.rightHip].y) / 2;
const sw = (l) => Math.abs(l[J.leftShoulder].x - l[J.rightShoulder].x) || 0.15;
const near = (a, b, base) => Math.hypot(a.x - b.x, a.y - b.y) < (base?.sw || 0.15) * 0.9;
const lean = (l, b) => (((l[J.leftShoulder].x + l[J.rightShoulder].x) / 2) - ((l[J.leftHip].x + l[J.rightHip].x) / 2)) / (b?.sw || sw(l));
const feetApart = (l, b) => vis(l[J.leftAnkle]) && vis(l[J.rightAnkle]) && Math.abs(l[J.leftAnkle].x - l[J.rightAnkle].x) > (b?.sw || sw(l)) * 1.6;
function tArms(l, b) {
  const s = b?.sw || sw(l);
  const ok = (w, sh) => Math.abs(w.y - sh.y) < s * 0.6 && Math.abs(w.x - sh.x) > s * 1.1;
  return ok(l[J.leftWrist], l[J.leftShoulder]) && ok(l[J.rightWrist], l[J.rightShoulder]);
}

const ROUND = 12; const WINDOW = 5; const HOLD = 0.7;
const board = new ScoreBoard();
let running = false; let calib = 1.2; let samples = [[], []]; let bases = [null, null];
let seq = []; let idx = -1; let tLeft = 0; let holds = [0, 0]; let done = [false, false]; let matched = 0; let lastId = '';
const nPlayers = () => (board.two ? 2 : 1);
const bodies = () => MotionSDK.pose.getPlayers().slice(0, nPlayers());

function nextPose() {
  idx += 1;
  if (idx >= ROUND) { running = false; MotionSDK.audio.sfx('win'); board.end({ matched }); return; }
  let p; do { p = pick(POSES); } while (p.id === lastId);
  lastId = p.id; seq[idx] = p; tLeft = WINDOW; holds = [0, 0]; done = [false, false];
  MotionSDK.audio.tone(660, 90, 'triangle', 0.1);
}

boot(() => { running = true; banner.show(txt({ en: 'Stand straight…', ar: 'قف مستقيماً…' }), '#fff', 1.2); });

const avatarArea = (i) => (nPlayers() === 2 ? { x0: i === 0 ? 0.02 : 0.52, w: 0.46 } : { x0: 0.38, w: 0.55 });
const mapFor = (i, w, h) => (p) => {
  const a = avatarArea(i);
  // in 2-player mode each player's half of the camera image fills their half of the screen
  const px = nPlayers() === 2 ? (i === 0 ? p.x * 2 : (p.x - 0.5) * 2) : p.x;
  return { x: w * a.x0 + Math.min(1, Math.max(0, px)) * w * a.w, y: h * 0.05 + p.y * h * 0.9 };
};

runLoop((dt) => {
  if (!running) return;
  const list = bodies();
  if (calib > 0) {
    list.forEach((lm, i) => { if (lm && vis(lm[J.leftHip])) samples[i].push({ hipY: hipY(lm), torso: Math.abs(hipY(lm) - (lm[J.leftShoulder].y + lm[J.rightShoulder].y) / 2), sw: sw(lm) }); });
    calib -= dt;
    if (calib <= 0) {
      bases = samples.map((ss) => (ss.length ? { hipY: ss.reduce((a, x) => a + x.hipY, 0) / ss.length, torso: ss.reduce((a, x) => a + x.torso, 0) / ss.length, sw: ss.reduce((a, x) => a + x.sw, 0) / ss.length } : null));
      nextPose();
    }
    return;
  }
  const pose = seq[idx]; if (!pose) return;
  tLeft -= dt;
  for (let i = 0; i < nPlayers(); i++) {
    if (done[i]) continue;
    const lm = list[i];
    const ok = lm && pose.check(lm, bases[i]);
    holds[i] = ok ? holds[i] + dt : Math.max(0, holds[i] - dt * 2);
    if (holds[i] >= HOLD) {
      done[i] = true; matched += 1;
      const first = !done[1 - i] || nPlayers() === 1;
      const pts = 100 + Math.round(tLeft * 20) + (nPlayers() === 2 && first ? 50 : 0);
      board.add(i, pts); MotionSDK.audio.sfx('bonus');
      const a = avatarArea(i); const x = W() * (a.x0 + a.w / 2);
      fx.burst(x, H() * 0.45, nPlayers() === 2 ? PLAYER_COLORS[i] : '#E879F9', 40, 420);
      floaters.add(`+${pts}`, x, H() * 0.3, '#F5D0FE', 48);
    }
  }
  if (done.slice(0, nPlayers()).every(Boolean)) {
    banner.show(pick([txt({ en: 'Perfect!', ar: 'ممتاز!' }), txt({ en: 'Great!', ar: 'رائع!' }), txt({ en: 'Nice!', ar: 'جميل!' })]), '#F0ABFC', 0.9);
    nextPose();
  } else if (tLeft <= 0) {
    MotionSDK.audio.sfx('miss'); banner.show(txt({ en: 'Time!', ar: 'انتهى الوقت!' }), '#FCA5A5', 0.9);
    nextPose();
  }
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  const w = W(); const h = H();
  env.draw(c, w, h, t);
  const list = bodies();
  for (let i = 0; i < nPlayers(); i++) {
    const lm = list[i];
    const col = done[i] ? '#4ADE80' : holds[i] > 0 ? '#F0ABFC' : (nPlayers() === 2 ? PLAYER_COLORS[i] : '#22D3EE');
    if (lm) drawSkeleton(c, lm, mapFor(i, w, h), col, Math.max(8, w / 140));
    else { const a = avatarArea(i); label(c, txt({ en: 'Step into view', ar: 'ادخل في مجال الكاميرا' }), w * (a.x0 + a.w / 2), h * 0.5, { size: 30 }); }
  }
  const pose = seq[idx];
  if (pose && running) {
    const two = nPlayers() === 2;
    const cx = two ? w * 0.5 : w * 0.19; const cy = two ? h * 0.3 : h * 0.52; const r = two ? Math.min(w * 0.08, h * 0.18) : Math.min(w * 0.15, h * 0.32);
    c.fillStyle = 'rgba(20,6,40,.75)'; c.beginPath(); c.roundRect(cx - r * 1.1, cy - r * 1.35, r * 2.2, r * 2.7, 28); c.fill();
    figure(pose.fig, cx, cy + r * 0.1, r * 0.75);
    label(c, txt(pose.name), cx, cy - r * 1.15, { size: Math.max(22, r * 0.2), color: '#F5D0FE' });
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(cx - r, cy + r * 1.15, r * 2, 12);
    c.fillStyle = tLeft < 1.5 ? '#F87171' : '#C084FC'; c.fillRect(cx - r, cy + r * 1.15, r * 2 * Math.max(0, tLeft / WINDOW), 12);
    for (let i = 0; i < nPlayers(); i++) {
      const a = avatarArea(i); const x = w * (a.x0 + a.w / 2);
      c.strokeStyle = done[i] ? '#4ADE80' : '#F0ABFC'; c.lineWidth = 10; c.beginPath(); c.arc(x, h * 0.12, 34, -Math.PI / 2, -Math.PI / 2 + (done[i] ? 1 : holds[i] / HOLD) * Math.PI * 2); c.stroke();
    }
    label(c, `${idx + 1} / ${ROUND}`, two ? w / 2 : w * 0.62, two ? h * 0.06 : h * 0.2, { size: 20 });
  }
  board.draw(c, w, h);
  fx.draw(c); floaters.draw(c); banner.draw(c, w, h);
});

/** Target stick figure. f.lw / f.rw = wrist offsets (× size) from the shoulders centre, mirror view. */
function figure(f, x, y, s) {
  c.save(); c.translate(x, y); c.rotate(f.tilt || 0);
  c.strokeStyle = '#F5D0FE'; c.fillStyle = '#F5D0FE'; c.lineWidth = s * 0.09; c.lineCap = 'round';
  const sh = -0.7; const hip = f.squat ? 0.05 : 0.1; const leg = f.legs || 0.2;
  const line = (a, b) => { c.beginPath(); c.moveTo(a[0] * s, a[1] * s); c.lineTo(b[0] * s, b[1] * s); c.stroke(); };
  c.beginPath(); c.arc(0, (sh - 0.32) * s, s * 0.17, 0, Math.PI * 2); c.fill();
  line([0, sh], [0, hip]);
  const ls = [-0.28, sh]; const rs = [0.28, sh];
  line(ls, rs);
  const elbow = (sp, w) => [(sp[0] + w[0]) / 2 + (w[1] < sp[1] ? 0 : 0), (sp[1] + w[1]) / 2];
  line(ls, elbow(ls, f.lw)); line(elbow(ls, f.lw), f.lw);
  line(rs, elbow(rs, f.rw)); line(elbow(rs, f.rw), f.rw);
  if (f.squat) { line([0, hip], [-0.35, hip + 0.3]); line([-0.35, hip + 0.3], [-0.3, hip + 0.7]); line([0, hip], [0.35, hip + 0.3]); line([0.35, hip + 0.3], [0.3, hip + 0.7]); }
  else { line([0, hip], [-leg, hip + 0.85]); line([0, hip], [leg, hip + 0.85]); }
  c.restore();
}
