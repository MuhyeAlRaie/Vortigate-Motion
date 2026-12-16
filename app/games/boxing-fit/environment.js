/** Boxing Fit scenery: boxing ring with ropes, crowd lights and spotlights. */
export function createEnvironment() {
  return {
    draw(c, W, H, t) {
      const g = c.createRadialGradient(W / 2, H * 0.35, 60, W / 2, H * 0.5, W * 0.8);
      g.addColorStop(0, '#3b0d0d'); g.addColorStop(1, '#0a0405');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { const x = (i * 97) % W; const y = H * 0.12 + ((i * 53) % (H * 0.25)); c.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * Math.abs(Math.sin(t * 3 + i))})`; c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#1e3a8a'; c.beginPath(); c.moveTo(0, H); c.lineTo(W * 0.1, H * 0.72); c.lineTo(W * 0.9, H * 0.72); c.lineTo(W, H); c.fill();
      c.fillStyle = '#2563eb'; c.beginPath(); c.moveTo(W * 0.12, H * 0.74); c.lineTo(W * 0.88, H * 0.74); c.lineTo(W * 0.97, H); c.lineTo(W * 0.03, H); c.fill();
      for (let k = 0; k < 3; k++) { c.strokeStyle = ['#ef4444', '#f8fafc', '#3b82f6'][k]; c.lineWidth = 6; c.beginPath(); c.moveTo(0, H * (0.5 + k * 0.08)); c.lineTo(W, H * (0.5 + k * 0.08)); c.stroke(); }
      c.fillStyle = '#e5e7eb'; c.fillRect(W * 0.04, H * 0.45, 18, H * 0.4); c.fillRect(W * 0.96 - 18, H * 0.45, 18, H * 0.4);
    },
  };
}
