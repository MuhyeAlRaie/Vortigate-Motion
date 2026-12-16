import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GestureRecognizer, pinchRatio, isOpenPalm, isFist, mapToScreen, reachFromSamples } from '../app/core/gesture-recognizer.js';
import { OneEuro } from '../app/core/smoothing.js';

// Synthetic hands (screen space, wrist at the bottom)
function hand({ x = 0.5, y = 0.6, pinch = false, fist = false } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
  const P = (i, dx, dy) => { lm[i] = { x: x + dx, y: y + dy, z: 0 }; };
  P(0, 0, 0.1);                                   // wrist
  P(5, -0.03, -0.02); P(9, 0, -0.02); P(13, 0.03, -0.02); P(17, 0.05, -0.01); // MCPs
  const f = fist ? 0.25 : 1;
  [[6, 8, -0.03], [10, 12, 0], [14, 16, 0.03], [18, 20, 0.05]].forEach(([pip, tip, dx]) => { P(pip, dx, -0.07); P(tip - 1, dx, fist ? 0.0 : -0.13); P(tip, dx, fist ? 0.0 : -0.17 * f); });
  if (fist) { lm[6] = { x: x - 0.03, y: y - 0.06, z: 0 }; lm[8] = { x: x - 0.03, y: y - 0.0, z: 0 }; }
  P(3, -0.08, 0.0); P(4, pinch ? -0.03 : -0.13, pinch ? -0.16 : -0.03);
  return lm;
}

test('pinch ratio separates open and pinch', () => {
  assert.ok(pinchRatio(hand({ pinch: true })) < 0.3);
  assert.ok(pinchRatio(hand()) > 0.6);
});

test('open palm and fist', () => {
  assert.equal(isOpenPalm(hand()), true);
  assert.equal(isFist(hand({ fist: true })), true);
  assert.equal(isFist(hand()), false);
});

test('one click per pinch (hysteresis)', () => {
  const r = new GestureRecognizer();
  const ev = [];
  let t = 0;
  for (const p of [false, true, true, true, false, false, true, false]) ev.push(...r.update(hand({ pinch: p }), (t += 33)).events);
  assert.equal(ev.filter((e) => e === 'pinchStart').length, 2);
  assert.equal(ev.filter((e) => e === 'pinchEnd').length, 2);
});

test('swipe right with an open hand', () => {
  const r = new GestureRecognizer();
  let got = [];
  for (let i = 0; i < 10; i++) got = got.concat(r.update(hand({ x: 0.3 + i * 0.04 }), i * 33).events);
  assert.ok(got.includes('swipeRight'));
  assert.ok(!got.includes('swipeLeft'));
});

test('fist hold fires once', () => {
  const r = new GestureRecognizer({ fistHoldMs: 500 });
  let got = [];
  for (let t = 0; t < 1500; t += 33) got = got.concat(r.update(hand({ fist: true }), t).events);
  assert.equal(got.filter((e) => e === 'fistHold').length, 1);
});

test('reach mapping and calibration', () => {
  const reach = { minX: 0.2, maxX: 0.8, minY: 0.2, maxY: 0.8 };
  const m = mapToScreen({ x: 0.5, y: 0.5 }, reach, 1000, 500);
  assert.ok(Math.abs(m.x - 500) < 1e-6 && Math.abs(m.y - 250) < 1e-6);
  assert.deepEqual(mapToScreen({ x: 0, y: 1 }, reach, 1000, 500), { x: 0, y: 500 });
  const r = reachFromSamples([{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.7 }]);
  assert.ok(r.minX > 0.1 && r.maxX < 0.9);
});

test('One Euro filter smooths jitter', () => {
  const f = new OneEuro({ minCutoff: 1, beta: 0 });
  let out = 0;
  for (let i = 0; i < 60; i++) out = f.filter(100 + (i % 2 ? 5 : -5), i * 33);
  assert.ok(Math.abs(out - 100) < 4);
});
