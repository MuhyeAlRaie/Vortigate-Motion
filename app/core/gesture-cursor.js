/** The on-screen hand cursor: position, hover/dwell ring, pinch pulse, hold progress, gesture labels. */
import { el } from './ui.js';

const R = 22; const C = 2 * Math.PI * R;

export class GestureCursor {
  constructor() {
    this.node = el('div', { class: 'g-cursor hidden', 'aria-hidden': 'true' });
    this.node.innerHTML = `
      <svg viewBox="0 0 60 60" width="60" height="60">
        <circle class="g-ring-bg" cx="30" cy="30" r="${R}"/>
        <circle class="g-ring" cx="30" cy="30" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
      </svg>
      <span class="g-dot"></span>
      <span class="g-label"></span>`;
    this.ring = this.node.querySelector('.g-ring');
    this.label = this.node.querySelector('.g-label');
    document.body.appendChild(this.node);
    this.labelTimer = null;
  }
  show(v) { this.node.classList.toggle('hidden', !v); }
  move(x, y) { this.node.style.transform = `translate3d(${x - 30}px, ${y - 30}px, 0)`; }
  progress(p, kind = 'dwell') {
    this.ring.style.strokeDashoffset = String(C * (1 - Math.max(0, Math.min(1, p))));
    this.node.dataset.ring = p > 0 ? kind : '';
  }
  setPinching(v) { this.node.classList.toggle('pinching', v); }
  setHover(v) { this.node.classList.toggle('hovering', v); }
  setPaused(v) { this.node.classList.toggle('paused', v); }
  pulse() { this.node.classList.remove('pulse'); void this.node.offsetWidth; this.node.classList.add('pulse'); }
  say(text, ms = 900) {
    this.label.textContent = text;
    this.node.classList.add('labelled');
    clearTimeout(this.labelTimer);
    this.labelTimer = setTimeout(() => this.node.classList.remove('labelled'), ms);
  }
}
