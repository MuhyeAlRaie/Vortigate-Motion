/**
 * __TITLE__ — tracking: __TRACKING__
 * Everything the game needs from the platform comes from MotionSDK (docs/GAME_SDK.md).
 */
import { MotionSDK, boot, setupCanvas, runLoop, handPointers, drawHandCursor, drawSkeleton, poseToScreen, RoundTimer, ScoreBoard, label, rand, dist } from '../_kit/kit.js';
import { createEnvironment } from './environment.js';

const { ctx: c, W, H } = setupCanvas();
const env = createEnvironment();
const timer = new RoundTimer(45);
const board = new ScoreBoard();
let target = null; let running = false;

boot(() => { running = true; target = { x: rand(0.2, 0.8) * W(), y: rand(0.25, 0.75) * H() }; });

runLoop((dt) => {
  if (!running) return;
  if (timer.update(dt)) { running = false; board.end(); return; }
  // Touch the target with a hand (hand games) or a wrist (body games).
  const points = MotionSDK.hands.getLandmarks().length
    ? handPointers(W(), H())
    : MotionSDK.pose.getPlayers().flatMap((lm, player) => [15, 16].map((i) => ({ ...poseToScreen(lm[i], W(), H()), player })));
  for (const p of points) {
    if (target && dist(p, target) < 60) { board.add(p.player || 0, 10); MotionSDK.audio.sfx('catch'); target = { x: rand(0.2, 0.8) * W(), y: rand(0.25, 0.75) * H() }; }
  }
}, () => {
  env.draw(c, W(), H());
  for (const lm of MotionSDK.pose.getPlayers()) drawSkeleton(c, lm, (p) => poseToScreen(p, W(), H()));
  for (const p of handPointers(W(), H())) drawHandCursor(c, p);
  if (target) { c.fillStyle = '#FDE047'; c.beginPath(); c.arc(target.x, target.y, 50, 0, Math.PI * 2); c.fill(); }
  if (MotionSDK.game.isStarted) timer.draw(c, W() / 2, 48);
  board.draw(c, W(), H());
  if (!board.two) label(c, String(MotionSDK.score.get()), W() - 80, 48, { size: 36 });
});
