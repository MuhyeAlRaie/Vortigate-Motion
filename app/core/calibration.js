/**
 * Camera onboarding + calibration screens.
 *   #/camera     permission explanation → enable camera (only after the user's click)
 *   #/calibrate  hand preview · reach calibration · pinch test · sensitivity
 */
import { el, icon, toast } from './ui.js';
import { t } from './i18n.js';
import { on } from './events.js';
import { settings, updateSettings, defaults } from './settings.js';
import { gestureController } from './gesture-controller.js';
import { cameraStatus } from './camera-manager.js';
import { reachFromSamples, LM } from './gesture-recognizer.js';
import { livePreview } from './camera-preview.js';
import { checkDevice } from './device-check.js';
import { navigate } from './app-router.js';

export async function enableGestures({ next = null } = {}) {
  try {
    await gestureController.enable();
    updateSettings({ cameraOnboarded: true });
    toast(t('camera.enabled'), { type: 'success' });
    if (next) navigate(next);
    return true;
  } catch (err) {
    console.warn('[camera]', err);
    return false;
  }
}

export function renderCameraOnboarding(view, { query = {} } = {}) {
  const next = query.next || (settings().calibrated ? '/' : '/calibrate');
  const d = checkDevice();
  const status = el('div', { class: 'cam-status-box' });
  const setStatus = () => {
    const s = cameraStatus();
    status.replaceChildren();
    if (s.status === 'denied') status.append(el('div', { class: 'notice notice-bad' }, icon('alert', 18), el('div', {}, el('b', {}, t('camera.deniedTitle')), el('p', {}, t('camera.deniedText')))));
    if (s.status === 'unavailable') status.append(el('div', { class: 'notice notice-bad' }, icon('alert', 18), el('div', {}, el('b', {}, t('camera.unavailableTitle')), el('p', {}, t('camera.unavailableText')))));
    if (s.status === 'error') status.append(el('div', { class: 'notice notice-bad' }, icon('alert', 18), el('div', {}, el('b', {}, t('camera.errorTitle')), el('p', {}, s.error || ''))));
    if (s.status === 'requesting') status.append(el('div', { class: 'notice' }, icon('camera', 18), t('camera.requesting')));
  };
  const off = on('camera:status', () => { if (!status.isConnected) { off(); return; } setStatus(); });
  const btn = el('button', { class: 'btn btn-primary btn-xl', type: 'button', onclick: async () => {
    btn.disabled = true;
    const ok = await enableGestures({ next });
    btn.disabled = false;
    if (!ok) setStatus();
  } }, icon('camera', 24), t('camera.enable'));

  view.appendChild(el('section', { class: 'onboard' },
    el('div', { class: 'onboard-art' }, icon('hand', 120)),
    el('div', { class: 'onboard-text' },
      el('h1', {}, t('camera.title')),
      el('p', { class: 'lead' }, t('camera.intro')),
      el('ul', { class: 'check-list' },
        el('li', { class: 'good' }, icon('shield', 18), t('camera.privacy1')),
        el('li', { class: 'good' }, icon('x', 18), t('camera.privacy2')),
        el('li', { class: 'good' }, icon('cpu', 18), t('camera.privacy3'))),
      el('h3', {}, t('camera.gesturesTitle')),
      el('div', { class: 'gesture-legend' },
        legend('target', t('gesture.pointTitle'), t('gesture.pointText')),
        legend('hand', t('gesture.pinchTitle'), t('gesture.pinchText')),
        legend('clock', t('gesture.dwellTitle'), t('gesture.dwellText')),
        legend('chevronRight', t('gesture.swipeTitle'), t('gesture.swipeText')),
        legend('back', t('gesture.fistTitle'), t('gesture.fistText')),
        legend('pause', t('gesture.palmTitle'), t('gesture.palmText'))),
      d.blockers.length ? el('div', { class: 'notice notice-bad' }, icon('alert', 18), d.blockers.map((b) => t(`compat.${b}`)).join(' · ')) : null,
      status,
      el('div', { class: 'btn-row' }, btn, el('a', { class: 'btn btn-ghost btn-lg', href: '#/', 'data-g': '' }, t('camera.later'))))));
  setStatus();
}

function legend(iconName, title, text) {
  return el('div', { class: 'legend-item' }, icon(iconName, 26), el('div', {}, el('b', {}, title), el('span', {}, text)));
}

export function renderCalibration(view) {
  if (!gestureController.enabled) { navigate('/camera?next=/calibrate', { replace: true }); return; }
  const s = settings();
  let reach = { ...s.reach };
  const preview = livePreview({ width: 640, height: 480, cls: 'large', reach: () => reach });
  const handState = el('span', { class: 'status status-lost' }, t('calibrate.noHand'));
  const offHand = on('motion:status', (st) => {
    if (!handState.isConnected) { offHand(); return; }
    handState.className = `status status-${st.hands === 'detected' ? 'ok' : 'lost'}`;
    handState.textContent = st.hands === 'detected' ? t('calibrate.handOk') : t('calibrate.noHand');
  });

  // Reach calibration: sample the index fingertip for 6 s.
  const reachBtn = el('button', { class: 'btn btn-primary', type: 'button' }, icon('maximize', 18), t('calibrate.reachStart'));
  const reachBar = el('div', { class: 'progress' }, el('span'));
  reachBtn.addEventListener('click', () => {
    const samples = []; const t0 = performance.now(); const DUR = 6000;
    reachBtn.disabled = true;
    const off = on('motion:frame', (f) => {
      const p = performance.now() - t0;
      reachBar.firstChild.style.width = `${Math.min(100, (p / DUR) * 100)}%`;
      const h = f.hands.find((x) => x.handedness === gestureController.handLabel) || f.hands[0];
      if (h) samples.push(h.landmarks[LM.indexTip]);
      if (p >= DUR) {
        off();
        reachBtn.disabled = false;
        const r = reachFromSamples(samples);
        if (r && samples.length > 30) { reach = r; updateSettings({ reach: r, calibrated: true }); toast(t('calibrate.reachSaved'), { type: 'success' }); }
        else toast(t('calibrate.reachFailed'), { type: 'error' });
      }
    });
  });

  // Pinch test targets.
  let hits = 0;
  const counter = el('span', { class: 'muted' }, t('calibrate.pinchCount', { n: 0 }));
  const targets = [1, 2, 3].map((n) => el('button', { class: 'pinch-target', type: 'button', 'data-g-nodwell': '', onclick: (e) => {
    if (e.currentTarget.classList.contains('done')) return;
    e.currentTarget.classList.add('done'); hits += 1; counter.textContent = t('calibrate.pinchCount', { n: hits });
    if (hits === 3) toast(t('calibrate.pinchDone'), { type: 'success' });
  } }, String(n)));

  const slider = (key, min, max, step, label, fmt = (v) => v) => {
    const val = el('span', { class: 'slider-val' }, fmt(settings()[key]));
    const input = el('input', { type: 'range', min, max, step, value: settings()[key], 'data-g-nodwell': '' });
    input.addEventListener('input', () => { updateSettings({ [key]: Number(input.value) }); val.textContent = fmt(Number(input.value)); });
    return el('label', { class: 'slider' }, el('span', {}, label), input, val);
  };

  view.appendChild(el('header', { class: 'page-head' }, el('h1', {}, t('calibrate.title')), el('p', { class: 'muted' }, t('calibrate.intro'))));
  view.appendChild(el('div', { class: 'calib' },
    el('div', { class: 'calib-preview' }, preview, el('div', { class: 'calib-state' }, handState)),
    el('div', { class: 'calib-steps' },
      el('section', { class: 'panel' }, el('h3', {}, '1 · ', t('calibrate.reachTitle')), el('p', { class: 'muted' }, t('calibrate.reachText')), reachBtn, reachBar),
      el('section', { class: 'panel' }, el('h3', {}, '2 · ', t('calibrate.pinchTitle')), el('p', { class: 'muted' }, t('calibrate.pinchText')), el('div', { class: 'pinch-targets' }, ...targets), counter),
      el('section', { class: 'panel' }, el('h3', {}, '3 · ', t('calibrate.tuneTitle')),
        slider('pointerSmoothing', 0, 1, 0.05, t('settings.smoothing'), (v) => `${Math.round(v * 100)}%`),
        slider('pinchSensitivity', 0, 1, 0.05, t('settings.pinch'), (v) => `${Math.round(v * 100)}%`),
        slider('dwellMs', 600, 3000, 100, t('settings.dwell'), (v) => `${(v / 1000).toFixed(1)} s`)),
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { reach = { ...defaults().reach }; updateSettings({ reach }); toast(t('calibrate.reset')); } }, icon('refresh', 18), t('calibrate.resetReach')),
        el('a', { class: 'btn btn-primary', href: '#/', 'data-g': '' }, icon('check', 18), t('calibrate.done'))))));
}
