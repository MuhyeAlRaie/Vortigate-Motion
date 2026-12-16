/**
 * Vortigate Motion — boot.
 *   config → client (?client=…) → subscription check → login if the plan needs it → games → store
 */
import { loadConfig, config } from './core/config.js';
import { loadLocales, t, lang, setLang, languages } from './core/i18n.js';
import { accessProvider } from './core/access-provider.js';
import { loadGames } from './core/game-manager.js';
import { on } from './core/events.js';
import { el, icon, toast } from './core/ui.js';
import { settings } from './core/settings.js';
import { route, startRouter, navigate, back, refresh, currentRoute } from './core/app-router.js';
import { gestureController } from './core/gesture-controller.js';
import { cameraStatus } from './core/camera-manager.js';
import { livePreview } from './core/camera-preview.js';
import { renderCameraOnboarding, renderCalibration, enableGestures } from './core/calibration.js';
import { renderPlay, leavePlay, isPlaying } from './core/game-loader.js';
import { ctx, refreshAccess, clientName, brandingAllowed, isDemo, isPublic } from './store/context.js';
import { renderHome } from './store/home.js';
import { renderStore, renderCatalog } from './store/game-library.js';
import { renderDetails } from './store/game-details.js';
import { renderCategories, renderCategory } from './store/categories.js';
import { renderSearch } from './store/search.js';
import { renderLibrary } from './store/library.js';
import { renderSubscription } from './store/subscription.js';
import { renderSettings } from './store/settings.js';
import { renderPage, footer } from './store/pages.js';
import { renderLogin, renderBlocked, setGateLogo } from './store/gate.js';

const app = document.getElementById('app');
let view = null;
let nav = null;

async function boot() {
  try {
    await loadConfig();
    await loadLocales();
  } catch (err) {
    app.innerHTML = `<div class="gate-screen"><div class="gate-card"><h2>Vortigate Motion</h2><p>Configuration error.</p><pre class="gate-detail">${String(err.message || err).replace(/</g, '&lt;')}</pre></div></div>`;
    return;
  }
  const contact = config().product.contactUrl;

  let client;
  try {
    client = await accessProvider.loadClient();
  } catch (err) {
    renderBlocked(app, { status: ['offline', 'invalid'].includes(err.code) ? err.code : 'not-found', client: { id: err.clientId }, detail: err.code === 'invalid' ? err.message : '', contactUrl: contact });
    return;
  }
  ctx.client = client;
  applyBranding(client);

  ctx.license = accessProvider.license();
  if (!ctx.license.ok) {
    renderBlocked(app, { status: ctx.license.status, client, contactUrl: client.contactUrl || contact });
    scheduleRecheck();
    return;
  }

  ctx.loggedIn = await accessProvider.isLoggedIn();
  if (!ctx.loggedIn) {
    renderLogin(app, {
      client,
      onSubmit: async (u, p) => {
        const ok = await accessProvider.login(u, p);
        if (ok) location.reload();
        return ok;
      },
    });
    return;
  }

  try {
    await loadGames();
  } catch (err) {
    renderBlocked(app, { status: 'offline', client, detail: err.message, contactUrl: contact });
    return;
  }
  refreshAccess();
  renderShell();
  registerRoutes();
  wireGlobalInput();
  startRouter();
  scheduleRecheck();
  maybeAutoStartCamera();
}

/* ------------------------------------------------------------------ branding */

function applyBranding(client) {
  const b = brandingAllowed() ? client.branding : null;
  const root = document.documentElement.style;
  if (b?.logo) setGateLogo(b.logo);
  if (b && client.planConfig.branding === 'full' && b.colors) {
    if (b.colors.primary) root.setProperty('--accent', b.colors.primary);
    if (b.colors.primaryHover) root.setProperty('--accent-hover', b.colors.primaryHover);
    if (b.colors.background) root.setProperty('--bg', b.colors.background);
    if (b.colors.surface) root.setProperty('--bg-2', b.colors.surface);
    if (b.colors.card) root.setProperty('--card', b.colors.card);
  }
  document.title = b ? `${clientName()} · ${config().product.productName}` : config().product.productName;
}

/* ------------------------------------------------------------------ shell */

const NAV = [
  ['/', 'home', 'nav.home'], ['/store', 'store', 'nav.store'], ['/games', 'grid', 'nav.games'],
  ['/categories', 'layers', 'nav.categories'], ['/library', 'library', 'nav.library'], ['/subscription', 'crown', 'nav.subscription'],
];

function renderShell() {
  const b = brandingAllowed() ? ctx.client.branding : null;
  const brand = el('a', { class: 'brand', href: '#/', 'data-g': '', 'aria-label': config().product.productName },
    b?.logo
      ? [el('img', { src: b.logo, alt: clientName(), class: 'brand-client-logo' }), el('span', { class: 'brand-powered' }, t('nav.poweredBy'), el('img', { src: 'assets/branding/vortigate-motion-mark.svg', alt: '' }))]
      : el('img', { src: 'assets/branding/vortigate-motion-logo.svg', alt: 'Vortigate Motion', class: 'brand-logo' }));

  const links = el('nav', { class: 'nav-links', 'aria-label': 'main' }, ...NAV.map(([path, ic, key]) =>
    el('a', { href: `#${path}`, 'data-path': path, 'data-g': '' }, icon(ic, 18), el('span', {}, t(key)))));

  const camChip = el('button', { class: 'cam-chip', type: 'button', onclick: () => {
    const s = cameraStatus().status;
    if (gestureController.enabled && s === 'on') navigate('/calibrate');
    else navigate('/camera');
  } });
  const updateCam = () => {
    const s = cameraStatus().status;
    const on1 = gestureController.enabled && s === 'on';
    camChip.className = `cam-chip state-${on1 ? (gestureController.visible ? 'hand' : 'on') : s}`;
    camChip.replaceChildren(icon(on1 || s === 'requesting' ? 'camera' : 'cameraOff', 18),
      el('span', {}, on1 ? (gestureController.visible ? t('camera.handDetected') : t('camera.on')) : t(`camera.state_${s}`)));
  };
  on('camera:status', updateCam); on('gesture:enabled', updateCam); on('gesture:hand', updateCam);
  updateCam();

  const clientBadge = isDemo() ? el('span', { class: 'client-badge demo' }, t('status.demo'))
    : isPublic() ? null : el('a', { class: 'client-badge', href: '#/subscription', 'data-g': '' }, icon('user', 14), clientName());

  nav = el('header', { class: 'topbar' },
    brand, links,
    el('div', { class: 'top-actions' },
      clientBadge,
      el('a', { class: 'icon-btn', href: '#/search', 'data-g': '', 'aria-label': t('nav.search'), title: t('nav.search') }, icon('search', 20)),
      camChip,
      languages().length > 1 ? el('button', { class: 'icon-btn lang-btn', type: 'button', onclick: () => setLang(languages().find((l) => l !== lang())) }, lang() === 'ar' ? 'EN' : 'ع') : null,
      el('a', { class: 'icon-btn', href: '#/settings', 'data-g': '', 'data-path': '/settings', 'aria-label': t('nav.settings'), title: t('nav.settings') }, icon('settings', 20))));

  view = el('main', { id: 'view', class: 'view', tabindex: '-1' });
  const pip = el('div', { class: 'pip hidden' });
  app.replaceChildren(nav, view, footer(), pip);
  updatePip(pip);
  on('gesture:enabled', () => updatePip(pip));
  on('settings:change', () => updatePip(pip));
  on('route:change', () => updatePip(pip));
}

function updatePip(pip) {
  const show = gestureController.enabled && settings().showPreview && !isPlaying() && currentRoute()?.pattern !== '/calibrate';
  pip.classList.toggle('hidden', !show);
  if (show && !pip.firstChild) {
    pip.append(livePreview({ width: 224, height: 168 }),
      el('div', { class: 'pip-legend' },
        el('span', {}, icon('hand', 13), t('gesture.pinchShort')), el('span', {}, icon('back', 13), t('gesture.fistShort'))));
  }
  if (!show) pip.replaceChildren();
}

/* ------------------------------------------------------------------ routes */

function page(render, { full = false } = {}) {
  return (args) => {
    if (currentRoute()?.pattern !== '/play/:id') leavePlay();
    document.body.classList.toggle('full-page', full);
    view.replaceChildren();
    view.className = `view${full ? ' view-full' : ''}`;
    render(view, args);
    if (!full) window.scrollTo({ top: 0 });
    for (const a of nav.querySelectorAll('[data-path]')) {
      const p = a.dataset.path;
      const path = currentRoute()?.path || '/';
      a.classList.toggle('active', p === '/' ? path === '/' : path.startsWith(p) || (p === '/categories' && path.startsWith('/category/')));
    }
  };
}

function registerRoutes() {
  route('/', page(renderHome));
  route('/store', page((v, a) => renderStore(v, a, 'store')));
  route('/games', page(renderCatalog));
  route('/game/:id', page(renderDetails));
  route('/play/:id', page(renderPlay, { full: true }));
  route('/categories', page(renderCategories));
  route('/category/:id', page(renderCategory));
  route('/search', page(renderSearch));
  route('/library', page(renderLibrary));
  route('/subscription', page(renderSubscription));
  route('/settings', page(renderSettings));
  route('/camera', page(renderCameraOnboarding));
  route('/calibrate', page(renderCalibration));
  route('/page/:id', page(renderPage));
  on('lang:change', () => { const p = currentRoute(); renderShell(); if (p?.pattern !== '/play/:id') refresh(); });
}

/* ------------------------------------------------------------------ input */

function wireGlobalInput() {
  on('gesture:back', () => { if (!isPlaying()) back(); });
  on('gesture:home', () => { if (!isPlaying()) navigate('/'); });
  window.addEventListener('keydown', (e) => {
    if (isPlaying()) return;
    const typing = e.target.matches?.('input, textarea, select');
    if (e.key === 'Escape' && !typing) back();
    if (e.key === 'Backspace' && !typing) back();
  });
}

async function maybeAutoStartCamera() {
  // The camera never starts on its own the first time. Only when this device already enabled
  // gesture navigation before AND the browser still has the camera permission granted.
  if (!settings().cameraOnboarded || !settings().autoStartCamera) return;
  try {
    const p = await navigator.permissions?.query({ name: 'camera' });
    if (p?.state === 'granted') await enableGestures();
  } catch { /* permissions API not available */ }
}

/* ------------------------------------------------------------------ subscription re-check */

function scheduleRecheck() {
  const ms = Math.max(1, config().product.licenseRecheckMinutes || 5) * 60000;
  setInterval(async () => {
    try {
      const client = await accessProvider.loadClient();
      const lic = accessProvider.license(client);
      const loggedIn = await accessProvider.isLoggedIn(client);
      const changed = lic.ok !== ctx.license?.ok || loggedIn !== ctx.loggedIn || JSON.stringify(client) !== JSON.stringify(ctx.client);
      if (!changed) { ctx.license = lic; return; }
      if (!lic.ok || !loggedIn) { leavePlay(); location.reload(); return; }
      ctx.client = client; ctx.license = lic;
      refreshAccess();
      if (!isPlaying()) { toast(t('subscription.updated')); refresh(); }
    } catch { /* offline: keep the last copy */ }
  }, ms);
}

window.addEventListener('unhandledrejection', (e) => console.warn('[vm]', e.reason));
boot();
