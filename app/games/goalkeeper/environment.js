/** Goal Keeper scenery: stadium, crowd, pitch and goal frame. Returns the goal rectangle. */
export function createEnvironment() {
  return {
    goal(W, H) { return { x: W * 0.12, y: H * 0.14, w: W * 0.76, h: H * 0.62 }; },
    draw(c, W, H, t) {
      const sky = c.createLinearGradient(0, 0, 0, H * 0.3); sky.addColorStop(0, '#0b1a3a'); sky.addColorStop(1, '#1e3a8a');
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 220; i++) { const x = (i * 71) % W; const y = H * 0.02 + ((i * 37) % (H * 0.18)); c.fillStyle = ['#ef4444', '#f8fafc', '#facc15', '#22c55e'][i % 4]; c.globalAlpha = 0.35 + 0.3 * Math.abs(Math.sin(t * 4 + i)); c.fillRect(x, y, 5, 7); }
      c.globalAlpha = 1;
      const pitch = c.createLinearGradient(0, H * 0.2, 0, H); pitch.addColorStop(0, '#15803d'); pitch.addColorStop(1, '#166534');
      c.fillStyle = pitch; c.fillRect(0, H * 0.22, W, H);
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)'; c.fillRect(0, H * (0.22 + i * 0.1), W, H * 0.1); }
      const g = this.goal(W, H);
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1;
      for (let x = g.x; x <= g.x + g.w; x += 26) { c.beginPath(); c.moveTo(x, g.y); c.lineTo(x, g.y + g.h); c.stroke(); }
      for (let y = g.y; y <= g.y + g.h; y += 26) { c.beginPath(); c.moveTo(g.x, y); c.lineTo(g.x + g.w, y); c.stroke(); }
      c.strokeStyle = '#f8fafc'; c.lineWidth = 14; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(g.x, g.y + g.h); c.lineTo(g.x, g.y); c.lineTo(g.x + g.w, g.y); c.lineTo(g.x + g.w, g.y + g.h); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, g.y + g.h); c.lineTo(W, g.y + g.h); c.stroke();
    },
  };
}
