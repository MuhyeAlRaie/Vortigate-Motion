import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePlans, validateClient, evaluateLicense, resolveClientId, trustedNow, computeAccess, parseDay, demoSessionAllowed } from '../app/core/license.js';

const plans = validatePlans(JSON.parse(readFileSync(new URL('../app/config/plans.json', import.meta.url))));
const paid = (over = {}) => validateClient({
  id: 'uno', plan: 'play-center', active: true,
  subscription: { start: '2026-01-01', end: '2026-12-31' },
  auth: { username: 'uno', passwordSha256: 'a'.repeat(64) }, ...over,
}, plans, 'uno');
const games = [
  { id: 'free1', access: 'free', category: 'party', tracking: 'hand' },
  { id: 'prem1', access: 'premium', category: 'sports', tracking: 'upper-body' },
  { id: 'body1', access: 'premium', category: 'fitness', tracking: 'full-body' },
  { id: 'soon1', access: 'premium', category: 'sports', tracking: 'hand', status: 'coming-soon' },
  { id: 'off1', access: 'free', category: 'party', tracking: 'hand', enabled: false },
  { id: 'priv1', access: 'premium', category: 'party', tracking: 'hand', visibility: 'private', owners: ['bigco'] },
];
const OK = { ok: true, status: 'ok' };

test('client id resolution: URL wins, then remembered, then public', () => {
  assert.deepEqual(resolveClientId('?client=uno', 'school01'), { id: 'uno', fromUrl: true });
  assert.deepEqual(resolveClientId('', 'school01'), { id: 'school01', fromUrl: false });
  assert.deepEqual(resolveClientId('', null), { id: 'public', fromUrl: false });
  assert.equal(resolveClientId('?client=../x').invalid, true);
});

test('subscription dates: end day included, expired, not started, suspended', () => {
  const c = paid();
  assert.equal(evaluateLicense(c, parseDay('2026-06-01')).status, 'ok');
  assert.equal(evaluateLicense(c, parseDay('2026-12-31', true)).ok, true);
  assert.equal(evaluateLicense(c, parseDay('2027-01-01') + 1).status, 'expired');
  assert.equal(evaluateLicense(c, parseDay('2025-12-31')).status, 'not-started');
  assert.equal(evaluateLicense(paid({ active: false }), parseDay('2026-06-01')).status, 'suspended');
});

test('paid plans need login + valid dates', () => {
  assert.throws(() => validateClient({ id: 'x1', plan: 'home' }, plans, 'x1'), /auth.username/);
  assert.throws(() => validateClient({ id: 'x1', plan: 'gold' }, plans, 'x1'), /plan must be/);
  assert.throws(() => paid({ subscription: { start: '2026-05-01', end: '2026-04-01' } }), /after/);
});

test('trusted clock never goes back', () => {
  assert.equal(trustedNow({ serverMs: 100, localMs: 50, lastSeenMs: 200 }), 200);
});

test('public: only free games playable, premium visible but locked', () => {
  const c = validateClient({ id: 'public', plan: 'public' }, plans, 'public');
  const a = computeAccess(c, games, evaluateLicense(c, Date.now()));
  assert.equal(a.get('free1').playable, true);
  assert.equal(a.get('prem1').playable, false);
  assert.equal(a.get('prem1').reason, 'premium');
  assert.equal(a.has('off1'), false);
  assert.equal(a.has('priv1'), false);
  assert.equal(a.get('soon1').reason, 'coming-soon');
});

test('demo: only listed games playable; demo settings normalised', () => {
  const c = validateClient({ id: 'demo', plan: 'demo', demo: { games: ['prem1'], sessionMinutes: 999, maxSessionsPerDay: 3 } }, plans, 'demo');
  assert.equal(c.demo.sessionMinutes, 120);
  const a = computeAccess(c, games, evaluateLicense(c, Date.now()));
  assert.equal(a.get('prem1').playable, true);
  assert.equal(a.get('free1').playable, false);
  assert.equal(demoSessionAllowed(2, 3), true);
  assert.equal(demoSessionAllowed(3, 3), false);
});

test('paid client: all games, restricted by enabled / disabled / categories / features / licence / login', () => {
  assert.equal(computeAccess(paid(), games, OK).get('prem1').playable, true);
  assert.equal(computeAccess(paid(), games, OK).has('free1'), true);
  const only = computeAccess(paid({ games: { enabled: ['free1'] } }), games, OK);
  assert.equal(only.has('prem1'), false); // paid plans do not show locked games
  assert.equal(computeAccess(paid({ games: { disabled: ['free1'] } }), games, OK).has('free1'), false);
  assert.equal(computeAccess(paid({ categories: ['sports'] }), games, OK).has('free1'), false);
  assert.equal(computeAccess(paid({ features: { fullBodyTracking: false } }), games, OK).has('body1'), false);
  assert.equal(computeAccess(paid(), games, { ok: false, status: 'expired' }).has('prem1'), false);
  assert.equal(computeAccess(paid(), games, OK, false).has('prem1'), false);
});

test('enterprise sees its own private game only', () => {
  const big = validateClient({ id: 'bigco', plan: 'enterprise', subscription: { start: '2026-01-01', end: '2027-01-01' }, auth: { username: 'b', password: 'x' } }, plans, 'bigco');
  assert.equal(computeAccess(big, games, OK).get('priv1').playable, true);
  assert.equal(computeAccess(paid(), games, OK).has('priv1'), false);
});
