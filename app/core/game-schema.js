/**
 * Game config (games/<id>/config.json) + manifest (games/manifest.json) validation.
 * Pure — used by the platform, tools/check-games.mjs and the tests.
 */
export const GAME_ID_RE = /^[a-z0-9][a-z0-9-]{1,47}$/;
export const TRACKING_MODES = ['hand', 'upper-body', 'full-body'];
export const ACCESS = ['free', 'premium'];
export const STATUSES = ['available', 'coming-soon'];

const isBi = (v) => typeof v === 'string' || (v && typeof v === 'object' && (typeof v.en === 'string' || typeof v.ar === 'string'));

export function validateGameConfig(raw, expectedId = null) {
  const p = [];
  if (!raw || typeof raw !== 'object') throw new Error('config.json is not a JSON object');
  if (!GAME_ID_RE.test(String(raw.id || ''))) p.push('id must be lowercase letters, digits and dashes');
  if (expectedId && raw.id !== expectedId) p.push(`id "${raw.id}" does not match folder "${expectedId}"`);
  if (!isBi(raw.title)) p.push('title is required ({ "en": "…", "ar": "…" })');
  if (!isBi(raw.shortDescription)) p.push('shortDescription is required');
  if (typeof raw.category !== 'string') p.push('category is required');
  if (!TRACKING_MODES.includes(raw.tracking)) p.push(`tracking must be one of ${TRACKING_MODES.join(', ')}`);
  if (!ACCESS.includes(raw.access)) p.push('access must be "free" or "premium"');
  const status = raw.status || 'available';
  if (!STATUSES.includes(status)) p.push('status must be "available" or "coming-soon"');
  if (status === 'available' && typeof raw.entry !== 'string') p.push('entry (e.g. "scene.html") is required');
  if (typeof raw.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(raw.version)) p.push('version must look like "1.0.0"');
  if (raw.visibility === 'private' && !(Array.isArray(raw.owners) && raw.owners.length)) p.push('a private game needs "owners": ["client-id"]');
  if (p.length) throw new Error(`games/${expectedId || raw.id}/config.json: ${p.join(' · ')}`);

  const players = raw.players || {};
  return {
    ...raw,
    status,
    enabled: raw.enabled !== false,
    visibility: raw.visibility === 'private' ? 'private' : 'public',
    owners: Array.isArray(raw.owners) ? raw.owners : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    players: { min: players.min || 1, max: players.max || 1 },
    capabilities: Array.isArray(raw.capabilities) && raw.capabilities.length
      ? raw.capabilities.filter((c) => c === 'hands' || c === 'pose')
      : (raw.tracking === 'hand' ? ['hands'] : ['pose']),
    requirements: raw.requirements || {},
  };
}

export function validateManifest(raw) {
  if (!raw || !Array.isArray(raw.games)) throw new Error('games/manifest.json: "games" list is missing');
  const seen = new Set();
  return raw.games.map((e, i) => {
    if (!e || !GAME_ID_RE.test(String(e.id || ''))) throw new Error(`games/manifest.json: entry ${i} has an invalid id`);
    if (seen.has(e.id)) throw new Error(`games/manifest.json: "${e.id}" is listed twice`);
    seen.add(e.id);
    return {
      id: e.id,
      enabled: e.enabled !== false,
      featured: !!e.featured,
      popularity: Number(e.popularity) || 0,
      addedAt: typeof e.addedAt === 'string' ? e.addedAt : '1970-01-01',
      badge: e.badge || null,
    };
  });
}

/** Merge a manifest entry with its config (manifest wins for store placement + enabled). */
export function mergeGame(entry, cfg) {
  return { ...cfg, enabled: entry.enabled && cfg.enabled, featured: entry.featured, popularity: entry.popularity, addedAt: entry.addedAt, badge: entry.badge || cfg.badge || null };
}

export function gameInCategory(game, categoryId) {
  return game.category === categoryId || (game.tags || []).includes(categoryId);
}

export function searchGames(games, query, pick = (v) => (typeof v === 'string' ? v : `${v?.en || ''} ${v?.ar || ''}`)) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return games;
  return games.filter((g) => [pick(g.title), pick(g.shortDescription), g.category, ...(g.tags || []), g.tracking]
    .join(' ').toLowerCase().includes(q));
}
