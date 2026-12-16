/**
 * Jungle Run — upper-body tracking. Lean/step = change lane, jump or both hands up = jump.
 */
import { MotionSDK, boot, label, drawSkeleton, Particles, Floaters, Banner, rand, clamp, txt } from '../_kit/kit.js';
import { createEnvironment, LANES } from './environment.js';

const env = createEnvironment(document.getElementById('three'));
const { THREE, scene } = env;
const hud = document.getElementById('hud');
const hc = hud.getContext('2d');
const resizeHud = () => { hud.width = innerWidth; hud.height = innerHeight; };
addEventListener('resize', resizeHud); resizeHud();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();

/* ---------- the cartoon fox ---------- */
function makeFox() {
  const g = new THREE.Group();
  const orange = new THREE.MeshLambertMaterial({ color: '#f97316' });
  const white = new THREE.MeshLambertMaterial({ color: '#fff7ed' });
  const dark = new THREE.MeshLambertMaterial({ color: '#1f2937' });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.7, 6, 12), orange); body.position.y = 1.15; body.castShadow = true; g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), white); belly.position.set(0, 1.05, 0.22); belly.scale.set(1, 1.2, 0.6); g.add(belly);
  const head = new THREE.Group(); head.position.y = 2.05; g.add(head);
  head.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), orange), { castShadow: true }));
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 12), white); snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.08, 0.5); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), dark); nose.position.set(0, -0.08, 0.76); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 8), orange); ear.position.set(s * 0.28, 0.48, 0); ear.rotation.z = -s * 0.25; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), dark); eye.position.set(s * 0.18, 0.08, 0.41); head.add(eye);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.45, 4, 8), dark); leg.position.set(s * 0.22, 0.4, 0); leg.geometry.translate(0, -0.2, 0); leg.position.y = 0.62; g.add(leg); legs.push(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), orange); arm.position.set(s * 0.55, 1.3, 0); arm.rotation.z = s * 0.4; g.add(arm); legs.push(arm);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.1, 10), orange); tail.position.set(0, 1, -0.6); tail.rotation.x = -Math.PI / 2.8; g.add(tail);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), white); tip.position.set(0, 1.42, -1.05); g.add(tip);
  g.rotation.y = Math.PI; // runs away from the camera
  g.userData = { legs, tail };
  return g;
}
const fox = makeFox();
scene.add(fox);

/* ---------- objects ---------- */
const coinGeo = new THREE.TorusGeometry(0.32, 0.11, 8, 18);
const coinMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#a16207', metalness: 0.6, roughness: 0.3 });
const logGeo = new THREE.CylinderGeometry(0.38, 0.38, 1.9, 12);
const logMat = new THREE.MeshLambertMaterial({ color: '#8b5a2b' });
const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
const rockMat = new THREE.MeshLambertMaterial({ color: '#7c8796', flatShading: true });
let objects = [];

function spawnRow(z) {
  const lane = Math.floor(Math.random() * 3);
  const r = Math.random();
  if (r < 0.38) {
    const m = new THREE.Mesh(logGeo, logMat); m.rotation.z = Math.PI / 2; m.position.set(LANES[lane], 0.38, z); m.castShadow = true;
    scene.add(m); objects.push({ type: 'log', lane, mesh: m });
  } else if (r < 0.7) {
    const m = new THREE.Mesh(rockGeo, rockMat); m.position.set(LANES[lane], 0.7, z); m.rotation.set(rand(0, 3), rand(0, 3), 0); m.castShadow = true;
    scene.add(m); objects.push({ type: 'rock', lane, mesh: m });
  }
  const coinLane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(LANES[coinLane], 1.0, z - k * 1.6);
    scene.add(m); objects.push({ type: 'coin', lane: coinLane, mesh: m });
  }
}

/* ---------- body controls ---------- */
const ctl = { baseX: null, baseY: null, torso: 0.25, sw: 0.2, samples: [], lane: 1, jumpReady: true };
function readBody() {
  const lm = MotionSDK.pose.getLandmarks();
  if (!lm) return null;
  const ls = lm[11]; const rs = lm[12]; const lh = lm[23]; const rh = lm[24];
  if ((ls.visibility ?? 1) < 0.5 || (rs.visibility ?? 1) < 0.5) return null;
  const sx = (ls.x + rs.x) / 2; const sy = (ls.y + rs.y) / 2;
  const hy = (lh.y + rh.y) / 2;
  const handsUp = lm[15].y < lm[0].y - 0.02 && lm[16].y < lm[0].y - 0.02;
  return { sx, sy, torso: Math.abs(hy - sy) || 0.25, sw: Math.abs(ls.x - rs.x) || 0.2, handsUp, lm };
}

/* ---------- state ---------- */
let running = false; let speed = 14; let dist = 0; let lives = 3; let invuln = 0; let coins = 0; let nextRow = -30;
let y = 0; let vy = 0; let elapsed = 0; let calibrating = 1.2;
const DURATION = 120;

boot(() => { running = true; banner.show(txt({ en: 'Stand still…', ar: 'اثبت مكانك…' }), '#fff', 1.2); });
MotionSDK.game.onPause(() => {});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const active = running && MotionSDK.game.isStarted && !MotionSDK.game.isPaused;
  const body = readBody();
  if (active) update(dt, body);
  // idle animation
  const t = now / 1000;
  const legs = fox.userData.legs;
  const swing = active && y === 0 ? Math.sin(t * speed * 0.9) * 0.7 : 0;
  legs[0].rotation.x = swing; legs[2].rotation.x = -swing; legs[1].rotation.x = -swing * 0.6; legs[3].rotation.x = swing * 0.6;
  fox.userData.tail.rotation.y = Math.sin(t * 6) * 0.3;
  for (const o of objects) if (o.type === 'coin') o.mesh.rotation.y += dt * 4;
  fox.visible = invuln <= 0 || Math.floor(t * 12) % 2 === 0;
  env.render();
  drawHud(body);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt, body) {
  elapsed += dt;
  if (calibrating > 0) {
    if (body) ctl.samples.push(body);
    calibrating -= dt;
    if (calibrating <= 0) {
      const s = ctl.samples.length ? ctl.samples : [{ sx: 0.5, sy: 0.4, torso: 0.25, sw: 0.2 }];
      ctl.baseX = s.reduce((a, b) => a + b.sx, 0) / s.length; ctl.baseY = s.reduce((a, b) => a + b.sy, 0) / s.length;
      ctl.torso = s.reduce((a, b) => a + b.torso, 0) / s.length; ctl.sw = s.reduce((a, b) => a + b.sw, 0) / s.length;
      banner.show(txt({ en: 'RUN!', ar: 'انطلق!' }), '#FDE047', 1);
    }
    return;
  }
  // lane from body position (mirror view: move right → fox right)
  if (body) {
    const dx = (body.sx - ctl.baseX) / Math.max(0.08, ctl.sw);
    const want = dx < -0.55 ? 0 : dx > 0.55 ? 2 : 1;
    if (want !== ctl.lane && (Math.abs(dx) > 0.7 || want === 1)) ctl.lane = want;
    // jump: shoulders rise clearly, or both hands above the head
    const rise = (ctl.baseY - body.sy) / Math.max(0.1, ctl.torso);
    const jumpSignal = rise > 0.18 || body.handsUp;
    if (jumpSignal && ctl.jumpReady && y === 0) { vy = 9.5; ctl.jumpReady = false; MotionSDK.audio.tone(520, 120, 'triangle', 0.12); }
    if (!jumpSignal) ctl.jumpReady = true;
    // slow drift of the baseline (player walks a little)
    if (Math.abs(rise) < 0.08) ctl.baseY = ctl.baseY * 0.995 + body.sy * 0.005;
  }
  fox.position.x += (LANES[ctl.lane] - fox.position.x) * Math.min(1, dt * 10);
  vy -= 26 * dt; y = Math.max(0, y + vy * dt); if (y === 0) vy = 0;
  fox.position.y = y;

  speed = 14 + elapsed * 0.12;
  const dz = speed * dt;
  dist += dz;
  env.scroll(dz);
  nextRow += dz;
  if (nextRow > -40) { spawnRow(-70); nextRow -= rand(11, 18); }
  invuln = Math.max(0, invuln - dt);

  for (const o of objects) {
    o.mesh.position.z += dz;
    const dzp = Math.abs(o.mesh.position.z - fox.position.z);
    const sameLane = Math.abs(o.mesh.position.x - fox.position.x) < 1.1;
    if (!o.done && dzp < 0.8 && sameLane) {
      if (o.type === 'coin') {
        if (Math.abs(o.mesh.position.y - (y + 1)) < 1.4) { o.done = true; scene.remove(o.mesh); coins += 1; MotionSDK.score.add(10); MotionSDK.audio.sfx('coin'); }
      } else if (invuln <= 0 && !(o.type === 'log' && y > 0.7)) {
        o.done = true; lives -= 1; invuln = 1.6; MotionSDK.audio.sfx('hit');
        banner.show(lives > 0 ? `♥ ${lives}` : txt({ en: 'Ouch!', ar: 'آخ!' }), '#F87171', 1);
        if (lives <= 0) return endRun();
      }
    }
  }
  for (const o of objects) if (o.mesh.position.z > 8) { scene.remove(o.mesh); o.dead = true; }
  objects = objects.filter((o) => !o.dead);
  if (Math.floor(dist / 10) > Math.floor((dist - dz) / 10)) MotionSDK.score.add(1);
  if (elapsed >= DURATION) endRun();
  floaters.update(dt); fx.update(dt); banner.update(dt);
}

function endRun() {
  running = false;
  MotionSDK.audio.sfx('win');
  MotionSDK.game.end({ score: MotionSDK.score.get(), stats: { coins, distance: Math.round(dist) } });
}

function drawHud(body) {
  const W = innerWidth; const H = innerHeight;
  hc.clearRect(0, 0, W, H);
  label(hc, `${'♥'.repeat(Math.max(0, lives))}`, 30, 92, { size: 34, color: '#F87171', align: 'left' });
  label(hc, `● ${coins}`, 30, 140, { size: 30, color: '#FDE047', align: 'left' });
  label(hc, `${Math.round(dist)} m`, W / 2, 48, { size: 34 });
  const left = Math.max(0, Math.ceil(DURATION - elapsed));
  label(hc, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, W / 2, 92, { size: 22, color: '#E5E7EB' });
  // mini "you" view
  const bw = 180; const bh = 135; const bx = W - bw - 20; const by = H - bh - 20;
  hc.fillStyle = 'rgba(0,0,0,.45)'; hc.fillRect(bx, by, bw, bh);
  hc.strokeStyle = 'rgba(255,255,255,.3)'; hc.strokeRect(bx, by, bw, bh);
  if (body) {
    drawSkeleton(hc, body.lm, (p) => ({ x: bx + p.x * bw, y: by + p.y * bh }), '#22D3EE', 4);
    if (ctl.baseX != null) {
      hc.strokeStyle = 'rgba(253,224,71,.7)'; hc.setLineDash([4, 4]);
      for (const k of [-0.55, 0.55]) { const x = bx + (ctl.baseX + k * ctl.sw) * bw; hc.beginPath(); hc.moveTo(x, by); hc.lineTo(x, by + bh); hc.stroke(); }
      hc.setLineDash([]);
    }
  } else label(hc, txt({ en: 'Step into view', ar: 'ادخل في مجال الكاميرا' }), bx + bw / 2, by + bh / 2, { size: 15 });
  fx.draw(hc); floaters.draw(hc); banner.draw(hc, W, H);
  void clamp;
}
