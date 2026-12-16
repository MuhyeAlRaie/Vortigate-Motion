/** Arabic / English strings + RTL. */
import { settings, updateSettings } from './settings.js';
import { config, getJson } from './config.js';
import { emit } from './events.js';

const dicts = {};

export async function loadLocales() {
  const langs = config().product.languages || ['ar', 'en'];
  await Promise.all(langs.map(async (l) => { dicts[l] = await getJson(`locales/${l}.json`); }));
  applyDir();
}

export function lang() { return settings().lang in dicts ? settings().lang : (config().product.languages || ['en'])[0]; }
export function languages() { return config().product.languages || ['ar', 'en']; }

export function setLang(l) {
  updateSettings({ lang: l });
  applyDir();
  emit('lang:change', l);
}

function applyDir() {
  const l = lang();
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}

/** t('store.playNow', {n: 3}) */
export function t(key, vars = {}) {
  const parts = key.split('.');
  let v = dicts[lang()];
  for (const p of parts) v = v?.[p];
  if (v == null) { v = dicts.en; for (const p of parts) v = v?.[p]; }
  if (typeof v !== 'string') return key;
  return v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

/** Pick the current language from {en, ar} objects (or return the string as is). */
export function bi(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang()] ?? obj.en ?? obj.ar ?? Object.values(obj)[0] ?? '';
}

export const isRtl = () => lang() === 'ar';
