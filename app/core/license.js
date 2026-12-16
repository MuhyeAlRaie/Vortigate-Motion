/**
 * Vortigate Motion — clients, plans & subscriptions.
 *
 * Same model as Doodle World (app/src/core/license.js), extended for games and five plans:
 *
 *   ONE deployment serves every client. Each client is a folder
 *     app/clients/<client-id>/client.json
 *   opened with  https://motion.vortigate.com/?client=<client-id>
 *   (a paid client is remembered on that device, so the bookmark keeps working).
 *   No ?client and nothing remembered  →  the public client (clients/public).
 *
 *   Plans live in config/plans.json (public · demo · home · school · play-center · enterprise).
 *
 * HONEST LIMITS — this is a static site (no Supabase / no server): client.json is public and the
 * check runs in the browser. It stops normal use after expiry / suspension and keeps casual
 * visitors out; it is not bank-grade security. Always use passwordSha256 and strong passwords.
 * All access decisions go through core/access-provider.js so a real backend can replace this later.
 *
 * Pure functions (no DOM) are unit-tested in tests/license.test.mjs.
 */

export const CLIENT_ID_RE = /^[a-z0-9][a-z0-9-]{1,47}$/;
export const PUBLIC_CLIENT_ID = 'public';
export const DEMO_CLIENT_ID = 'demo';
const DAY = 86400000;

export const DEMO_DEFAULTS = Object.freeze({
  games: [],
  sessionMinutes: 3,
  maxSessionsPerDay: 10,
  replay: true,
  saveResults: false,
  ctaUrl: null,
});

/* ------------------------------------------------------------------ pure helpers */

/** Which client does this page belong to? URL ?client=… wins, then the remembered id, then the default. */
export function resolveClientId(search = '', stored = null, fallback = PUBLIC_CLIENT_ID) {
  let fromUrl = null;
  try { fromUrl = new URLSearchParams(search).get('client'); } catch { /* ignore */ }
  if (fromUrl && CLIENT_ID_RE.test(fromUrl)) return { id: fromUrl, fromUrl: true };
  if (fromUrl) return { id: fromUrl, fromUrl: true, invalid: true };
  if (stored && CLIENT_ID_RE.test(stored)) return { id: stored, fromUrl: false };
  return { id: fallback, fromUrl: false };
}

/** "2027-11-30" → that day in local time. start = 00:00:00, end = 23:59:59.999. */
export function parseDay(value, endOfDay = false) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const [y, m, d] = value.split('-').map(Number);
  const date = endOfDay ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d, 0, 0, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return NaN;
  return date.getTime();
}

function clampNum(v, min, max, dflt) {
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
}

const strList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x);

/** Validate plans.json. Returns the plans map. */
export function validatePlans(raw) {
  const plans = raw?.plans;
  if (!plans || typeof plans !== 'object') throw new Error('plans.json: "plans" object is missing');
  for (const [id, p] of Object.entries(plans)) {
    if (!['free', 'list', 'all'].includes(p.gameAccess)) throw new Error(`plans.json: plan "${id}" gameAccess must be free | list | all`);
    if (typeof p.login !== 'boolean') throw new Error(`plans.json: plan "${id}" login must be true or false`);
  }
  for (const req of [PUBLIC_CLIENT_ID, DEMO_CLIENT_ID]) if (!plans[req]) throw new Error(`plans.json: plan "${req}" is required`);
  return plans;
}

/**
 * Validate + normalise a client.json. Throws Error with a readable message.
 * @param raw        parsed client.json
 * @param plans      plans map (config/plans.json → plans)
 * @param expectedId folder name
 */
export function validateClient(raw, plans, expectedId = null) {
  const problems = [];
  if (!raw || typeof raw !== 'object') throw new Error('client.json is not a JSON object');
  if (!CLIENT_ID_RE.test(String(raw.id || ''))) problems.push('id must be lowercase letters, digits and dashes (2–48 chars)');
  if (expectedId && raw.id !== expectedId) problems.push(`id "${raw.id}" does not match the folder name "${expectedId}"`);
  const plan = plans?.[raw.plan];
  if (!plan) problems.push(`plan must be one of: ${Object.keys(plans || {}).join(', ')}`);

  const games = raw.games || {};
  if (raw.games != null && typeof raw.games !== 'object') problems.push('games must be an object { "enabled": [...], "disabled": [...] }');
  if (games.enabled != null && !strList(games.enabled) && !(Array.isArray(games.enabled) && games.enabled.length === 0)) problems.push('games.enabled must be a list of game ids');
  if (games.disabled != null && !strList(games.disabled) && !(Array.isArray(games.disabled) && games.disabled.length === 0)) problems.push('games.disabled must be a list of game ids');
  if (raw.categories != null && !Array.isArray(raw.categories)) problems.push('categories must be a list of category ids');

  const needsSubscription = plan && plan.login;
  let startMs = NaN; let endMs = NaN;
  if (needsSubscription) {
    const sub = raw.subscription || {};
    startMs = parseDay(sub.start, false);
    endMs = parseDay(sub.end, true);
    if (Number.isNaN(startMs)) problems.push('subscription.start must be a date like "2026-12-01"');
    if (Number.isNaN(endMs)) problems.push('subscription.end must be a date like "2027-11-30"');
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs) problems.push('subscription.end must be after subscription.start');

    const auth = raw.auth || {};
    if (!auth.username || typeof auth.username !== 'string') problems.push('auth.username is required');
    const hasHash = typeof auth.passwordSha256 === 'string' && /^[0-9a-f]{64}$/i.test(auth.passwordSha256);
    const hasPlain = typeof auth.password === 'string' && auth.password.length > 0;
    if (!hasHash && !hasPlain) problems.push('auth.passwordSha256 (recommended) or auth.password is required');
    if (hasHash && hasPlain) problems.push('use only ONE of auth.passwordSha256 / auth.password');
  }
  if (raw.plan === DEMO_CLIENT_ID && raw.demo != null && typeof raw.demo !== 'object') problems.push('demo must be an object');
  if (raw.plan === DEMO_CLIENT_ID && raw.demo?.games != null && !strList(raw.demo.games)) problems.push('demo.games must be a list of game ids');

  if (problems.length) throw new Error(`clients/${expectedId || raw.id}/client.json: ${problems.join(' · ')}`);

  const features = { ...(plan.features || {}), ...(raw.features && typeof raw.features === 'object' ? raw.features : {}) };
  let demo = null;
  if (raw.plan === DEMO_CLIENT_ID) {
    const d = raw.demo || {};
    demo = {
      games: strList(d.games) ? [...d.games] : [],
      sessionMinutes: clampNum(d.sessionMinutes ?? plan.sessionMinutes, 1, 120, DEMO_DEFAULTS.sessionMinutes),
      maxSessionsPerDay: clampNum(d.maxSessionsPerDay, 1, 1000, DEMO_DEFAULTS.maxSessionsPerDay),
      replay: d.replay !== undefined ? !!d.replay : (features.replay !== false),
      saveResults: d.saveResults !== undefined ? !!d.saveResults : !!features.saveResults,
      ctaUrl: typeof d.ctaUrl === 'string' ? d.ctaUrl : null,
    };
    features.replay = demo.replay;
    features.saveResults = demo.saveResults;
    if (d.features && typeof d.features === 'object') Object.assign(features, d.features);
  }

  return {
    id: raw.id,
    plan: raw.plan,
    planConfig: plan,
    active: raw.active !== false,
    displayName: raw.displayName || null,
    subscription: needsSubscription ? { start: raw.subscription.start, end: raw.subscription.end, startMs, endMs } : null,
    auth: needsSubscription ? {
      username: String(raw.auth.username),
      passwordSha256: raw.auth.passwordSha256 ? raw.auth.passwordSha256.toLowerCase() : null,
      password: raw.auth.passwordSha256 ? null : raw.auth.password,
    } : null,
    games: {
      enabled: Array.isArray(games.enabled) ? [...games.enabled] : [],
      disabled: Array.isArray(games.disabled) ? [...games.disabled] : [],
    },
    categories: Array.isArray(raw.categories) && raw.categories.length ? [...raw.categories] : null,
    maxStations: raw.maxStations != null ? clampNum(raw.maxStations, 1, 10000, plan.maxStations) : (plan.maxStations ?? null),
    sessionMinutes: demo ? demo.sessionMinutes : (raw.sessionMinutes != null ? clampNum(raw.sessionMinutes, 1, 600, null) : (plan.sessionMinutes ?? null)),
    features,
    demo,
    contactUrl: typeof raw.contactUrl === 'string' ? raw.contactUrl : null,
    branding: raw.branding && typeof raw.branding === 'object' ? raw.branding : null,
    home: raw.home && typeof raw.home === 'object' ? raw.home : null,
  };
}

/**
 * Is the client allowed to run at time `now`?
 * @returns {{ok:boolean, status:'ok'|'public'|'demo'|'suspended'|'not-started'|'expired', daysLeft:number|null}}
 */
export function evaluateLicense(client, now) {
  if (!client.active) return { ok: false, status: 'suspended', daysLeft: null };
  if (!client.subscription) return { ok: true, status: client.plan === DEMO_CLIENT_ID ? 'demo' : 'public', daysLeft: null };
  const { startMs, endMs } = client.subscription;
  if (now < startMs) return { ok: false, status: 'not-started', daysLeft: null };
  if (now > endMs) return { ok: false, status: 'expired', daysLeft: 0 };
  return { ok: true, status: 'ok', daysLeft: Math.max(0, Math.ceil((endMs - now) / DAY)) };
}

/** The clock we trust: the newest of server time, this device's clock and the newest time ever seen. */
export function trustedNow({ serverMs = NaN, localMs = Date.now(), lastSeenMs = 0 } = {}) {
  const candidates = [localMs, lastSeenMs].filter(Number.isFinite);
  if (Number.isFinite(serverMs)) candidates.push(serverMs);
  return Math.max(...candidates);
}

/**
 * Which games can this client see and play?
 * @param client   normalised client
 * @param games    list of game configs (from the manifest)
 * @param license  result of evaluateLicense
 * @param loggedIn whether the client is signed in (always true for no-login plans)
 * @returns Map<gameId, {visible:boolean, playable:boolean, reason:string}>
 *   reason: 'ok' | 'premium' | 'not-in-plan' | 'coming-soon' | 'feature' | 'license' | 'login'
 */
export function computeAccess(client, games, license, loggedIn = true) {
  const plan = client.planConfig;
  const out = new Map();
  const listed = client.plan === DEMO_CLIENT_ID ? client.demo.games : client.games.enabled;
  for (const g of games) {
    if (g.enabled === false) continue;
    if (g.visibility === 'private' && !(plan.privateGames && Array.isArray(g.owners) && g.owners.includes(client.id))) continue;
    if (client.games.disabled.includes(g.id)) continue;

    let allowed;
    let reason = 'ok';
    if (plan.gameAccess === 'free') allowed = g.access === 'free';
    else if (plan.gameAccess === 'list') allowed = listed.includes(g.id);
    else allowed = listed.length ? listed.includes(g.id) : true;
    if (allowed && client.categories && !client.categories.includes(g.category)) allowed = false;
    if (!allowed) reason = g.access === 'premium' ? 'premium' : 'not-in-plan';

    if (g.status === 'coming-soon') { allowed = false; reason = 'coming-soon'; }
    if (allowed && g.tracking === 'full-body' && client.features.fullBodyTracking === false) { allowed = false; reason = 'feature'; }
    if (allowed && !license.ok) { allowed = false; reason = 'license'; }
    if (allowed && !loggedIn) { allowed = false; reason = 'login'; }

    const visible = allowed || plan.showLockedGames;
    if (!visible) continue;
    out.set(g.id, { visible, playable: allowed, reason });
  }
  return out;
}

/** Demo rule: may another session start today? */
export function demoSessionAllowed(countToday, max) {
  return max == null || countToday < max;
}

export function todayKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function sha256Hex(text) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Secure context (HTTPS or localhost) is required for login');
  const buf = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The value stored in client.json → auth.passwordSha256 (salted with the client id — same as Doodle World). */
export function passwordHash(clientId, password) {
  return sha256Hex(`${clientId}:${password}`);
}

export async function checkCredentials(client, username, password) {
  if (!client.auth) return true;
  if (String(username).trim().toLowerCase() !== client.auth.username.trim().toLowerCase()) return false;
  if (client.auth.passwordSha256) return (await passwordHash(client.id, password)) === client.auth.passwordSha256;
  return password === client.auth.password;
}

/** Remember-me token: changes whenever the username or password in client.json changes. */
export function sessionToken(client) {
  const secret = client.auth.passwordSha256 || `plain:${client.auth.password}`;
  return sha256Hex(`vm-login-v1|${client.id}|${client.auth.username.toLowerCase()}|${secret}`);
}
