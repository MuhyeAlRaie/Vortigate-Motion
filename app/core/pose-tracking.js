/** Pose Landmarker results → platform format + named joints + simple body metrics. */
import { LandmarkSmoother } from './smoothing.js';

export const POSE = {
  nose: 0, leftEye: 2, rightEye: 5, leftEar: 7, rightEar: 8,
  leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14, leftWrist: 15, rightWrist: 16,
  leftHip: 23, rightHip: 24, leftKnee: 25, rightKnee: 26, leftAnkle: 27, rightAnkle: 28,
};
const smoothers = [new LandmarkSmoother({ minCutoff: 1.5, beta: 0.3 }), new LandmarkSmoother({ minCutoff: 1.5, beta: 0.3 })];

/**
 * @returns null | { landmarks: [33×{x,y,z,visibility}] (player 1), worldLandmarks, players: [landmarks, …] }
 *   Indices per POSE = the player's own left/right. players[] is sorted left → right on the screen
 *   (player 1 = left), so with two players each keeps "their" side.
 */
export function processPose(result, tMs, { mirror = true, smooth = true } = {}) {
  const list = (result?.landmarks || []).map((raw) => raw.map((p) => ({ x: mirror ? 1 - p.x : p.x, y: p.y, z: p.z, visibility: p.visibility ?? 1 })));
  if (!list.length) { for (const sm of smoothers) sm.reset(); return null; }
  // MediaPipe "left" = the person's own left. In a non-mirrored frame it is on the right of the image; after
  // mirroring x it is on the left of the screen (like a mirror). Indices keep meaning the player's own side.
  const cx = (lm) => (lm[11].x + lm[12].x + lm[23].x + lm[24].x) / 4;
  list.sort((a, b) => cx(a) - cx(b));
  const players = list.slice(0, 2).map((lm, i) => (smooth ? smoothers[i].apply(lm, tMs) : lm));
  if (players.length < 2) smoothers[1].reset();
  return { landmarks: players[0], worldLandmarks: result.worldLandmarks?.[0] || null, players };
}

/** Is a landmark visible enough to use? */
export const seen = (p, min = 0.5) => !!p && (p.visibility ?? 1) >= min;

/** Simple derived metrics used by games (all in normalised screen units). */
export function bodyMetrics(lm) {
  if (!lm) return null;
  const ls = lm[POSE.leftShoulder]; const rs = lm[POSE.rightShoulder];
  const lh = lm[POSE.leftHip]; const rh = lm[POSE.rightHip];
  const shoulderMid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  const hipMid = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const shoulderWidth = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  const torso = Math.hypot(shoulderMid.x - hipMid.x, shoulderMid.y - hipMid.y);
  const tilt = Math.atan2(rs.y - ls.y, rs.x - ls.x);
  return { shoulderMid, hipMid, shoulderWidth, torso, tilt, center: { x: (shoulderMid.x + hipMid.x) / 2, y: (shoulderMid.y + hipMid.y) / 2 } };
}
