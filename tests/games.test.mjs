import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { validateManifest, validateGameConfig, searchGames } from '../app/core/game-schema.js';
import { validatePlans, validateClient } from '../app/core/license.js';
import { frameScores } from '../app/games/bowling/scoring.js';

const app = new URL('../app/', import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, app)));

test('manifest + every game config is valid and has its files', () => {
  const entries = validateManifest(json('games/manifest.json'));
  assert.ok(entries.length >= 10);
  for (const e of entries) {
    const cfg = validateGameConfig(json(`games/${e.id}/config.json`), e.id);
    assert.ok(existsSync(new URL(`games/${e.id}/${cfg.thumbnail}`, app)), `${e.id} thumbnail`);
    if (cfg.status === 'available') {
      for (const f of [cfg.entry, 'game.js', 'environment.js']) assert.ok(existsSync(new URL(`games/${e.id}/${f}`, app)), `${e.id}/${f}`);
    }
  }
});

test('no game folder is missing from the manifest', () => {
  const ids = new Set(validateManifest(json('games/manifest.json')).map((e) => e.id));
  for (const d of readdirSync(new URL('games/', app), { withFileTypes: true })) {
    if (d.isDirectory() && !d.name.startsWith('_')) assert.ok(ids.has(d.name), `${d.name} not in manifest`);
  }
});

test('invalid game configs are rejected', () => {
  assert.throws(() => validateGameConfig({ id: 'x1', title: 'X', shortDescription: 'x', category: 'a', tracking: 'feet', access: 'free', version: '1.0.0', entry: 'a.html' }), /tracking/);
  assert.throws(() => validateGameConfig({ id: 'x1', title: 'X', shortDescription: 'x', category: 'a', tracking: 'hand', access: 'free', version: '1', entry: 'a.html' }), /version/);
});

test('every client file is valid and lists existing games', () => {
  const plans = validatePlans(json('config/plans.json'));
  const ids = new Set(validateManifest(json('games/manifest.json')).map((e) => e.id));
  for (const d of readdirSync(new URL('clients/', app))) {
    if (d.startsWith('_')) continue;
    const c = validateClient(json(`clients/${d}/client.json`), plans, d);
    for (const g of [...c.games.enabled, ...c.games.disabled, ...(c.demo?.games || [])]) assert.ok(ids.has(g), `${d}: unknown game ${g}`);
  }
});

test('search matches both languages', () => {
  const games = [{ id: 'a', title: { en: 'Strike Bowling', ar: 'بولينغ' }, shortDescription: { en: '', ar: '' }, category: 'sports', tags: [] }];
  assert.equal(searchGames(games, 'bowl').length, 1);
  assert.equal(searchGames(games, 'بولينغ').length, 1);
  assert.equal(searchGames(games, 'zzz').length, 0);
});

test('bowling scoring (strikes, spares, last frame)', () => {
  assert.deepEqual(frameScores([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]).at(-1), 300);
  assert.deepEqual(frameScores(Array(21).fill(5)).at(-1), 150);
  assert.deepEqual(frameScores([3, 4, 10, 5, 5, 2, 0], 5), [7, 27, 39, 41]);
  assert.deepEqual(frameScores([9, 0], 5), [9]);
  assert.deepEqual(frameScores([10, 3], 5), []);
});
