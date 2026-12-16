/**
 * Gesture controller — turns hand frames into platform actions.
 *
 * mode 'ui'   : the hand cursor drives the page (hover, pinch = click, dwell, swipe = carousel,
 *               pinch-and-drag = scroll, fist hold = Back, palm hold = configurable)
 * mode 'game' : no cursor; recognised gestures are forwarded to the running game (gesture:event);
 *               fist hold opens the pause menu (gesture:back)
 *
 * Mouse and keyboard always keep working (fallback for setup / accessibility).
 */
import { on, emit } from './events.js';
import { settings } from './settings.js';
import { config } from './config.js';
import { GestureRecognizer, mapToScreen, LM } from './gesture-recognizer.js';
import { OneEuro, cursorFilterParams } from './smoothing.js';
import { GestureCursor } from './gesture-cursor.js';
import { motionEngine } from './motion-engine.js';
import { t } from './i18n.js';

const CLICKABLE = 'button:not([disabled]), a[href], [data-g], input:not([disabled]), select, [role="button"], summary';

class GestureController {
  constructor() {
    this.enabled = false;
    this.mode = 'ui';
    this.paused = false;
    this.cursor = null;
    this.recognizer = new GestureRecognizer();
    this.fx = new OneEuro(); this.fy = new OneEuro();
    this.pos = { x: innerWidth / 2, y: innerHeight / 2 };
    this.history = [];
    this.target = null; this.dwellStart = 0; this.dwellDone = null;
    this.lastClick = 0;
    this.pinch = null;
    this.handLabel = null;
    this.visible = false;
    this.unsub = [];
    this.source = 'hand';
  }

  attach() {
    if (!this.cursor) this.cursor = new GestureCursor();
    this.applySettings();
    if (!this.unsub.length) {
      this.unsub.push(on('motion:frame', (f) => this.onFrame(f)));
      this.unsub.push(on('settings:change', () => this.applySettings()));
    }
  }

  /**
   * Pose games: the player stands ~2 m away, where fingers are hard to track. While a pose game is
   * paused, the raised wrist (from the pose model) becomes the cursor and buttons are activated by dwell.
   */
  usePoseSource(onOff) {
    this.attach();
    this.source = onOff ? 'pose' : 'hand';
    this.fx.reset(); this.fy.reset();
    if (!onOff && !this.enabled) { this.cursor.show(false); this.setTarget(null); this.visible = false; }
  }

  async enable() {
    this.attach();
    await motionEngine.require('nav', { hands: true });
    this.enabled = true;
    document.body.classList.add('gesture-on');
    emit('gesture:enabled', true);
  }

  disable() {
    this.enabled = false;
    motionEngine.release('nav');
    this.cursor?.show(false);
    this.setTarget(null);
    document.body.classList.remove('gesture-on');
    emit('gesture:enabled', false);
  }

  setMode(mode) {
    this.mode = mode;
    this.setTarget(null);
    this.pinch = null;
    this.visible = false;
    if (mode === 'game') this.cursor?.show(false);
  }

  applySettings() {
    const s = settings();
    const g = config().gestures;
    this.recognizer.setOptions({
      pinchEnter: g.pinchEnter, pinchExit: g.pinchExit, pinchSensitivity: s.pinchSensitivity,
      swipeMinDistance: g.swipeMinDistance, swipeMaxMs: g.swipeMaxMs, swipeCooldownMs: g.swipeCooldownMs,
      palmHoldMs: g.palmHoldMs, fistHoldMs: g.fistHoldMs,
    });
    const p = cursorFilterParams(s.pointerSmoothing);
    for (const f of [this.fx, this.fy]) { f.minCutoff = p.minCutoff; f.beta = p.beta; }
  }

  pickHand(hands) {
    if (!hands?.length) return null;
    const same = hands.find((h) => h.handedness === this.handLabel);
    if (same) return same;
    const right = hands.find((h) => h.handedness === 'Right');
    const h = right || hands[0];
    this.handLabel = h.handedness;
    return h;
  }

  onFrame(frame) {
    if (this.source === 'pose') { this.onPoseFrame(frame); return; }
    if (!this.enabled) return;
    const hand = this.pickHand(frame.hands);
    const t0 = frame.t;
    const { events, state } = this.recognizer.update(hand ? hand.landmarks : null, t0);

    if (!hand) {
      if (this.visible) { this.visible = false; this.cursor.show(false); this.setTarget(null); emit('gesture:hand', false); }
      this.pinch = null;
      this.handLabel = null;
      return;
    }
    if (!this.visible && this.mode === 'ui') { this.visible = true; this.fx.reset(); this.fy.reset(); emit('gesture:hand', true); }

    // Cursor position: index fingertip mapped through the calibrated reach box, One-Euro smoothed.
    const s = settings();
    const raw = mapToScreen(hand.landmarks[LM.indexTip], s.reach, innerWidth, innerHeight);
    this.pos = { x: this.fx.filter(raw.x, t0), y: this.fy.filter(raw.y, t0) };
    this.history.push({ ...this.pos, t: t0 });
    while (this.history.length && t0 - this.history[0].t > 250) this.history.shift();

    for (const e of events) emit('gesture:event', { type: e, hand: hand.handedness, x: this.pos.x / innerWidth, y: this.pos.y / innerHeight });

    if (this.mode === 'game') {
      if (events.includes('fistHold')) emit('gesture:back', { source: 'gesture' });
      if (events.includes('palmHold')) emit('gesture:palm', { source: 'gesture' });
      return;
    }

    this.cursor.show(true);
    this.cursor.move(this.pos.x, this.pos.y);
    this.cursor.setPinching(state.pinching);

    if (events.includes('palmHold')) this.onPalm();
    if (this.paused) { this.setTarget(null); this.cursor.progress(state.palmProgress, 'palm'); return; }
    if (events.includes('fistHold')) { this.cursor.say(t('gesture.back')); emit('gesture:back', { source: 'gesture' }); }
    if (events.includes('swipeLeft') || events.includes('swipeRight')) this.onSwipe(events.includes('swipeRight') ? 1 : -1);

    // Pinch: click on release if the hand did not drag; drag = scroll.
    if (events.includes('pinchStart')) {
      const ago = this.history.find((p) => t0 - p.t <= 120) || this.pos;
      this.pinch = { x0: this.pos.x, y0: this.pos.y, sx: ago.x, sy: ago.y, target: this.hit(ago.x, ago.y), dragging: false, lastY: this.pos.y, lastX: this.pos.x };
      if (this.pinch.target?.matches('input[type=range]')) this.dragRange(this.pinch.target, this.pos.x);
    }
    if (this.pinch && state.pinching) this.onPinchMove();
    if (events.includes('pinchEnd') && this.pinch) {
      const p = this.pinch; this.pinch = null;
      if (!p.dragging && p.target && !p.target.matches('input[type=range]')) this.activate(p.target, t0);
    }

    // Hover + dwell.
    const target = this.pinch ? this.pinch.target : this.hit(this.pos.x, this.pos.y);
    this.setTarget(target, t0);
    let ring = 0; let kind = 'dwell';
    if (state.fistProgress > 0.15) { ring = state.fistProgress; kind = 'back'; }
    else if (state.palmProgress > 0.15) { ring = state.palmProgress; kind = 'palm'; }
    else if (target && s.dwellEnabled && !this.pinch && !target.hasAttribute('data-g-nodwell') && this.dwellDone !== target && !target.matches('input[type=range]')) {
      ring = (t0 - this.dwellStart) / s.dwellMs;
      if (ring >= 1) { this.dwellDone = target; ring = 0; this.activate(target, t0); }
    }
    this.cursor.progress(ring, kind);
    if (!target && !this.pinch) this.edgeScroll();
  }

  onPoseFrame(frame) {
    const lm = frame.pose?.landmarks;
    if (this.mode !== 'ui' || !lm) { if (this.visible) { this.visible = false; this.cursor.show(false); this.setTarget(null); } return; }
    // The higher (raised) wrist is the pointer: 16 = right wrist, 15 = left wrist.
    const w = (lm[16].visibility ?? 1) > 0.5 && lm[16].y <= lm[15].y ? lm[16] : lm[15];
    if ((w.visibility ?? 1) < 0.5) { this.cursor.show(false); this.setTarget(null); return; }
    const raw = mapToScreen(w, { minX: 0.12, maxX: 0.88, minY: 0.12, maxY: 0.72 }, innerWidth, innerHeight);
    const t0 = frame.t;
    this.pos = { x: this.fx.filter(raw.x, t0), y: this.fy.filter(raw.y, t0) };
    this.visible = true;
    this.cursor.show(true); this.cursor.move(this.pos.x, this.pos.y);
    const target = this.hit(this.pos.x, this.pos.y);
    this.setTarget(target, t0);
    let ring = 0;
    if (target && this.dwellDone !== target) {
      ring = (t0 - this.dwellStart) / Math.max(1200, settings().dwellMs);
      if (ring >= 1) { this.dwellDone = target; ring = 0; this.activate(target, t0); }
    }
    this.cursor.progress(ring, 'dwell');
  }

  hit(x, y) {
    const n = document.elementFromPoint(x, y);
    const c = n?.closest?.(CLICKABLE);
    if (!c || c.closest('[aria-hidden="true"]') || c.closest('.g-cursor')) return null;
    return c;
  }

  setTarget(target, t0 = performance.now()) {
    if (target === this.target) return;
    this.target?.classList.remove('g-hover');
    this.target = target;
    this.dwellStart = t0;
    if (target !== this.dwellDone) this.dwellDone = null;
    if (target) target.classList.add('g-hover');
    this.cursor?.setHover(!!target);
  }

  activate(target, t0) {
    if (t0 - this.lastClick < settings().clickCooldownMs) return;
    this.lastClick = t0;
    this.cursor.pulse();
    emit('gesture:click', { target });
    if (target.matches('input[type=text], input[type=search], input:not([type]), textarea')) { target.focus(); emit('keyboard:request', target); return; }
    if (target.matches('select')) { target.focus(); this.cycleSelect(target); return; }
    if (target.matches('input[type=checkbox], input[type=radio]')) { target.click(); return; }
    target.click();
  }

  cycleSelect(sel) {
    sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  dragRange(input, x) {
    const r = input.getBoundingClientRect();
    let f = (x - r.left) / r.width;
    if (getComputedStyle(input).direction === 'rtl') f = 1 - f;
    const min = Number(input.min || 0); const max = Number(input.max || 100); const step = Number(input.step || 1);
    const v = Math.round((min + Math.min(1, Math.max(0, f)) * (max - min)) / step) * step;
    if (String(v) !== input.value) {
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  onPinchMove() {
    const p = this.pinch;
    if (p.target?.matches('input[type=range]')) { this.dragRange(p.target, this.pos.x); return; }
    const dx = this.pos.x - p.x0; const dy = this.pos.y - p.y0;
    if (!p.dragging && Math.hypot(dx, dy) > 40) p.dragging = true;
    if (p.dragging) {
      const car = p.target?.closest?.('[data-carousel]') || document.elementFromPoint(p.x0, p.y0)?.closest?.('[data-carousel]');
      const ddx = this.pos.x - p.lastX; const ddy = this.pos.y - p.lastY;
      if (car && Math.abs(dx) > Math.abs(dy)) car.querySelector('.carousel-track')?.scrollBy({ left: -ddx * 1.5 });
      else scroller().scrollBy({ top: -ddy * 1.8 });
      p.lastX = this.pos.x; p.lastY = this.pos.y;
    }
  }

  edgeScroll() {
    const zone = innerHeight * 0.09;
    const sc = scroller();
    if (this.pos.y > innerHeight - zone) sc.scrollBy({ top: 14 });
    else if (this.pos.y < zone + 60 && this.pos.y > 64 && sc.scrollTop > 0) sc.scrollBy({ top: -14 });
  }

  onSwipe(dir) {
    if (!settings().swipeEnabled) return;
    const under = document.elementFromPoint(this.pos.x, this.pos.y)?.closest?.('[data-carousel]');
    let car = under;
    if (!car) {
      let best = Infinity;
      for (const c of document.querySelectorAll('[data-carousel]')) {
        const r = c.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const dist = Math.abs((r.top + r.bottom) / 2 - this.pos.y);
        if (dist < best) { best = dist; car = c; }
      }
    }
    this.cursor.say(dir > 0 ? t('gesture.next') : t('gesture.previous'));
    if (car?._step) car._step(dir);
    emit('gesture:swipe', { dir });
  }

  onPalm() {
    const action = settings().palmAction;
    if (action === 'none') return;
    if (action === 'home') { emit('gesture:home', {}); this.cursor.say(t('nav.home')); return; }
    this.paused = !this.paused;
    this.cursor.setPaused(this.paused);
    this.cursor.say(this.paused ? t('gesture.paused') : t('gesture.resumed'), 1500);
    emit('gesture:paused', this.paused);
  }
}

function scroller() { return document.scrollingElement || document.documentElement; }

export const gestureController = new GestureController();
