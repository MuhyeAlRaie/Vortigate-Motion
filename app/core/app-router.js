/**
 * Hash router (works on GitHub Pages without server rewrites, keeps ?client= in the real URL).
 *   #/            home          #/game/<id>      details
 *   #/store       catalogue     #/play/<id>      launcher
 *   #/category/<id> …
 */
import { emit } from './events.js';

const routes = [];
let depth = 0;
let current = null;

export function route(pattern, handler) {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/\/:(\w+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; })}/?$`);
  routes.push({ re, keys, handler, pattern });
}

export function parseHash(hash = window.location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)) };
}

function resolve() {
  const { path, query } = parseHash();
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const prev = current;
      current = { path, query, params, pattern: r.pattern };
      emit('route:change', { ...current, prev });
      r.handler({ params, query, path });
      return;
    }
  }
  navigate('/', { replace: true });
}

export function navigate(path, { replace = false } = {}) {
  const target = `#${path}`;
  if (window.location.hash === target) { resolve(); return; }
  if (replace) { window.location.replace(target); } else { depth += 1; window.location.hash = target; }
}

export function back() {
  if (depth > 0) { depth -= 1; window.history.back(); } else if (parseHash().path !== '/') navigate('/', { replace: true });
}

export function currentRoute() { return current; }
export function refresh() { resolve(); }

export function startRouter() {
  window.addEventListener('hashchange', resolve);
  resolve();
}
