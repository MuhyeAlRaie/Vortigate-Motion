/** Shared state of the running platform (client, licence, games, access). */
import { accessProvider } from '../core/access-provider.js';
import { allGames, getGame } from '../core/game-manager.js';
import { config } from '../core/config.js';
import { bi } from '../core/i18n.js';

export const ctx = {
  client: null,
  license: null,
  loggedIn: true,
  access: new Map(),
};

export function refreshAccess() {
  ctx.access = accessProvider.access(allGames(), ctx.license, ctx.loggedIn);
  return ctx.access;
}

/** Games this visitor can see, in manifest order. */
export function visibleGames() { return allGames().filter((g) => ctx.access.has(g.id)); }
export function accessOf(id) { return ctx.access.get(id) || { visible: false, playable: false, reason: 'not-in-plan' }; }
export function playableGames() { return visibleGames().filter((g) => accessOf(g.id).playable); }
export { getGame };

export function isDemo() { return ctx.client?.plan === 'demo'; }
export function isPublic() { return ctx.client?.plan === 'public'; }
export function clientName() {
  const b = brandingAllowed() ? ctx.client?.branding?.name : null;
  return bi(b || ctx.client?.displayName) || config().product.productName;
}
export function brandingAllowed() { return (ctx.client?.planConfig?.branding || 'none') !== 'none'; }
export function contactUrl() { return ctx.client?.contactUrl || ctx.client?.demo?.ctaUrl || config().product.contactUrl; }
export function categoryById(id) { return config().categories.find((c) => c.id === id) || null; }

/** Keep ?client= on links that leave the hash router (e.g. "Try the demo"). */
export function clientLink(id, hash = '#/') {
  const u = new URL(window.location.href);
  u.searchParams.set('client', id);
  u.hash = hash;
  return u.toString();
}
