/**
 * Universal game launcher (#/play/<id>).
 *
 *  1 enabled?  2 subscription / demo rules  3 browser + device compatibility  4 tracking requirements
 *  5 camera (user click)  6 only the MediaPipe model the game needs  7 body/hand check (calibration)
 *  8 load the game in an isolated iframe  9 fullscreen when requested  10 countdown → start
 *
 * In-game: pause menu (fist hold · open palm · crossed arms for body games · Esc), restart, exit,
 * tracking-lost notice, session timer (demo / plan), result screen.
 */
import { el, icon, toast } from './ui.js';
import { t, bi, lang } from './i18n.js';
import { on, emit } from './events.js';
import { settings } from './settings.js';
import { motionEngine } from './motion-engine.js';
import { gestureController } from './gesture-controller.js';
import { cameraStatus } from './camera-manager.js';
import { checkDevice, gameCompatibility } from './device-check.js';
import { GameBridge, TO_PLATFORM } from './game-sdk.js';
import { livePreview } from './camera-preview.js';
import { accessProvider } from './access-provider.js';
import { recordPlay, recordScore, getLibrary } from './game-manager.js';
import { navigate } from './app-router.js';
import { ctx, getGame, accessOf, contactUrl, isDemo } from '../store/context.js';

let session = null;

/** Called by the router whenever the route leaves #/play. */
export function leavePlay() { if (session) session.destroy(); }
export function isPlaying() { return !!session; }

export function renderPlay(view, { params }) {
  leavePlay();
  const game = getGame(params.id);
  const stage = el('div', { class: 'play-stage' });
  view.appendChild(stage);
  document.body.classList.add('playing');

  if (!game || !ctx.access.has(game.id)) return fail(stage, 'notFound');
  const a = accessOf(game.id);
  if (!a.playable) { navigate(`/game/${game.id}`, { replace: true }); return; }
  const lic = accessProvider.license();
  if (!lic.ok) { location.reload(); return; }
  if (isDemo() && !accessProvider.demoCanStart()) return demoLimit(stage, game);

  const compat = gameCompatibility(game, checkDevice());
  session = new PlaySession(stage, game, compat);
  session.prepare();
}

function fail(stage, key, detail = '') {
  stage.replaceChildren(screen('alert', t(`play.${key}Title`), t(`play.${key}Text`), [
    detail ? el('pre', { class: 'gate-detail' }, detail) : null,
    el('div', { class: 'btn-row' }, el('a', { class: 'btn btn-primary btn-lg', href: '#/store', 'data-g': '' }, icon('store', 18), t('nav.store'))),
  ]));
}

function demoLimit(stage, game) {
  stage.replaceChildren(screen('clock', t('play.demoLimitTitle'), t('play.demoLimitText', { n: ctx.client.demo.maxSessionsPerDay }), [
    el('div', { class: 'btn-row' },
      el('a', { class: 'btn btn-primary btn-lg', href: '#/subscription', 'data-g': '' }, icon('crown', 18), t('common.getFullVersion')),
      el('a', { class: 'btn btn-secondary btn-lg', href: `#/game/${game.id}`, 'data-g': '' }, t('common.back'))),
  ]));
}

function screen(iconName, title, text, extra = []) {
  return el('div', { class: 'play-screen' }, el('div', { class: 'play-card' },
    el('div', { class: 'play-icon' }, icon(iconName, 42)), el('h1', {}, title), text ? el('p', { class: 'lead' }, text) : null, ...extra));
}

class PlaySession {
  constructor(stage, game, compat) {
    this.stage = stage; this.game = game; this.compat = compat;
    this.unsub = [];
    this.bridge = null; this.iframe = null;
    this.state = 'prepare';
    this.score = 0;
    this.limitSec = ctx.client.sessionMinutes ? ctx.client.sessionMinutes * 60 : null;
    this.elapsed = 0; this.lastTick = 0; this.timer = null;
    this.lostSince = 0; this.lostNotice = null;
    this.cross = 0;
    this.needsHands = game.capabilities.includes('hands');
    this.needsPose = game.capabilities.includes('pose');
    this.save = ctx.client.features.saveResults !== false;
    this.players = 1;
    this.onKey = (e) => {
      if (this.state !== 'playing' && this.state !== 'paused') return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); e.stopImmediatePropagation(); this.togglePause(); }
    };
    window.addEventListener('keydown', this.onKey, true);
  }

  /* ---------- 3 + 4: requirements screen ---------- */
  prepare() {
    const g = this.game;
    const fs = el('input', { type: 'checkbox', checked: settings().autoFullscreen || document.fullscreenElement != null });
    const issues = this.compat.issues.filter((i) => i !== 'slow-device');
    const reqs = [
      el('li', {}, icon(g.tracking === 'hand' ? 'hand' : 'body', 18), t(`play.req_${g.tracking}`)),
      g.requirements?.distanceMeters ? el('li', {}, icon('maximize', 18), t('play.reqDistance', { n: g.requirements.distanceMeters })) : null,
      el('li', {}, icon('zap', 18), t('play.reqLight')),
      this.limitSec ? el('li', {}, icon('clock', 18), t('play.reqTime', { n: Math.round(this.limitSec / 60) })) : null,
      ...this.compat.issues.map((k) => el('li', { class: 'bad' }, icon('x', 18), t(`compat.${k}`))),
      ...this.compat.warnings.filter((k) => k !== 'distance').map((k) => el('li', { class: 'warn' }, icon('alert', 18), t(`compat.${k}`))),
      g.tracking === 'full-body' ? el('li', { class: 'warn' }, icon('camera', 18), t('compat.externalWebcam')) : null,
    ];
    const start = el('button', { class: 'btn btn-primary btn-xl', type: 'button', disabled: issues.length > 0 }, icon('play', 24), t('play.start'));
    let choice = null;
    if (g.players.max >= 2) {
      const btns = [1, 2].map((n) => el('button', { class: `player-opt${n === this.players ? ' active' : ''}`, type: 'button', onclick: () => {
        this.players = n; for (const b of btns) b.classList.toggle('active', b === btns[n - 1]);
      } }, icon(n === 1 ? 'user' : 'users', 30), el('span', {}, t(`play.players${n}`))));
      choice = el('div', { class: 'player-choice' }, el('p', { class: 'muted' }, t('play.playersTitle')), el('div', { class: 'player-opts' }, ...btns));
    }
    start.addEventListener('click', () => {
      if (fs.checked && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      this.loadTracking();
    });
    this.stage.replaceChildren(el('div', { class: 'play-screen with-art', style: { backgroundImage: `url("${this.game.base}${g.banner || g.thumbnail}")` } },
      el('div', { class: 'play-card' },
        el('p', { class: 'kicker' }, t('play.getReady')),
        el('h1', {}, bi(g.title)),
        el('ul', { class: 'check-list' }, ...reqs),
        choice,
        el('label', { class: 'check' }, fs, el('span', {}, t('play.fullscreen'))),
        el('div', { class: 'btn-row' }, start,
          el('a', { class: 'btn btn-ghost btn-lg', href: `#/game/${g.id}`, 'data-g': '' }, t('common.back'))),
        cameraStatus().status !== 'on' ? el('p', { class: 'muted small' }, icon('shield', 14), ' ', t('play.cameraNote')) : null)));
  }

  /* ---------- 5 + 6: camera + only the needed model ---------- */
  async loadTracking() {
    this.state = 'loading';
    const what = this.needsPose ? t('play.loadingBody') : t('play.loadingHands');
    this.stage.replaceChildren(screen('cpu', t('play.loading'), what, [el('div', { class: 'spinner' })]));
    try {
      if (this.needsHands) await gestureController.enable(); // pinch / fist / palm for hand games
      else {
        gestureController.attach();
        // Body games: pause the hand model used by gesture navigation (lighter for the device).
        if (motionEngine.has('nav')) { this.suspendedNav = true; motionEngine.release('nav'); }
      }
      await motionEngine.require('game', { hands: this.needsHands, pose: this.needsPose, players: this.players });
    } catch (err) {
      return this.cameraError(err);
    }
    this.bodyCheck();
  }

  cameraError(err) {
    const st = cameraStatus().status;
    const key = st === 'denied' ? 'denied' : st === 'unavailable' ? 'unavailable' : 'model';
    this.stage.replaceChildren(screen('alert', t(`play.err_${key}Title`), t(`play.err_${key}Text`), [
      el('ul', { class: 'check-list' }, ...['tip1', 'tip2', 'tip3', 'tip4'].map((k) => el('li', {}, icon('info', 16), t(`troubleshoot.${k}`)))),
      key === 'model' ? el('pre', { class: 'gate-detail' }, String(err?.message || err)) : null,
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: () => this.loadTracking() }, icon('refresh', 18), t('common.retry')),
        el('a', { class: 'btn btn-secondary btn-lg', href: `#/game/${this.game.id}`, 'data-g': '' }, t('common.back'))),
    ]));
  }

  /* ---------- 7: is the player visible? ---------- */
  bodyCheck() {
    this.state = 'check';
    const need = this.needsPose
      ? (this.game.tracking === 'full-body' ? [0, 11, 12, 23, 24, 25, 26, 27, 28] : [0, 11, 12, 23, 24])
      : null;
    const msg = el('p', { class: 'lead' }, this.players === 2 ? t('play.check_two') : this.needsPose ? t(`play.check_${this.game.tracking}`) : t('play.check_hand'));
    const bar = el('div', { class: 'progress' }, el('span'));
    let okSince = 0;
    const preview = livePreview({ width: 480, height: 360, cls: 'check' });
    const skip = el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { off(); this.loadGame(); } }, t('play.skipCheck'));
    this.stage.replaceChildren(screen('target', t('play.checkTitle'), '', [preview, msg, bar, el('div', { class: 'btn-row' }, skip)]));
    const off = on('motion:frame', (f) => {
      if (!preview.isConnected) { off(); return; }
      let ok;
      const bodyOk = (lm) => need.every((i) => (lm[i].visibility ?? 1) > 0.55 && lm[i].y < 1 && lm[i].y > 0);
      if (need) ok = !!f.pose && (f.pose.players || [f.pose.landmarks]).filter(bodyOk).length >= this.players;
      else ok = this.players === 2 ? f.hands.some((h) => h.player === 0) && f.hands.some((h) => h.player === 1) : f.hands.length > 0;
      if (ok) { okSince = okSince || f.t; } else okSince = 0;
      const p = okSince ? Math.min(1, (f.t - okSince) / 1200) : 0;
      bar.firstChild.style.width = `${p * 100}%`;
      msg.classList.toggle('ok', ok);
      if (p >= 1) { off(); this.loadGame(); }
    });
    this.unsub.push(off);
  }

  /* ---------- 8: isolated game iframe ---------- */
  loadGame() {
    this.state = 'starting';
    const g = this.game;
    this.iframe = el('iframe', {
      class: 'game-frame', title: bi(g.title), allow: 'autoplay; fullscreen', sandbox: 'allow-scripts allow-same-origin',
      src: `${g.base}${g.entry}?v=${encodeURIComponent(g.version)}`,
    });
    this.hud = this.buildHud();
    this.overlay = el('div', { class: 'play-overlay hidden' });
    this.stage.replaceChildren(this.iframe, this.hud, ...this.cameraCorners(), this.overlay);
    this.showOverlay(screen('cpu', t('play.loadingGame'), '', [el('div', { class: 'spinner' })]));
    gestureController.setMode('game');

    this.bridge = new GameBridge(this.iframe, g, {
      game: { id: g.id, title: g.title, version: g.version, tracking: g.tracking },
      lang: lang(), sound: settings().sound !== false,
      session: { timeLimitSec: this.limitSec, demo: isDemo() },
      players: { count: this.players, max: g.players.max },
      capabilities: g.capabilities,
    }).attach();
    const readyTimeout = setTimeout(() => { if (!this.bridge?.ready) this.crash(t('play.timeout')); }, 20000);
    this.bridge.on(TO_PLATFORM.READY, () => { clearTimeout(readyTimeout); this.countdown(); });
    this.wireBridge();
    this.iframe.addEventListener('error', () => this.crash('load error'));

    this.unsub.push(on('gesture:back', () => this.togglePause()));
    this.unsub.push(on('gesture:palm', () => { if (settings().palmAction === 'pause') this.togglePause(); }));
    this.unsub.push(on('motion:status', (s) => this.trackingStatus(s)));
    this.unsub.push(on('motion:frame', (f) => this.poseGestures(f)));
    this.unsub.push(on('lang:change', (l) => this.bridge?.setLang(l)));
  }

  wireBridge() {
    this.bridge.on(TO_PLATFORM.SCORE, ({ value, players }) => {
      this.score = value; this.playerScores = players || null;
      this.hudScore.textContent = players?.length === 2 ? `${t('play.p1')} ${players[0]} · ${t('play.p2')} ${players[1]}` : String(value);
    });
    this.bridge.on(TO_PLATFORM.END, (r) => this.finish(r));
    this.bridge.on(TO_PLATFORM.PAUSE, () => this.pause());
    this.bridge.on(TO_PLATFORM.EXIT, () => this.exit());
    this.bridge.on(TO_PLATFORM.ERROR, ({ message }) => this.crash(message));
  }

  /** Optional camera views in the top corners (config.json → "cameraPreview": "corners"). Local only. */
  cameraCorners() {
    if (this.game.cameraPreview !== 'corners') return [];
    const two = this.players === 2;
    const views = two ? [{ x0: 0, x1: 0.5 }, { x0: 0.5, x1: 1 }] : [null];
    return views.map((crop, i) => el('div', { class: `cam-corner ${i === 0 ? 'left' : 'right'}` },
      livePreview({ width: two ? 200 : 240, height: two ? 240 : 180, crop }),
      el('span', { class: `cam-tag p${i + 1}` }, two ? `${i + 1}P` : '1P')));
  }

  buildHud() {
    this.hudScore = el('span', { class: 'hud-score' }, '0');
    this.hudTime = el('span', { class: 'hud-time hidden' });
    this.hudTrack = el('span', { class: 'hud-track' });
    this.hudFps = el('span', { class: 'hud-fps hidden' });
    const pauseBtn = el('button', { class: 'hud-btn', type: 'button', 'aria-label': t('play.pause'), onclick: () => this.togglePause() }, icon('pause', 20));
    this.unsub.push(on('motion:status', (s) => {
      if (!settings().showFps) return;
      this.hudFps.classList.remove('hidden');
      this.hudFps.textContent = `${s.fps} fps · ${Math.round(s.inferMs)} ms`;
    }));
    if (this.game.hud === 'minimal') {
      return el('div', { class: 'play-hud minimal' }, pauseBtn, this.hudTrack, this.hudFps, this.hudTime, el('span', { class: 'hidden' }, this.hudScore));
    }
    return el('div', { class: 'play-hud' },
      pauseBtn,
      el('span', { class: 'hud-title' }, bi(this.game.title)),
      el('span', { class: 'hud-spacer' }),
      this.hudTrack, this.hudFps, this.hudTime,
      el('span', { class: 'hud-score-box' }, icon('trophy', 18), this.hudScore));
  }

  /* ---------- 10: countdown + start ---------- */
  countdown() {
    this.state = 'countdown';
    let n = 3;
    const num = el('div', { class: 'countdown' }, '3');
    this.showOverlay(el('div', { class: 'play-screen clear' }, num, el('p', { class: 'lead' }, t(`play.hint_${this.game.tracking}`))));
    const step = () => {
      if (this.state !== 'countdown') return;
      n -= 1;
      if (n > 0) { num.textContent = String(n); num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop'); setTimeout(step, 800); return; }
      num.textContent = t('play.go');
      setTimeout(() => this.begin(), 450);
    };
    setTimeout(step, 800);
  }

  begin() {
    if (this.state !== 'countdown') return;
    this.hideOverlay();
    this.state = 'playing';
    if (!this.started) {
      this.started = true;
      if (isDemo()) accessProvider.demoRegisterSession();
      recordPlay(ctx.client.id, this.game.id, { save: this.save });
      emit('game:start', { id: this.game.id });
    }
    this.bridge.start();
    this.lastTick = performance.now();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 250);
  }

  tick() {
    const now = performance.now();
    if (this.state === 'playing') this.elapsed += (now - this.lastTick) / 1000;
    this.lastTick = now;
    if (!this.limitSec) return;
    const left = Math.max(0, Math.ceil(this.limitSec - this.elapsed));
    this.hudTime.classList.remove('hidden');
    this.hudTime.classList.toggle('low', left <= 30);
    this.hudTime.replaceChildren(icon('clock', 16), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    if (left <= 0 && this.state === 'playing') this.timeUp();
  }

  trackingStatus(s) {
    const key = this.needsPose ? 'pose' : 'hands';
    const st = s[key];
    this.hudTrack.className = `hud-track ${st}`;
    this.hudTrack.replaceChildren(icon(this.needsPose ? 'body' : 'hand', 16), t(`trackingState.${st}`));
    if (this.state !== 'playing') return;
    if (st === 'lost') {
      this.lostSince = this.lostSince || performance.now();
      if (!this.lostNotice) {
        this.lostNotice = el('div', { class: 'lost-notice' }, icon('alert', 22), t(this.needsPose ? 'play.lostBody' : 'play.lostHand'));
        this.stage.appendChild(this.lostNotice);
      }
      if (this.needsPose && performance.now() - this.lostSince > 2500) this.pause('lost');
    } else {
      this.lostSince = 0;
      this.lostNotice?.remove(); this.lostNotice = null;
    }
  }

  /** Body games: crossed arms (wrists on the opposite shoulders) held 1.2 s = pause. */
  poseGestures(f) {
    if (!this.needsPose || this.state !== 'playing' || !f.pose) return;
    const lm = f.pose.landmarks;
    const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < Math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y) * 0.6;
    const crossed = near(lm[15], lm[12]) && near(lm[16], lm[11]);
    if (crossed) { this.cross = this.cross || f.t; if (f.t - this.cross > 1200) { this.cross = 0; this.pause(); } } else this.cross = 0;
  }

  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  pause(reason = 'user') {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.bridge.pause();
    this.lostNotice?.remove(); this.lostNotice = null;
    this.menuMode(true);
    const replay = ctx.client.features.replay !== false;
    this.showOverlay(el('div', { class: 'play-screen' }, el('div', { class: 'play-card menu' },
      el('div', { class: 'play-icon' }, icon(reason === 'lost' ? 'alert' : 'pause', 40)),
      el('h1', {}, reason === 'lost' ? t('play.lostTitle') : t('play.paused')),
      reason === 'lost' ? el('p', { class: 'lead' }, t(`play.check_${this.game.tracking === 'hand' ? 'hand' : this.game.tracking}`)) : null,
      el('div', { class: 'menu-buttons' },
        el('button', { class: 'btn btn-primary btn-xl', type: 'button', onclick: () => this.resume() }, icon('play', 24), t('play.resume')),
        replay ? el('button', { class: 'btn btn-secondary btn-xl', type: 'button', onclick: () => this.restart() }, icon('refresh', 24), t('play.restart')) : null,
        el('button', { class: 'btn btn-secondary btn-xl', type: 'button', onclick: () => this.exit() }, icon('exit', 24), t('play.exit'))),
      el('p', { class: 'muted small' }, this.needsPose ? t('play.menuHintBody') : t('play.menuHintHand')))));
  }

  resume() {
    if (this.state !== 'paused') return;
    this.menuMode(false);
    this.hideOverlay();
    this.state = 'playing';
    this.lastTick = performance.now();
    this.bridge.resume();
  }

  /** While a menu is open, the platform cursor is back (hand cursor, or wrist cursor for body games). */
  menuMode(onOff) {
    if (onOff) {
      if (this.needsPose && !this.needsHands) gestureController.usePoseSource(true);
      gestureController.setMode('ui');
    } else {
      gestureController.usePoseSource(false);
      gestureController.setMode('game');
    }
  }

  restart() {
    if (isDemo() && !accessProvider.demoCanStart()) { this.exit(); return; }
    if (this.limitSec && this.elapsed >= this.limitSec) { this.timeUp(); return; }
    this.menuMode(false);
    this.bridge?.destroy();
    this.score = 0; this.playerScores = null; this.hudScore.textContent = '0';
    this.started = false;
    const g = this.game;
    this.state = 'starting';
    this.showOverlay(screen('refresh', t('play.loadingGame'), '', [el('div', { class: 'spinner' })]));
    this.bridge = new GameBridge(this.iframe, g, this.bridge.initData).attach();
    this.bridge.on(TO_PLATFORM.READY, () => this.countdown());
    this.wireBridge();
    this.iframe.src = `${g.base}${g.entry}?v=${encodeURIComponent(g.version)}&r=${Date.now()}`;
  }

  finish(result) {
    if (this.state === 'ended') return;
    this.state = 'ended';
    const score = Number(result.score ?? this.score) || 0;
    const ps = Array.isArray(result.players) && result.players.length === 2 ? result.players : null;
    const prevBest = getLibrary(ctx.client.id)[this.game.id]?.best;
    recordScore(ctx.client.id, this.game.id, score, this.save);
    const best = this.save ? Math.max(score, prevBest ?? score) : null;
    const replay = ctx.client.features.replay !== false && (!this.limitSec || this.elapsed < this.limitSec) && (!isDemo() || accessProvider.demoCanStart());
    this.menuMode(true);
    this.showOverlay(el('div', { class: 'play-screen' }, el('div', { class: 'play-card menu result' },
      el('div', { class: 'play-icon win' }, icon('trophy', 44)),
      el('h1', {}, ps ? (ps[0] === ps[1] ? t('play.draw') : t('play.winner', { n: ps[0] > ps[1] ? 1 : 2 })) : t('play.gameOver')),
      ps ? el('div', { class: 'duel' }, ...ps.map((v, i) => el('div', { class: `duel-p${v === Math.max(...ps) && ps[0] !== ps[1] ? ' win' : ''}` },
        el('span', { class: 'muted' }, t(`play.p${i + 1}`)), el('div', { class: 'big-score' }, String(v))))) : el('div', { class: 'big-score' }, String(score)),
      best != null ? el('p', { class: 'lead' }, prevBest != null && score > prevBest ? t('play.newBest') : t('play.best', { n: best })) : el('p', { class: 'muted' }, t('library.notSaved')),
      el('div', { class: 'menu-buttons' },
        replay ? el('button', { class: 'btn btn-primary btn-xl', type: 'button', onclick: () => this.restart() }, icon('refresh', 24), t('play.again')) : null,
        el('button', { class: 'btn btn-secondary btn-xl', type: 'button', onclick: () => this.exit('/store') }, icon('store', 24), t('play.moreGames')),
        el('button', { class: 'btn btn-secondary btn-xl', type: 'button', onclick: () => this.exit() }, icon('exit', 24), t('play.exit'))),
      isDemo() ? el('a', { class: 'btn btn-ghost', href: '#/subscription', 'data-g': '' }, icon('crown', 18), t('common.getFullVersion')) : null)));
  }

  timeUp() {
    this.state = 'ended';
    this.bridge?.pause();
    this.menuMode(true);
    this.showOverlay(el('div', { class: 'play-screen' }, el('div', { class: 'play-card menu' },
      el('div', { class: 'play-icon' }, icon('clock', 42)),
      el('h1', {}, isDemo() ? t('play.demoEndedTitle') : t('play.timeUpTitle')),
      el('p', { class: 'lead' }, isDemo() ? t('play.demoEndedText', { n: Math.round(this.limitSec / 60) }) : t('play.timeUpText')),
      el('div', { class: 'big-score' }, String(this.score)),
      el('div', { class: 'menu-buttons' },
        isDemo() ? el('a', { class: 'btn btn-primary btn-xl', href: '#/subscription', 'data-g': '' }, icon('crown', 24), t('common.getFullVersion')) : null,
        el('button', { class: 'btn btn-secondary btn-xl', type: 'button', onclick: () => this.exit('/store') }, icon('store', 24), t('play.otherGames')),
        el('a', { class: 'btn btn-ghost', href: contactUrl(), target: '_blank', rel: 'noopener', 'data-g': '' }, icon('mail', 18), t('subscription.contact'))))));
  }

  crash(message) {
    if (this.state === 'crashed') return;
    this.state = 'crashed';
    this.menuMode(true);
    this.showOverlay(screen('alert', t('play.crashTitle'), t('play.crashText'), [
      el('pre', { class: 'gate-detail' }, String(message || '')),
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: () => { this.state = 'paused'; this.restart(); } }, icon('refresh', 18), t('play.restart')),
        el('button', { class: 'btn btn-secondary btn-lg', type: 'button', onclick: () => this.exit() }, icon('exit', 18), t('play.exit'))),
    ]));
  }

  showOverlay(node) { this.overlay?.replaceChildren(node); this.overlay?.classList.remove('hidden'); if (!this.overlay) this.stage.replaceChildren(node); }
  hideOverlay() { this.overlay?.classList.add('hidden'); this.overlay?.replaceChildren(); }

  exit(to = null) {
    const target = to || `/game/${this.game.id}`;
    this.destroy();
    navigate(target, { replace: true });
  }

  destroy() {
    if (session !== this) return;
    session = null;
    clearInterval(this.timer);
    for (const u of this.unsub) u();
    this.unsub = [];
    window.removeEventListener('keydown', this.onKey, true);
    this.bridge?.destroy();
    if (this.iframe) { this.iframe.src = 'about:blank'; this.iframe.remove(); }
    motionEngine.release('game');
    if (this.suspendedNav) motionEngine.require('nav', { hands: true }).catch(() => {});
    gestureController.usePoseSource(false);
    gestureController.setMode('ui');
    document.body.classList.remove('playing');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    if (this.state === 'playing') toast(t('play.left'));
  }
}
