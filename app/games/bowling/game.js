/**
 * Strike Bowling — upper-body tracking, 1 or 2 players playing AT THE SAME TIME (split screen).
 * Player 1 = left side of the camera / screen (RoboX, red), player 2 = right side (Bruno, blue).
 * Aim: step left/right. Bowl: bowling arm down by the hip, then swing it forward/up past the shoulder.
 * The character's arm follows the player's real arm.
 */
import { MotionSDK, boot, label, Banner, clamp, rand, txt } from '../_kit/kit.js';
import { createEnvironment, LANE, LANE_X } from './environment.js';
import { makeRobot, makeBear } from './characters.js';
import { frameScores as scoreFrames } from './scoring.js';

const env = createEnvironment(document.getElementById('three'));
const { THREE, scene, cameras } = env;
const hud = document.getElementById('hud'); const hc = hud.getContext('2d');
const fitHud = () => { const d = Math.min(2, devicePixelRatio || 1); hud.width = innerWidth * d; hud.height = innerHeight * d; hud.style.width = `${innerWidth}px`; hud.style.height = `${innerHeight}px`; hc.setTransform(d, 0, 0, d, 0, 0); };
addEventListener('resize', fitHud); fitHud();
const J = MotionSDK.pose.JOINTS;
const FRAMES = 5;
const frameScores = (rs) => scoreFrames(rs, FRAMES);
const NAMES = [{ en: 'RoboX', ar: 'روبوكس' }, { en: 'Bruno', ar: 'برونو' }];
const COLORS = [{ main: '#e11d48', dark: '#9f1239' }, { main: '#2563eb', dark: '#1e3a8a' }];

/* ---------- shared meshes ---------- */
const pinGeo = new THREE.LatheGeometry([[0, 0], [0.048, 0], [0.088, 0.05], [0.096, 0.12], [0.072, 0.2], [0.04, 0.26], [0.048, 0.31], [0.056, 0.34], [0.032, 0.38], [0, 0.385]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
const pinMat = new THREE.MeshStandardMaterial({ color: '#fafafa', roughness: 0.25 });
const stripeMat = new THREE.MeshStandardMaterial({ color: '#dc2626' });
const ballGeo = new THREE.SphereGeometry(0.108, 32, 24);
const SPOTS = [];
for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) SPOTS.push({ x: (k - row / 2) * 0.305, z: -LANE.length + 0.9 - row * 0.264 });

/* ---------- swing detector (pure) ---------- */
function detectSwing(sw, b, t) {
  // the bowling arm is chosen when it goes down by the hip, then followed through the whole swing
  if (sw.phase !== 'low') sw.arm = b.wrists[0].y > b.wrists[1].y ? 0 : 1;
  const w = b.wrists[sw.arm];
  b.armWrist = w;
  if ((w.visibility ?? 1) < 0.3) return null;
  const rel = (w.y - b.sy) / b.torso; // 0 = shoulder line, 1 = hip line
  if (sw.lastY != null && t > sw.lastT) sw.vy = sw.vy * 0.5 + (((sw.lastY - w.y) / b.torso) / (t - sw.lastT)) * 0.5;
  sw.lastY = w.y; sw.lastT = t;
  if (rel > 0.85) { if (sw.phase !== 'low') { sw.phase = 'low'; sw.hx = w.x; } sw.lowT = t; return null; }
  if (sw.phase === 'low' && rel < 0.05 && t - sw.lowT < 1.4) {
    sw.phase = 'idle';
    return { power: clamp((sw.vy - 1.5) / 5, 0.15, 1), curve: clamp(((w.x - sw.hx) / b.sw) * 0.8, -1, 1) };
  }
  return null;
}

/* ---------- one bowler ---------- */
class Bowler {
  constructor(idx) {
    this.idx = idx; this.lx = LANE_X[idx];
    this.char = idx === 0 ? makeRobot() : makeBear();
    this.char.rotation.y = Math.PI; // back to the camera
    this.char.scale.setScalar(0.82);
    scene.add(this.char);
    this.ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: idx === 0 ? '#2563eb' : '#7c3aed', metalness: 0.35, roughness: 0.12, emissive: idx === 0 ? '#0b2a6b' : '#2e1065' }));
    this.ball.castShadow = true; scene.add(this.ball);
    this.pins = SPOTS.map((p) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(pinGeo, pinMat); body.castShadow = true; g.add(body);
      for (const y of [0.245, 0.285]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.016, 16), stripeMat); s.position.y = y; g.add(s); }
      scene.add(g);
      return { g, home: { x: this.lx + p.x, z: p.z }, x: 0, z: 0, vx: 0, vz: 0, down: false, tilt: 0, tdir: 0 };
    });
    this.rolls = []; this.frame = 0; this.rollInFrame = 0;
    this.state = 'aim'; this.stateT = 0; this.aim = 0; this.center = null; this.roll = null; this.standingBefore = 10;
    this.swing = { phase: 'idle', arm: 1, lowT: 0, hx: 0, lastY: null, lastT: 0, vy: 0 };
    this.armAngle = 0; this.throwAnim = 0; this.msg = null; this.msgT = 0; this.aimDir = 0;
    this.camX = this.lx; this.camZ = 3.7;
    this.resetPins(true);
  }

  get done() { return this.state === 'done'; }
  total() { const fs = frameScores(this.rolls); return fs.length ? fs[fs.length - 1] : 0; }

  resetPins(all) {
    for (const p of this.pins) {
      if (!all && p.down) { p.g.visible = false; continue; }
      Object.assign(p, { x: p.home.x, z: p.home.z, vx: 0, vz: 0, tilt: 0, down: false });
      p.g.visible = true; p.g.position.set(p.x, 0, p.z); p.g.rotation.set(0, 0, 0);
    }
  }

  say(text, color = '#fff', time = 1.3) { this.msg = { text, color }; this.msgT = time; }

  throw(power, curve) {
    if (this.state !== 'aim') return;
    this.roll = { x: this.lx + this.aim, z: -0.5, vz: -(6 + power * 6), spin: -curve * 0.9, t: 0, gutter: false };
    this.state = 'roll'; this.stateT = 0; this.throwAnim = 0.5;
    this.standingBefore = this.pins.filter((p) => !p.down).length;
    MotionSDK.audio.tone(90, 600, 'sine', 0.25);
  }

  knock(p, vx, vz) {
    if (p.down) return;
    p.down = true; p.vx = vx; p.vz = vz; p.tdir = Math.atan2(vx, -vz);
    MotionSDK.audio.tone(rand(500, 900), 60, 'square', 0.05);
  }

  update(dt, t, b) {
    this.stateT += dt; this.msgT = Math.max(0, this.msgT - dt); this.throwAnim = Math.max(0, this.throwAnim - dt);
    if (this.state === 'aim' && b) {
      if (this.center == null) this.center = b.sx;
      this.center = this.center * 0.998 + b.sx * 0.002;
      const target = clamp(((b.sx - this.center) / b.sw) * 0.35, -0.42, 0.42);
      this.aimDir = Math.abs(target - this.aim) > 0.02 ? Math.sign(target - this.aim) : 0;
      this.aim += (target - this.aim) * Math.min(1, dt * 6);
      const s = this.stateT > 0.6 ? detectSwing(this.swing, b, t) : null;
      if (s) this.throw(s.power, s.curve);
    }
    // character arm follows the player's real arm (rel 0 = shoulder → arm forward, 1 = hip → arm down)
    if (b) {
      const w = this.swing.phase === 'low' ? b.wrists[this.swing.arm] : b.armWrist;
      const rel = clamp((w.y - b.sy) / b.torso, -0.6, 1.4);
      this.armAngle += ((rel > 0.85 ? 0.7 : -(1 - rel) * 1.6) - this.armAngle) * Math.min(1, dt * 12);
    }
    const arm = this.char.userData.armR;
    arm.rotation.x = this.throwAnim > 0 ? -1.9 : this.armAngle;
    this.physics(dt);
    if (this.state === 'roll' && !this.roll && this.stateT > 0.5) { this.state = 'settle'; this.stateT = 0; }
    if (this.state === 'settle' && this.stateT > 1.2) this.endRoll();
  }

  physics(dt) {
    const r = this.roll;
    if (r) {
      r.t += dt;
      if (!r.gutter) r.x += r.spin * dt * Math.min(1, r.t / 1.2);
      r.z += r.vz * dt;
      if (!r.gutter && Math.abs(r.x - this.lx) > LANE.width / 2 - 0.05) { r.gutter = true; r.x = this.lx + Math.sign(r.x - this.lx) * (LANE.width / 2 + LANE.gutter / 2); MotionSDK.audio.tone(140, 300, 'sine', 0.12); }
      this.ball.position.set(r.x, r.gutter ? -0.02 : 0.108, r.z);
      this.ball.rotation.x -= (r.vz * dt) / 0.108;
      if (!r.gutter) for (const p of this.pins) {
        if (p.down) continue;
        const dx = p.x - r.x; const dz = p.z - r.z;
        if (Math.hypot(dx, dz) < 0.108 + 0.08) this.knock(p, dx * 8 + rand(-0.4, 0.4), r.vz * 0.5 + dz * 4);
      }
      if (r.z < -LANE.length - 0.8) { this.roll = null; this.ball.visible = false; }
    }
    for (const p of this.pins) {
      if (!p.down || !p.g.visible) continue;
      p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 0.96; p.vz *= 0.96;
      p.tilt = Math.min(Math.PI / 2, p.tilt + dt * 9);
      p.g.position.set(p.x, 0, p.z);
      p.g.rotation.set(-Math.cos(p.tdir) * p.tilt, 0, Math.sin(p.tdir) * p.tilt);
      for (const q of this.pins) {
        if (q.down || q === p) continue;
        if (Math.hypot(q.x - p.x, q.z - p.z) < 0.2 && Math.hypot(p.vx, p.vz) > 0.4 && Math.random() < 0.85) this.knock(q, p.vx * 0.7 + rand(-0.5, 0.5), p.vz * 0.7);
      }
      if (Math.abs(p.x - this.lx) > 0.9 || p.z < -LANE.length - 1.5) p.g.visible = false;
    }
  }

  endRoll() {
    const fell = this.standingBefore - this.pins.filter((p) => !p.down).length;
    this.rolls.push(fell);
    const last = this.frame === FRAMES - 1;
    let frameOver = false; let resetAll = false;
    if (this.rollInFrame === 0) {
      if (fell === 10) { this.say(txt({ en: 'STRIKE!', ar: 'سترايك!' }), '#FDE047', 1.8); MotionSDK.audio.sfx('win'); if (last) resetAll = true; else frameOver = true; }
      else this.say(fell === 0 ? txt({ en: 'Gutter…', ar: 'خارج المسار…' }) : String(fell));
    } else if (this.rollInFrame === 1) {
      const first = this.rolls[this.rolls.length - 2];
      const spare = first !== 10 && first + fell === 10;
      if (spare) { this.say(txt({ en: 'SPARE!', ar: 'سبير!' }), '#A5F3FC', 1.6); MotionSDK.audio.sfx('bonus'); }
      else if (first === 10 && fell === 10) this.say(txt({ en: 'STRIKE!', ar: 'سترايك!' }), '#FDE047', 1.8);
      else this.say(String(fell));
      if (!last) frameOver = true;
      else if (first === 10) resetAll = fell === 10;
      else if (spare) resetAll = true;
      else frameOver = true;
    } else frameOver = true;
    this.rollInFrame += 1;
    reportScores();
    if (frameOver) {
      this.rollInFrame = 0; this.frame += 1;
      if (this.frame >= FRAMES) { this.state = 'done'; this.ball.visible = false; checkFinished(); return; }
      this.resetPins(true);
    } else this.resetPins(resetAll);
    this.state = 'aim'; this.stateT = 0; this.swing.phase = 'idle';
  }

  place(dt) {
    const x = this.lx + this.aim;
    this.char.position.set(x + 0.32, 0, 0.75);
    if (this.state === 'aim') {
      this.ball.visible = true;
      const hand = new THREE.Vector3(); this.char.userData.armR.userData.hand.getWorldPosition(hand);
      this.ball.position.copy(hand);
    }
    const follow = this.state === 'roll' && this.roll && !this.roll.gutter;
    const tz = follow ? Math.max(-9, this.roll.z + 3.4) : 3.7;
    const tx = follow ? this.roll.x : this.lx + this.aim * 0.4;
    this.camX += (tx - this.camX) * Math.min(1, dt * 3); this.camZ += (tz - this.camZ) * Math.min(1, dt * 2.2);
    const cam = cameras[this.idx];
    cam.position.set(this.camX, 1.95, this.camZ);
    cam.lookAt(this.camX, 0.35, this.camZ - 12);
  }
}

/* ---------- match ---------- */
let bowlers = [];
let running = false;
const banner = new Banner();
const nP = () => (MotionSDK.players.count === 2 ? 2 : 1);

function reportScores() {
  if (nP() === 2) MotionSDK.score.setPlayers(bowlers.map((b) => b.total()));
  else MotionSDK.score.set(bowlers[0].total());
}
function checkFinished() {
  if (!bowlers.every((b) => b.done)) return;
  running = false;
  setTimeout(() => {
    MotionSDK.audio.sfx('win');
    const s = bowlers.map((b) => b.total());
    MotionSDK.game.end(nP() === 2 ? { score: s[0] + s[1], players: s } : { score: s[0] });
  }, 1600);
}

function bodyFor(i) {
  const list = MotionSDK.pose.getPlayers();
  const lm = nP() === 2 ? list[i] : list[0];
  if (!lm || (lm[J.leftShoulder].visibility ?? 1) < 0.5 || (lm[J.rightShoulder].visibility ?? 1) < 0.5) return null;
  const sx = (lm[J.leftShoulder].x + lm[J.rightShoulder].x) / 2; const sy = (lm[J.leftShoulder].y + lm[J.rightShoulder].y) / 2;
  const hy = (lm[J.leftHip].y + lm[J.rightHip].y) / 2;
  const wrists = [lm[J.leftWrist], lm[J.rightWrist]];
  const armWrist = wrists[0].y > wrists[1].y ? wrists[0] : wrists[1];
  return { lm, sx, sy, hy, wrists, armWrist, sw: Math.abs(lm[J.leftShoulder].x - lm[J.rightShoulder].x) || 0.15, torso: Math.max(0.08, hy - sy) };
}

async function init() {
  await MotionSDK.ready();
  bowlers = Array.from({ length: nP() }, (_, i) => new Bowler(i));
}
const initDone = init();

boot(async () => {
  await initDone;
  running = true;
  banner.show(txt({ en: 'Swing your arm to bowl!', ar: 'أرجح ذراعك للرمي!' }), '#FDE047', 1.8);
});
if (MotionSDK.dev) addEventListener('keydown', (e) => { if (e.code === 'Space') bowlers[0]?.throw(rand(0.4, 1), rand(-0.5, 0.5)); if (e.code === 'ArrowLeft') bowlers[0].aim -= 0.05; if (e.code === 'ArrowRight') bowlers[0].aim += 0.05; });

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  const active = running && MotionSDK.game.isStarted && !MotionSDK.game.isPaused;
  bowlers.forEach((b, i) => {
    const body = bodyFor(i);
    if (active && !b.done) b.update(dt, t, body);
    else if (body) { b.update(0, t, body); }
    b.place(dt);
  });
  banner.update(dt);
  if (bowlers.length) env.render(bowlers);
  drawHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- HUD (Kinhank-style: score badges, round pill, silhouette box, aim arrows) ---------- */
function badge(x, y, w, i, flip) {
  const c = hc; const col = COLORS[i];
  const name = txt(NAMES[i]); const score = bowlers[i]?.total() ?? 0;
  c.save(); c.translate(x, y);
  if (flip) { c.translate(w, 0); c.scale(-1, 1); }
  c.fillStyle = col.main; c.beginPath(); c.moveTo(40, 8); c.lineTo(w - 10, 8); c.lineTo(w - 30, 64); c.lineTo(40, 64); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w - 150, 0); c.lineTo(w - 20, 0); c.lineTo(w - 46, 72); c.lineTo(w - 176, 72); c.closePath(); c.fill();
  c.fillStyle = col.dark; c.fillRect(w - 150, -18, 96, 22);
  c.restore();
  // avatar circle
  const ax = flip ? x + w - 40 : x + 40;
  c.fillStyle = '#fff'; c.beginPath(); c.arc(ax, y + 36, 44, 0, Math.PI * 2); c.fill();
  c.fillStyle = col.main; c.beginPath(); c.arc(ax, y + 36, 38, 0, Math.PI * 2); c.fill();
  if (i === 0) { c.fillStyle = '#fff'; c.fillRect(ax - 22, y + 22, 44, 26); c.fillStyle = '#111'; c.fillRect(ax - 14, y + 30, 8, 8); c.fillRect(ax + 6, y + 30, 8, 8); }
  else { c.fillStyle = '#8b5a3c'; c.beginPath(); c.arc(ax, y + 40, 26, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(ax - 20, y + 18, 9, 0, Math.PI * 2); c.arc(ax + 20, y + 18, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = '#d2a679'; c.beginPath(); c.arc(ax, y + 48, 10, 0, Math.PI * 2); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(ax - 9, y + 36, 3.5, 0, Math.PI * 2); c.arc(ax + 9, y + 36, 3.5, 0, Math.PI * 2); c.fill(); }
  const nameX = flip ? x + w - 170 : x + 120;
  label(c, name, flip ? x + w - 110 - 60 : nameX, y + 36, { size: 22, color: '#fff', align: flip ? 'right' : 'left' });
  const sx = flip ? x + 98 : x + w - 98;
  label(c, String(score), sx, y + 38, { size: 40, color: '#111', stroke: false });
  label(c, txt({ en: 'Score', ar: 'النقاط' }), sx, y - 7, { size: 13, color: '#fff', stroke: false });
}

function silhouetteBox(x, y, w, h, i) {
  const c = hc;
  c.fillStyle = 'rgba(30,27,75,.35)'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke();
  const list = MotionSDK.pose.getPlayers(); const lm = nP() === 2 ? list[i] : list[0];
  if (!lm) { label(c, '?', x + w / 2, y + h / 2, { size: 40 }); return; }
  // centre the player's body in the box
  const cx = (lm[11].x + lm[12].x) / 2; const top = lm[0].y - 0.1; const bottom = Math.max(lm[27]?.y || 1, lm[23].y + 0.35);
  const s = (h * 0.9) / Math.max(0.2, bottom - top);
  const map = (p) => ({ x: x + w / 2 + (p.x - cx) * s, y: y + h * 0.05 + (p.y - top) * s });
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.strokeStyle = '#000'; c.fillStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
  const links = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  for (const pass of [{ col: '#fff', wd: 22 }, { col: '#000', wd: 14 }]) {
    c.strokeStyle = pass.col; c.lineWidth = pass.wd;
    for (const [a, b2] of links) { if ((lm[a].visibility ?? 1) < 0.3 || (lm[b2].visibility ?? 1) < 0.3) continue; const p = map(lm[a]); const q = map(lm[b2]); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
    const hd = map(lm[0]); c.fillStyle = pass.col; c.beginPath(); c.arc(hd.x, hd.y, pass.wd * 1.2, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

function arrows(x, y, w, dir, col) {
  const c = hc;
  for (const s of [-1, 1]) {
    const lit = dir === s;
    const ax = s < 0 ? x + 20 : x + w - 20;
    c.save(); c.translate(ax, y); c.scale(-s, 1);
    c.fillStyle = lit ? '#67e8f9' : 'rgba(103,232,249,.55)'; c.strokeStyle = '#0e7490'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-10, 0); c.lineTo(28, -22); c.lineTo(28, -9); c.lineTo(110, -9); c.lineTo(110, 9); c.lineTo(28, 9); c.lineTo(28, 22); c.closePath(); c.fill(); c.stroke();
    for (let k = 0; k < 4; k++) { c.fillStyle = lit ? '#fff' : 'rgba(255,255,255,.6)'; c.fillRect(124 + k * 16, -10, 9, 20); }
    c.restore();
  }
  void col;
}

function drawHud() {
  const W = innerWidth; const H = innerHeight; const c = hc;
  c.clearRect(0, 0, W, H);
  if (!bowlers.length) return;
  const two = nP() === 2; const half = two ? W / 2 : W;
  if (two) { c.fillStyle = '#0b0620'; c.fillRect(W / 2 - 2, 0, 4, H); }
  // badges + round pill
  const bw = Math.min(380, half * 0.62);
  badge(two ? W * 0.25 - bw / 2 - 30 : Math.max(30, W * 0.16), 28, bw, 0, false);
  if (two) badge(W * 0.75 - bw / 2 + 30, 28, bw, 1, true);
  const round = Math.min(FRAMES, Math.min(...bowlers.map((b) => b.frame)) + 1);
  const px = two ? W / 2 : W - 190; const pw = 260;
  c.fillStyle = '#3b0ca3'; c.strokeStyle = '#a78bfa'; c.lineWidth = 4;
  c.beginPath(); c.roundRect(px - pw / 2, 30, pw, 64, 32); c.fill(); c.stroke();
  label(c, '★', px - pw / 2 + 36, 62, { size: 28, color: '#FDE047', stroke: false });
  label(c, `${txt({ en: 'Round', ar: 'الجولة' })} ${round}/${FRAMES}`, px, 62, { size: 26, color: '#fff', stroke: false });
  c.fillStyle = '#1d4ed8'; c.beginPath(); c.arc(px + pw / 2 - 30, 70, 24, 0, Math.PI * 2); c.fill();
  // per player: silhouette box, aim arrows, messages, hint
  bowlers.forEach((b, i) => {
    const x0 = two ? i * half : 0;
    const boxW = Math.min(170, half * 0.2); const boxH = boxW * 1.4;
    silhouetteBox(x0 + half - boxW - 24, H * 0.26, boxW, boxH, i);
    if (b.state === 'aim') arrows(x0 + half * 0.08, H - 70, half * 0.84, b.aimDir, COLORS[i].main);
    if (b.msgT > 0) { c.globalAlpha = Math.min(1, b.msgT * 2); label(c, b.msg.text, x0 + half / 2, H * 0.38, { size: Math.min(90, half / 7), color: b.msg.color }); c.globalAlpha = 1; }
    if (b.state === 'aim' && running) {
      label(c, b.swing.phase === 'low' ? txt({ en: 'Now swing forward!', ar: 'الآن أرجح للأمام!' }) : txt({ en: 'Lower your arm, then swing', ar: 'أنزل ذراعك ثم أرجحها' }), x0 + half / 2, H - 130, { size: 24, color: b.swing.phase === 'low' ? '#FDE047' : '#fff' });
    }
    if (b.done) label(c, txt({ en: 'Finished!', ar: 'انتهى!' }), x0 + half / 2, H * 0.5, { size: 48, color: '#A5F3FC' });
    // mini score sheet
    const fs = frameScores(b.rolls); const cw = 40; const sx = two ? x0 + 24 : 30; const sy = 124;
    for (let f = 0; f < FRAMES; f++) {
      c.fillStyle = f === b.frame && !b.done ? COLORS[i].main : 'rgba(15,10,40,.7)'; c.fillRect(sx + f * cw, sy, cw - 3, 34);
      label(c, fs[f] != null ? String(fs[f]) : '', sx + f * cw + cw / 2 - 1, sy + 17, { size: 15, stroke: false });
    }
  });
  banner.draw(c, W, H);
}
