/**
 * Game library: reads games/manifest.json + each games/<id>/config.json,
 * and keeps the per-device play history (My Library).
 */
import { validateManifest, validateGameConfig, mergeGame } from './game-schema.js';
import { ls } from './storage.js';

let GAMES = [];
const HISTORY = 'vm.library';

export async function loadGames() {
  const res = await fetch('games/manifest.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`games/manifest.json → HTTP ${res.status}`);
  const entries = validateManifest(await res.json());
  const loaded = await Promise.all(entries.map(async (e) => {
    try {
      const r = await fetch(`games/${e.id}/config.json`, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const cfg = validateGameConfig(await r.json(), e.id);
      const game = mergeGame(e, cfg);
      game.base = `games/${e.id}/`;
      return game;
    } catch (err) {
      console.warn(`[games] ${e.id} skipped:`, err.message);
      return null;
    }
  }));
  GAMES = loaded.filter(Boolean);
  return GAMES;
}

export const allGames = () => GAMES;
export const getGame = (id) => GAMES.find((g) => g.id === id) || null;
export const assetUrl = (game, path) => (path ? (/^(https?:)?\/\//.test(path) ? path : `${game.base}${path}`) : '');

/* ---------- My Library (this device) ---------- */
export function libraryKey(clientId) { return `${HISTORY}.${clientId}`; }
export function getLibrary(clientId) { return ls.json(libraryKey(clientId), {}); }
export function recordPlay(clientId, gameId, { score = null, save = true } = {}) {
  if (!save) return;
  const lib = getLibrary(clientId);
  const e = lib[gameId] || { plays: 0, best: null, last: null, lastScore: null };
  e.plays += 1;
  e.last = Date.now();
  if (score != null) { e.lastScore = score; e.best = e.best == null ? score : Math.max(e.best, score); }
  lib[gameId] = e;
  ls.setJson(libraryKey(clientId), lib);
}
export function recordScore(clientId, gameId, score, save = true) {
  if (!save || score == null) return;
  const lib = getLibrary(clientId);
  const e = lib[gameId] || { plays: 0, best: null, last: Date.now(), lastScore: null };
  e.lastScore = score;
  e.best = e.best == null ? score : Math.max(e.best, score);
  lib[gameId] = e;
  ls.setJson(libraryKey(clientId), lib);
}
