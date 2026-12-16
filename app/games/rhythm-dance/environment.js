/** Beat Dance scenery: pulsing equaliser city skyline. pulse = 0..1 beat envelope. */
export function createEnvironment() {
  const bars = Array.from({ length: 48 }, (_, i) => ({ h: 0.2 + Math.random() * 0.5, f: 1 + (i % 5) }));
  return {
    draw(c, W, H, t, pulse = 0) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f0524'); g.addColorStop(1, '#3b0764');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      const bw = W / bars.length;
      bars.forEach((b, i) => {
        const h = H * 0.35 * (b.h * 0.6 + 0.4 * Math.abs(Math.sin(t * b.f + i)) ) * (0.75 + pulse * 0.5);
        c.fillStyle = `hsla(${270 + (i / bars.length) * 80}, 90%, ${55 + pulse * 15}%, .35)`;
        c.fillRect(i * bw + 2, H - h, bw - 4, h);
      });
      c.fillStyle = `rgba(232,121,249,${0.05 + pulse * 0.12})`; c.fillRect(0, 0, W, H);
    },
  };
}
