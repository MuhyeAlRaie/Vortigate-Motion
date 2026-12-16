/** Move Match scenery: neon stage with spotlights and a floor grid. */
export function createEnvironment() {
  return {
    draw(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#12062b'); g.addColorStop(1, '#2a0d47');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) {
        const x = W * (0.15 + i * 0.23) + Math.sin(t * 0.7 + i) * 60;
        const sg = c.createLinearGradient(x, 0, x, H);
        sg.addColorStop(0, `hsla(${280 + i * 30}, 90%, 65%, .22)`); sg.addColorStop(1, 'hsla(280, 90%, 65%, 0)');
        c.fillStyle = sg; c.beginPath(); c.moveTo(x - 20, 0); c.lineTo(x + 20, 0); c.lineTo(x + 180, H); c.lineTo(x - 180, H); c.fill();
      }
      const fy = H * 0.78;
      c.strokeStyle = 'rgba(192,132,252,.25)'; c.lineWidth = 1;
      for (let i = 0; i <= 12; i++) { const y = fy + (H - fy) * (i / 12) ** 1.8; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(W / 2 + i * 40, fy); c.lineTo(W / 2 + i * 200, H); c.stroke(); }
    },
  };
}
