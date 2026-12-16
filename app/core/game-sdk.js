/**
 * Platform side of the Game SDK: a bridge between the shared Motion Engine and ONE game iframe.
 * The game side is app/sdk/motion-sdk.js. Protocol: app/sdk/protocol.js · docs/GAME_SDK.md.
 *
 * Isolation: every game runs in its own iframe (own document, own JS realm, own CSS). It can only
 * talk to the platform through these messages, so game code cannot break the store.
 */
import { on } from './events.js';
import { TO_GAME, TO_PLATFORM, msg, isMsg, PROTOCOL_VERSION } from '../sdk/protocol.js';

export class GameBridge {
  constructor(iframe, game, initData) {
    this.iframe = iframe;
    this.game = game;
    this.initData = initData;
    this.handlers = new Map();
    this.unsub = [];
    this.ready = false;
    this.started = false;
    this.paused = false;
    this.wantsHands = game.capabilities.includes('hands');
    this.wantsPose = game.capabilities.includes('pose');
    this.onMessage = (e) => this.receive(e);
  }

  attach() {
    window.addEventListener('message', this.onMessage);
    this.unsub.push(on('motion:frame', (f) => {
      if (!this.ready || this.paused) return;
      const data = { t: f.t };
      if (this.wantsHands) data.hands = f.hands;
      if (this.wantsPose) data.pose = f.pose;
      this.send(TO_GAME.FRAME, data);
    }));
    this.unsub.push(on('gesture:event', (g) => { if (this.ready && this.started && !this.paused) this.send(TO_GAME.GESTURE, g); }));
    this.unsub.push(on('motion:status', (s) => { if (this.ready) this.send(TO_GAME.TRACKING, { hands: s.hands, pose: s.pose }); }));
    return this;
  }

  receive(e) {
    if (e.source !== this.iframe.contentWindow || !isMsg(e.data)) return;
    const { type, data } = e.data;
    if (type === TO_PLATFORM.READY) {
      if (data?.protocol && data.protocol !== PROTOCOL_VERSION) console.warn(`[game] ${this.game.id} uses protocol ${data.protocol}, platform ${PROTOCOL_VERSION}`);
      this.ready = true;
      this.send(TO_GAME.INIT, this.initData);
    }
    for (const fn of this.handlers.get(type) || []) fn(data || {});
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return this;
  }

  send(type, data) {
    try { this.iframe.contentWindow?.postMessage(msg(type, data), location.origin); } catch { /* iframe gone */ }
  }

  start() { this.started = true; this.paused = false; this.send(TO_GAME.START, {}); }
  pause() { if (!this.paused) { this.paused = true; this.send(TO_GAME.PAUSE, {}); } }
  resume() { if (this.paused) { this.paused = false; this.send(TO_GAME.RESUME, {}); } }
  setLang(lang) { this.initData.lang = lang; this.send(TO_GAME.LANG, { lang }); }

  destroy() {
    window.removeEventListener('message', this.onMessage);
    for (const u of this.unsub) u();
    this.unsub = [];
    this.handlers.clear();
  }
}

export { TO_PLATFORM };
