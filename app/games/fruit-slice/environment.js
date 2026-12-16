/** Fruit Blade scenery: wooden dojo wall with warm light. */
export function createEnvironment() {
  return {
    draw(c, W, H) {
      const g = c.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H * 0.5, Math.max(W, H) * 0.8);
      g.addColorStop(0, '#7c4a24'); g.addColorStop(1, '#2b160a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3;
      for (let x = 0; x < W; x += 120) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      c.strokeStyle = 'rgba(255,200,140,.06)'; c.lineWidth = 1;
      for (let y = 20; y < H; y += 34) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + 8, W * 0.6, y - 8, W, y + 4); c.stroke(); }
    },
  };
}
