/** Snow Slalom scenery: snowy slope with mountains and falling snow. */
import { rand } from '../_kit/kit.js';

export function createEnvironment() {
  const flakes = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), r: rand(1, 3), s: rand(0.03, 0.09) }));
  return {
    draw(c, W, H, t, scroll) {
      const sky = c.createLinearGradient(0, 0, 0, H * 0.25); sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(1, '#e0f2fe');
      c.fillStyle = sky; c.fillRect(0, 0, W, H * 0.25);
      c.fillStyle = '#94a3b8';
      c.beginPath(); c.moveTo(0, H * 0.25); for (let i = 0; i <= 8; i++) c.lineTo((W * i) / 8, H * (i % 2 ? 0.06 : 0.18)); c.lineTo(W, H * 0.25); c.fill();
      c.fillStyle = '#fff';
      c.beginPath(); for (let i = 1; i <= 7; i += 2) { const x = (W * i) / 8; c.moveTo(x - W * 0.03, H * 0.1); c.lineTo(x, H * 0.06); c.lineTo(x + W * 0.03, H * 0.1); } c.fill();
      const snow = c.createLinearGradient(0, H * 0.25, 0, H); snow.addColorStop(0, '#f1f5f9'); snow.addColorStop(1, '#dbeafe');
      c.fillStyle = snow; c.fillRect(0, H * 0.25, W, H);
      c.strokeStyle = 'rgba(148,163,184,.25)'; c.lineWidth = 2;
      for (let i = 0; i < 14; i++) { const y = H * 0.25 + ((i * 90 + scroll) % (H * 0.8)); c.beginPath(); c.moveTo(W * 0.1, y); c.quadraticCurveTo(W / 2, y + 30, W * 0.9, y); c.stroke(); }
      c.fillStyle = '#fff';
      for (const f of flakes) { const y = ((f.y + t * f.s) % 1) * H; c.beginPath(); c.arc(f.x * W + Math.sin(t + f.y * 10) * 10, y, f.r, 0, Math.PI * 2); c.fill(); }
    },
  };
}
