/** Scenery for __TITLE__ — draw the background here. */
export function createEnvironment() {
  return {
    draw(c, W, H) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0f172a'); g.addColorStop(1, '#134e4a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    },
  };
}
