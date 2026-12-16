/** Bubble Letters scenery: friendly underwater scene with light rays and seaweed. */
import { rand } from '../_kit/kit.js';

export function createEnvironment() {
  const weeds = Array.from({ length: 14 }, (_, i) => ({ x: i / 13, h: rand(0.12, 0.3), p: rand(0, 6), c: i % 2 ? '#16a34a' : '#22c55e' }));
  const fish = Array.from({ length: 5 }, () => ({ x: Math.random(), y: rand(0.2, 0.7), s: rand(0.03, 0.07), c: ['#fb923c', '#facc15', '#f472b6'][Math.floor(Math.random() * 3)] }));
  return {
    draw(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#22d3ee'); g.addColorStop(0.5, '#0e7490'); g.addColorStop(1, '#083344');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(255,255,255,.05)'; const x = W * (0.1 + i * 0.2) + Math.sin(t * 0.3 + i) * 40; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x + 220, H); c.lineTo(x + 100, H); c.fill(); }
      for (const f of fish) {
        const x = ((f.x + t * f.s) % 1.2 - 0.1) * W; const y = f.y * H + Math.sin(t + f.x * 9) * 12;
        c.fillStyle = f.c; c.beginPath(); c.ellipse(x, y, 24, 13, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.moveTo(x - 20, y); c.lineTo(x - 38, y - 12); c.lineTo(x - 38, y + 12); c.fill();
        c.fillStyle = '#111'; c.beginPath(); c.arc(x + 12, y - 3, 3, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#d6b77a'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.93); c.quadraticCurveTo(W / 2, H * 0.88, W, H * 0.94); c.lineTo(W, H); c.fill();
      for (const w of weeds) {
        c.strokeStyle = w.c; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath();
        const x = w.x * W; c.moveTo(x, H);
        for (let k = 1; k <= 6; k++) c.lineTo(x + Math.sin(t * 1.4 + w.p + k * 0.6) * 10 * k / 3, H - (w.h * H * k) / 6);
        c.stroke();
      }
    },
  };
}
