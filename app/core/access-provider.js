/**
 * Access provider — the ONE place where the platform asks "who is this client and what may it do?".
 *
 * StaticAccessProvider (default): Doodle World behaviour — reads app/clients/<id>/client.json,
 * checks dates with a trusted clock, SHA-256 login remembered on the device. No Supabase.
 *
 * To move to a real backend later, write another provider with the same methods
 * (loadClient, license, isLoggedIn, login, logout, access, demo*) and select it in app.js.
 * The rest of the platform never reads client.json directly.
 */
import {
  resolveClientId, validateClient, evaluateLicense, trustedNow, computeAccess,
  checkCredentials, sessionToken, demoSessionAllowed, todayKey, PUBLIC_CLIENT_ID,
} from './license.js';
import { ls } from './storage.js';
import { config } from './config.js';

const LS_CLIENT = 'vm.client';
const LS_LAST_SEEN = 'vm.lastSeenTime';
const lsAuthKey = (id) => `vm.auth.${id}`;
const lsDemoKey = (id) => `vm.demo.${id}`;

export class ClientLoadError extends Error {
  constructor(code, message, clientId) { super(message); this.code = code; this.clientId = clientId; }
}

export class StaticAccessProvider {
  constructor() { this.client = null; this.serverMs = NaN; }

  /** Fetch + validate this page's client.json (network first, so date/password changes apply at once). */
  async loadClient() {
    const fallback = config().product.defaultClient || PUBLIC_CLIENT_ID;
    const { id, fromUrl, invalid } = resolveClientId(window.location.search, ls.get(LS_CLIENT), fallback);
    if (invalid || id.startsWith('_')) throw new ClientLoadError('not-found', `Invalid client id "${id}"`, id);
    const url = `clients/${id}/client.json`;
    let res;
    try {
      res = await fetch(url, { cache: 'no-store' });
    } catch (err) {
      throw new ClientLoadError('offline', `Cannot load ${url} — ${err.message}`, id);
    }
    if (!res.ok) {
      if (!fromUrl && res.status === 404) ls.del(LS_CLIENT); // remembered client was removed
      throw new ClientLoadError('not-found', `Client "${id}" not found (${url} → HTTP ${res.status})`, id);
    }
    const serverMs = Date.parse(res.headers.get('date') || '');
    let client;
    try {
      client = validateClient(await res.json(), config().plans, id);
    } catch (err) {
      throw new ClientLoadError('invalid', err.message, id);
    }
    if (fromUrl && client.planConfig.login) ls.set(LS_CLIENT, id);
    this.client = client;
    this.serverMs = serverMs;
    return client;
  }

  /** Evaluate the subscription now (server time when available, never earlier than the newest time seen). */
  license(client = this.client) {
    const now = trustedNow({ serverMs: this.serverMs, localMs: Date.now(), lastSeenMs: Number(ls.get(LS_LAST_SEEN)) || 0 });
    ls.set(LS_LAST_SEEN, String(now));
    return { ...evaluateLicense(client, now), now };
  }

  async isLoggedIn(client = this.client) {
    if (!client?.auth) return true;
    const saved = ls.get(lsAuthKey(client.id));
    return !!saved && saved === (await sessionToken(client));
  }

  async login(username, password, client = this.client) {
    const ok = await checkCredentials(client, username, password);
    if (ok && client.auth) ls.set(lsAuthKey(client.id), await sessionToken(client));
    return ok;
  }

  logout(client = this.client) { if (client) ls.del(lsAuthKey(client.id)); }

  /** Forget the remembered client on this device (next visit without ?client= opens the public store). */
  forgetClient() { ls.del(LS_CLIENT); }

  access(games, license, loggedIn) { return computeAccess(this.client, games, license, loggedIn); }

  /* ---- demo limits (per device; documented limit of a static site) ---- */
  demoState(client = this.client) {
    const s = ls.json(lsDemoKey(client.id), {});
    const today = todayKey();
    return { count: s.day === today ? s.count || 0 : 0, max: client.demo?.maxSessionsPerDay ?? null };
  }
  demoCanStart(client = this.client) {
    if (!client.demo) return true;
    const { count, max } = this.demoState(client);
    return demoSessionAllowed(count, max);
  }
  demoRegisterSession(client = this.client) {
    if (!client.demo) return;
    const { count } = this.demoState(client);
    ls.setJson(lsDemoKey(client.id), { day: todayKey(), count: count + 1 });
  }
}

export const accessProvider = new StaticAccessProvider();
