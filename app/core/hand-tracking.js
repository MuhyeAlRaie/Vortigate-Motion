/** Hand Landmarker results → platform format (mirrored to screen space, smoothed, stable slots). */
import { LandmarkSmoother } from './smoothing.js';

const smoothers = new Map();

/**
 * @param players 1 or 2. With 2 players every hand gets player 0 (left half of the screen) or 1 (right half).
 * @returns [{ handedness: 'Left'|'Right' (the player's real hand), score, player, landmarks: [{x,y,z}] }]
 *   x,y in 0..1 screen space (x already mirrored when mirror=true, like a mirror). Sorted left → right.
 */
export function processHands(result, tMs, { mirror = true, smooth = true, players = 1 } = {}) {
  const raw = [];
  const n = result?.landmarks?.length || 0;
  for (let i = 0; i < n; i++) {
    const cat = result.handedness?.[i]?.[0] || result.handednesses?.[i]?.[0];
    // MediaPipe labels assume a mirrored (selfie) image; webcam frames are not mirrored, so the label is the
    // opposite hand. Mirroring x and swapping the label gives the player's real hand in screen space.
    let label = cat?.categoryName || 'Right';
    if (mirror) label = label === 'Left' ? 'Right' : 'Left';
    const lm = result.landmarks[i].map((p) => ({ x: mirror ? 1 - p.x : p.x, y: p.y, z: p.z }));
    raw.push({ handedness: label, score: cat?.score ?? 1, landmarks: lm, cx: lm[0].x });
  }
  if (players === 1 && raw.length === 2 && raw[0].handedness === raw[1].handedness) {
    // one person, two hands with the same label: the one on the left of the screen is the left hand
    raw.sort((a, b) => a.cx - b.cx); raw[0].handedness = 'Left'; raw[1].handedness = 'Right';
  }
  raw.sort((a, b) => a.cx - b.cx);
  const used = new Set();
  const out = raw.map((h) => {
    const player = players === 2 ? (h.cx < 0.5 ? 0 : 1) : 0;
    let key = `${player}-${h.handedness}`;
    if (used.has(key)) key += '+';
    used.add(key);
    if (!smoothers.has(key)) smoothers.set(key, new LandmarkSmoother());
    const landmarks = smooth ? smoothers.get(key).apply(h.landmarks, tMs) : h.landmarks;
    return { handedness: h.handedness, score: h.score, player, landmarks };
  });
  for (const [k, s] of smoothers) if (!used.has(k)) s.reset();
  return out;
}
