/** Per-device user settings (gesture sensitivity, language, performance…). */
import { ls } from './storage.js';
import { config } from './config.js';
import { emit } from './events.js';

const KEY = 'vm.settings';
let cache = null;

export function defaults() {
  const g = config().gestures || {};
  return {
    lang: config().product?.defaultLanguage || 'ar',
    pointerSmoothing: g.pointerSmoothing ?? 0.5,
    pinchSensitivity: 0.5,
    dwellEnabled: g.dwellEnabled ?? true,
    dwellMs: g.dwellMs ?? 1300,
    clickCooldownMs: g.clickCooldownMs ?? 450,
    swipeEnabled: true,
    palmAction: 'pause',
    reach: { ...(g.reach || { minX: 0.18, maxX: 0.82, minY: 0.15, maxY: 0.75 }) },
    mirror: g.mirror ?? true,
    showPreview: true,
    showFps: false,
    poseModel: 'pose-lite',
    delegate: 'GPU',
    performance: 'auto',
    sound: true,
    autoFullscreen: false,
    cameraOnboarded: false,
    autoStartCamera: false,
    cameraId: null,
    calibrated: false,
  };
}

export function settings() {
  if (!cache) cache = { ...defaults(), ...ls.json(KEY, {}) };
  return cache;
}

export function updateSettings(patch) {
  cache = { ...settings(), ...patch };
  ls.setJson(KEY, cache);
  emit('settings:change', cache);
  return cache;
}

export function resetSettings() {
  ls.del(KEY);
  cache = null;
  emit('settings:change', settings());
}
