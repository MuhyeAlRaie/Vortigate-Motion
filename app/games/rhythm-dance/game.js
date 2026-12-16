/** Beat Dance — touch the notes around your body exactly on the beat. Music is synthesised (no audio files). */
import { MotionSDK, boot, setupCanvas, runLoop, drawSkeleton, poseToScreen, Particles, Floaters, Banner, label, pick, dist, txt } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const fx = new Particles(); const floaters = new Floaters(); const banner = new Banner();
const J = MotionSDK.pose.JOINTS;
const BPM = 108; const BEAT = 60 / BPM; const APPROACH = BEAT * 2; const BEATS = 72;
// zones relative to the shoulder centre in shoulder widths (mirror view)
const ZONES = [[-1.7, -1.6], [1.7, -1.6], [-1.9, 0.2], [1.9, 0.2], [0, -2.3]];
const MELODY = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 988, 784, 659, 587];
let notes = []; let songT = -1; let beatIdx = 0; let running = false; let streak = 0; let perfect = 0; let good = 0;

function body() {
  const lm = MotionSDK.pose.getLandmarks();
  if (!lm || (lm[J.leftShoulder].visibility ?? 1) < 0.5) return null;
  const ls = poseToScreen(lm[J.leftShoulder], W(), H()); const rs = poseToScreen(lm[J.rightShoulder], W(), H());
  return { lm, mid: { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }, sw: Math.max(60, Math.hypot(ls.x - rs.x, ls.y - rs.y)) };
}

boot(() => { running = true; songT = 0; });

runLoop((dt) => {
  if (!running) return;
  songT += dt;
  // music + note schedule
  while (beatIdx * BEAT <= songT + APPROACH && beatIdx < BEATS + 8) {
    const due = beatIdx * BEAT + APPROACH;
    if (beatIdx >= 4 && beatIdx < BEATS && (beatIdx % 2 === 0 || Math.random() < 0.25)) notes.push({ zone: pick(ZONES), due });
    beatIdx += 1;
  }
  const beatNow = Math.floor(songT / BEAT);
  if (beatNow !== (runLoop.lastBeat ?? -1)) {
    runLoop.lastBeat = beatNow;
    MotionSDK.audio.tone(70, 140, 'sine', 0.35);
    if (beatNow % 2) MotionSDK.audio.tone(6000, 30, 'square', 0.02);
    if (beatNow < BEATS + 2) MotionSDK.audio.tone(MELODY[beatNow % MELODY.length], 180, 'triangle', 0.07);
  }
  const b = body();
  for (const nt of notes) {
    if (b) { nt.x = b.mid.x + nt.zone[0] * b.sw; nt.y = b.mid.y + nt.zone[1] * b.sw; nt.r = b.sw * 0.45; }
    const off = songT - nt.due;
    if (!nt.done && b && nt.x != null && Math.abs(off) < 0.3) {
      for (const i of [J.leftWrist, J.rightWrist]) {
        const w = b.lm[i]; if ((w.visibility ?? 1) < 0.4) continue;
        if (dist(poseToScreen(w, W(), H()), nt) < nt.r * 1.1) {
          nt.done = true; streak += 1;
          const isPerfect = Math.abs(off) < 0.12;
          const pts = (isPerfect ? 100 : 50) + Math.min(100, streak * 5);
          if (isPerfect) perfect += 1; else good += 1;
          MotionSDK.score.add(pts);
          fx.burst(nt.x, nt.y, isPerfect ? '#F0ABFC' : '#93C5FD', 24, 360);
          floaters.add(isPerfect ? txt({ en: 'PERFECT', ar: 'مثالي' }) : txt({ en: 'GOOD', ar: 'جيد' }), nt.x, nt.y - nt.r, isPerfect ? '#F0ABFC' : '#BFDBFE', 30);
          break;
        }
      }
    }
    if (!nt.done && off > 0.3) { nt.done = true; nt.missed = true; streak = 0; floaters.add(txt({ en: 'miss', ar: 'فاتتك' }), nt.x ?? W() / 2, nt.y ?? H() / 2, '#94A3B8', 22); }
  }
  notes = notes.filter((n) => !n.done);
  if (songT > (BEATS + 4) * BEAT + APPROACH) { running = false; MotionSDK.audio.sfx('win'); MotionSDK.game.end({ score: MotionSDK.score.get(), stats: { perfect, good } }); }
  if (streak && streak % 16 === 0 && !banner.t) banner.show(`${streak} ${txt({ en: 'combo!', ar: 'متتالية!' })}`, '#F0ABFC', 1);
  fx.update(dt); floaters.update(dt); banner.update(dt);
}, (t) => {
  const pulse = songT >= 0 ? Math.max(0, 1 - ((songT % BEAT) / BEAT) * 3) : 0;
  env.draw(c, W(), H(), t, pulse);
  const b = body();
  if (b) drawSkeleton(c, b.lm, (p) => poseToScreen(p, W(), H()), '#E879F9', Math.max(9, W() / 150));
  else label(c, txt({ en: 'Step into view', ar: 'ادخل في مجال الكاميرا' }), W() / 2, H() / 2, { size: 38 });
  for (const nt of notes) {
    if (nt.x == null) continue;
    const k = Math.max(0, (nt.due - songT) / APPROACH);
    c.fillStyle = 'rgba(217,70,239,.35)'; c.beginPath(); c.arc(nt.x, nt.y, nt.r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f5d0fe'; c.beginPath(); c.arc(nt.x, nt.y, nt.r * 0.35, 0, Math.PI * 2); c.fill();
    c.strokeStyle = k < 0.15 ? '#fde047' : '#f0abfc'; c.lineWidth = 6; c.beginPath(); c.arc(nt.x, nt.y, nt.r * (1 + k * 1.6), 0, Math.PI * 2); c.stroke();
  }
  fx.draw(c); floaters.draw(c);
  if (MotionSDK.game.isStarted && songT >= 0) {
    const p = Math.min(1, songT / ((BEATS + 4) * BEAT + APPROACH));
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(W() * 0.3, 30, W() * 0.4, 8); c.fillStyle = '#E879F9'; c.fillRect(W() * 0.3, 30, W() * 0.4 * p, 8);
    if (streak > 1) label(c, `×${streak}`, W() / 2, 70, { size: 30, color: '#F0ABFC' });
  }
  banner.draw(c, W(), H());
});
