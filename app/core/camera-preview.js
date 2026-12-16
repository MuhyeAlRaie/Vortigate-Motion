/**
 * Local camera preview with landmarks drawn on top (mirrored). Used by the corner preview,
 * the calibration screen and the game launcher's body check. Nothing is stored or sent.
 */
import { on } from './events.js';
import { cameraVideo } from './camera-manager.js';
import { settings } from './settings.js';

const HAND_LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const POSE_LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12]];

/** crop = { x0, x1 } part of the (mirrored) image to show, 0..1 — used for 2-player corner views. */
export function drawFrame(canvas, frame, { video = cameraVideo(), showVideo = true, reach = null, crop = null } = {}) {
  const c = canvas.getContext('2d');
  const w = canvas.width; const h = canvas.height;
  const x0 = crop ? crop.x0 : 0; const x1 = crop ? crop.x1 : 1;
  const mirror = settings().mirror !== false;
  c.clearRect(0, 0, w, h);
  if (showVideo && video && video.readyState >= 2) {
    const vw = video.videoWidth; const vh = video.videoHeight;
    const srcX = (mirror ? 1 - x1 : x0) * vw; const srcW = (x1 - x0) * vw;
    c.save();
    if (mirror) { c.translate(w, 0); c.scale(-1, 1); }
    c.globalAlpha = 0.85;
    c.drawImage(video, srcX, 0, srcW, vh, 0, 0, w, h);
    c.restore();
  } else { c.fillStyle = '#0b0d12'; c.fillRect(0, 0, w, h); }
  if (crop) {
    const map = (p) => ({ ...p, x: (p.x - x0) / (x1 - x0) });
    frame = frame && { hands: (frame.hands || []).map((hd) => ({ ...hd, landmarks: hd.landmarks.map(map) })), pose: frame.pose && { landmarks: frame.pose.landmarks.map(map) } };
  }
  if (reach) {
    c.strokeStyle = 'rgba(23,164,156,.9)'; c.setLineDash([8, 6]); c.lineWidth = 2;
    c.strokeRect(reach.minX * w, reach.minY * h, (reach.maxX - reach.minX) * w, (reach.maxY - reach.minY) * h);
    c.setLineDash([]);
  }
  const line = (a, b) => { c.beginPath(); c.moveTo(a.x * w, a.y * h); c.lineTo(b.x * w, b.y * h); c.stroke(); };
  for (const hand of frame?.hands || []) {
    const lm = hand.landmarks;
    c.strokeStyle = hand.handedness === 'Right' ? '#17A49C' : '#F59E0B'; c.lineWidth = Math.max(2, w / 220);
    for (const [a, b] of HAND_LINKS) line(lm[a], lm[b]);
    c.fillStyle = '#fff';
    for (const p of lm) { c.beginPath(); c.arc(p.x * w, p.y * h, Math.max(2, w / 260), 0, Math.PI * 2); c.fill(); }
  }
  const pose = frame?.pose?.landmarks;
  if (pose) {
    c.strokeStyle = '#06B6D4'; c.lineWidth = Math.max(3, w / 160);
    for (const [a, b] of POSE_LINKS) if ((pose[a].visibility ?? 1) > 0.4 && (pose[b].visibility ?? 1) > 0.4) line(pose[a], pose[b]);
  }
}

/** A canvas that redraws on every motion frame until removed from the DOM. */
export function livePreview({ width = 320, height = 240, cls = '', reach = () => null, crop = null } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height; canvas.className = `cam-preview ${cls}`;
  const off = on('motion:frame', (f) => {
    if (!canvas.isConnected) { off(); return; }
    drawFrame(canvas, f, { reach: reach(), crop });
  });
  return canvas;
}
