/** Star Catcher scenery: night gradient, twinkling stars, aurora, hills. */
import { rand } from '../_kit/kit.js';

export function createEnvironment() {
  const stars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random() * 0.75, r: rand(0.5, 1.8), p: rand(0, 6) }));
  return {
    draw(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#060a1f'); g.addColorStop(0.6, '#14204a'); g.addColorStop(1, '#2b1d4f');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = `hsla(${165 + i * 25}, 80%, 55%, .07)`;
        c.beginPath(); c.moveTo(0, H * 0.25);
        for (let x = 0; x <= W; x += 40) c.lineTo(x, H * (0.22 + i * 0.05) + Math.sin(x / 180 + t * 0.4 + i) * 40);
        c.lineTo(W, 0); c.lineTo(0, 0); c.fill();
      }
      for (const s of stars) { c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + s.p)); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
      c.fillStyle = '#0b1230';
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 30) c.lineTo(x, H * 0.88 - Math.sin(x / 210) * 30 - Math.sin(x / 90) * 10);
      c.lineTo(W, H); c.fill();
    },
  };
}
