#!/usr/bin/env node
/**
 * Create a new game module from the template and register it in games/manifest.json.
 *   npm run new-game -- <game-id> --en "Title" --ar "العنوان" --tracking hand|upper-body|full-body
 *        [--category party] [--access free|premium] [--players 2]
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP, readJson, writeJson, fmtDay } from './lib.mjs';
import { GAME_ID_RE, TRACKING_MODES } from '../app/core/game-schema.js';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const fail = (m) => { console.error(`✗ ${m}`); process.exit(1); };
const id = process.argv[2];
if (!id || !GAME_ID_RE.test(id)) fail('usage: npm run new-game -- <game-id> --en "Title" --ar "العنوان" --tracking hand');
const dir = join(APP, 'games', id);
if (existsSync(dir)) fail(`games/${id} already exists`);
const tracking = arg('tracking') || 'hand';
if (!TRACKING_MODES.includes(tracking)) fail(`--tracking must be ${TRACKING_MODES.join(' | ')}`);
const en = arg('en') || id; const ar = arg('ar') || en;
mkdirSync(join(dir, 'assets'), { recursive: true });
const tpl = join(APP, '..', 'tools', 'templates', 'game');
writeJson(join(dir, 'config.json'), {
  id, title: { en, ar }, shortDescription: { en: `${en} — a new motion game.`, ar: `${ar} — لعبة حركة جديدة.` },
  description: { en: '', ar: '' }, howToPlay: { en: [], ar: [] },
  thumbnail: 'assets/thumb.svg', banner: 'assets/banner.svg', accent: '#17A49C',
  category: arg('category') || 'party', tags: [tracking === 'hand' ? 'hand-tracking' : 'full-body'], tracking,
  players: { min: 1, max: Number(arg('players') || 1) }, requirements: { camera: true, distanceMeters: tracking === 'hand' ? 1 : 2 },
  durationMinutes: 1, access: arg('access') || 'free', visibility: 'public', version: '1.0.0', entry: 'scene.html', enabled: true, status: 'available',
});
for (const f of ['scene.html', 'game.js', 'environment.js']) writeFileSync(join(dir, f), readFileSync(join(tpl, f), 'utf8').replaceAll('__TITLE__', en).replaceAll('__TRACKING__', tracking));
copyFileSync(join(APP, 'games', 'hand-challenge', 'assets', 'thumb.svg'), join(dir, 'assets', 'thumb.svg'));
copyFileSync(join(APP, 'games', 'hand-challenge', 'assets', 'banner.svg'), join(dir, 'assets', 'banner.svg'));
const mf = readJson(join(APP, 'games', 'manifest.json'));
mf.games.push({ id, enabled: true, featured: false, popularity: 50, addedAt: fmtDay(new Date()) });
writeJson(join(APP, 'games', 'manifest.json'), mf);
console.log(`✓ games/${id}/ created and registered in games/manifest.json`);
console.log(`  Edit games/${id}/game.js · replace assets/thumb.svg + banner.svg · test: npm run serve → http://localhost:8080/games/${id}/scene.html (DEV mode) or play it from the store.`);
