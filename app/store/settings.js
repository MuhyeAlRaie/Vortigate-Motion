/** Settings: language, gestures, camera, performance, device check, data on this device. */
import { el, icon, toast } from '../core/ui.js';
import { t, languages, lang, setLang } from '../core/i18n.js';
import { settings, updateSettings, resetSettings } from '../core/settings.js';
import { gestureController } from '../core/gesture-controller.js';
import { motionEngine } from '../core/motion-engine.js';
import { listCameras, stopCamera, cameraStatus } from '../core/camera-manager.js';
import { closeLandmarker } from '../core/vision.js';
import { checkDevice } from '../core/device-check.js';
import { ls } from '../core/storage.js';
import { navigate, refresh } from '../core/app-router.js';
import { ctx } from './context.js';
import { getLibrary } from '../core/game-manager.js';

/** Usage report of THIS device (plays + best scores per game). The admin dashboard can import these files. */
function exportUsage() {
  let device = ls.get('vm.deviceId');
  if (!device) { device = Math.random().toString(36).slice(2, 10); ls.set('vm.deviceId', device); }
  const report = { type: 'vortigate-motion-usage', version: 1, client: ctx.client.id, device, generatedAt: new Date().toISOString(), games: getLibrary(ctx.client.id) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  a.download = `usage-${ctx.client.id}-${device}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function renderSettings(view) {
  const s = settings();
  const row = (label, control, hint = '') => el('div', { class: 'set-row' }, el('div', {}, el('b', {}, label), hint ? el('p', { class: 'muted small' }, hint) : null), control);
  const toggle = (key, after) => {
    const input = el('input', { type: 'checkbox', checked: !!settings()[key] });
    input.addEventListener('change', () => { updateSettings({ [key]: input.checked }); after?.(input.checked); });
    return el('label', { class: 'switch' }, input, el('span'));
  };
  const select = (key, options, after) => {
    const sel = el('select', { class: 'input' }, ...options.map(([v, l]) => el('option', { value: v, selected: String(settings()[key]) === String(v) }, l)));
    sel.addEventListener('change', () => { updateSettings({ [key]: sel.value }); after?.(sel.value); });
    return sel;
  };
  const range = (key, min, max, step, fmt) => {
    const val = el('span', { class: 'slider-val' }, fmt(settings()[key]));
    const input = el('input', { type: 'range', min, max, step, value: settings()[key], 'data-g-nodwell': '' });
    input.addEventListener('input', () => { updateSettings({ [key]: Number(input.value) }); val.textContent = fmt(Number(input.value)); });
    return el('div', { class: 'slider' }, input, val);
  };
  const pct = (v) => `${Math.round(v * 100)}%`;
  const sec = (v) => `${(v / 1000).toFixed(1)} s`;

  const gestureBtn = el('button', { class: 'btn btn-primary', type: 'button', onclick: async () => {
    if (gestureController.enabled) { gestureController.disable(); stopCamera(); refresh(); return; }
    navigate('/camera?next=/settings');
  } }, icon(gestureController.enabled ? 'cameraOff' : 'camera', 18), gestureController.enabled ? t('settings.gesturesOff') : t('settings.gesturesOn'));

  const camSel = el('select', { class: 'input' }, el('option', { value: '' }, t('settings.defaultCamera')));
  listCameras().then((cams) => cams.forEach((c, i) => camSel.appendChild(el('option', { value: c.deviceId, selected: c.deviceId === s.cameraId }, c.label || `${t('settings.camera')} ${i + 1}`))));
  camSel.addEventListener('change', async () => {
    updateSettings({ cameraId: camSel.value || null });
    if (cameraStatus().status === 'on') { stopCamera(); if (gestureController.enabled) { gestureController.disable(); await gestureController.enable().catch(() => {}); } }
  });

  const d = checkDevice();
  view.appendChild(el('header', { class: 'page-head' }, el('h1', {}, t('nav.settings'))));
  view.appendChild(el('div', { class: 'settings' },
    el('section', { class: 'panel' }, el('h2', {}, icon('globe', 20), t('settings.general')),
      row(t('settings.language'), el('div', { class: 'chip-row' }, ...languages().map((l) => el('button', { class: `chip${lang() === l ? ' active' : ''}`, type: 'button', onclick: () => setLang(l) }, l === 'ar' ? 'العربية' : 'English')))),
      row(t('settings.sound'), toggle('sound')),
      row(t('settings.autoFullscreen'), toggle('autoFullscreen'))),

    el('section', { class: 'panel' }, el('h2', {}, icon('hand', 20), t('settings.gestures')),
      row(t('settings.gestureNav'), gestureBtn, t('settings.gestureNavHint')),
      row(t('calibrate.title'), el('a', { class: 'btn btn-secondary', href: '#/calibrate', 'data-g': '' }, icon('target', 18), t('settings.openCalibration'))),
      row(t('settings.smoothing'), range('pointerSmoothing', 0, 1, 0.05, pct), t('settings.smoothingHint')),
      row(t('settings.pinch'), range('pinchSensitivity', 0, 1, 0.05, pct)),
      row(t('settings.dwellOn'), toggle('dwellEnabled'), t('settings.dwellHint')),
      row(t('settings.dwell'), range('dwellMs', 600, 3000, 100, sec)),
      row(t('settings.cooldown'), range('clickCooldownMs', 150, 1500, 50, sec)),
      row(t('settings.swipe'), toggle('swipeEnabled')),
      row(t('settings.palm'), select('palmAction', [['pause', t('settings.palmPause')], ['home', t('settings.palmHome')], ['none', t('settings.palmNone')]])),
      row(t('settings.mirror'), toggle('mirror')),
      row(t('settings.preview'), toggle('showPreview')),
      row(t('settings.autoStart'), toggle('autoStartCamera'), t('settings.autoStartHint'))),

    el('section', { class: 'panel' }, el('h2', {}, icon('camera', 20), t('settings.cameraAndPerf')),
      row(t('settings.camera'), camSel),
      row(t('settings.performance'), select('performance', [['auto', t('settings.perfAuto')], ['quality', t('settings.perfQuality')], ['battery', t('settings.perfBattery')]])),
      row(t('settings.poseModel'), select('poseModel', [['pose-lite', t('settings.poseLite')], ['pose-full', t('settings.poseFull')]], () => closeLandmarker('pose')), t('settings.poseModelHint')),
      row(t('settings.delegate'), select('delegate', [['GPU', 'GPU'], ['CPU', 'CPU']], () => { closeLandmarker('hand'); closeLandmarker('pose'); toast(t('settings.restartNeeded')); })),
      row(t('settings.fps'), toggle('showFps'))),

    el('section', { class: 'panel' }, el('h2', {}, icon('monitor', 20), t('settings.device')),
      el('dl', { class: 'kv' },
        ...[[t('device.browser'), `${d.browser}${d.recommendedBrowser ? '' : ` — ${t('compat.browser')}`}`],
          [t('device.secure'), d.secure ? '✓' : '✗'], [t('device.camera'), d.camera ? '✓' : '✗'], ['WebGL', d.webgl2 ? 'WebGL 2' : d.webgl ? 'WebGL 1' : '✗'],
          ['WebAssembly', d.wasm ? '✓' : '✗'], [t('device.cores'), d.cores || '—'], [t('device.memory'), d.memory ? `${d.memory} GB` : '—'],
          ['GPU', d.gpu || '—'], [t('device.tier'), t(`device.tier_${d.tier}`)], [t('device.fullBody'), d.fullBody ? t('device.likely') : t('device.unlikely')],
          [t('device.tracking'), `${motionEngine.fps || 0} fps · ${Math.round(motionEngine.inferMs || 0)} ms`]]
          .flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, String(v))])),
      el('p', { class: 'muted small' }, t('device.webcamNote'))),

    el('section', { class: 'panel' }, el('h2', {}, icon('shield', 20), t('settings.data')),
      el('p', { class: 'muted' }, t('settings.dataText')),
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => exportUsage() }, icon('library', 18), t('settings.exportUsage')),
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { resetSettings(); toast(t('settings.resetDone')); refresh(); } }, icon('refresh', 18), t('settings.reset')),
        el('button', { class: 'btn btn-danger', type: 'button', onclick: () => {
          for (const k of ls.keys('vm.')) if (k !== 'vm.lastSeenTime') ls.del(k);
          toast(t('settings.cleared')); setTimeout(() => location.reload(), 600);
        } }, icon('x', 18), t('settings.clear')))),
    el('p', { class: 'muted small' }, `${t('subscription.account')}: ${ctx.client.id}`)));
}
