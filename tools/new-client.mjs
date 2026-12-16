#!/usr/bin/env node
/**
 * Add a client in one command (same idea as Doodle World's new-client).
 *   npm run new-client -- <client-id> --plan home|school|play-center|enterprise --user <username>
 *        [--password <pw>] [--start 2026-12-01] [--months 12 | --end 2027-11-30] [--name-en "…"] [--name-ar "…"]
 *        [--games id1,id2] [--stations 5]
 */
import { existsSync } from 'node:fs';
import { CLIENT_ID_RE } from '../app/core/license.js';
import { plans, writeClient, clientPath, passwordHash, randomPassword, fmtDay, addMonths, APP_URL } from './lib.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const fail = (m) => { console.error(`✗ ${m}`); process.exit(1); };
const id = process.argv[2];
if (!id || id.startsWith('--')) fail('usage: npm run new-client -- <client-id> --plan <plan> --user <username> [--months 12]');
if (!CLIENT_ID_RE.test(id) || ['demo', 'public'].includes(id)) fail(`client id "${id}" must be lowercase letters, digits and dashes`);
if (existsSync(clientPath(id))) fail(`clients/${id}/client.json already exists — edit it (or use npm run admin)`);
const plan = arg('plan') || 'play-center';
const p = plans()[plan];
if (!p || !p.login) fail(`--plan must be one of: ${Object.entries(plans()).filter(([, v]) => v.login).map(([k]) => k).join(', ')}`);
const user = arg('user') || id;
const password = arg('password') || randomPassword();
const start = arg('start') || fmtDay(new Date());
const end = arg('end') || addMonths(start, Number(arg('months') || 12));
const nameEn = arg('name-en') || id; const nameAr = arg('name-ar') || nameEn;
const raw = {
  id, plan, active: true,
  displayName: { en: nameEn, ar: nameAr },
  subscription: { start, end },
  auth: { username: user, passwordSha256: passwordHash(id, password) },
  games: { enabled: arg('games') ? arg('games').split(',') : [], disabled: [] },
  categories: [],
  maxStations: Number(arg('stations') || p.maxStations || 1),
  features: {},
  branding: { name: { en: nameEn, ar: nameAr } },
  home: {},
  contactUrl: `${APP_URL}#/page/contact`,
  _notes: `Created ${fmtDay(new Date())}. Renew = change subscription.end · Suspend = "active": false · New password = npm run hash-password -- ${id} '<pw>' · Or use npm run admin.`,
};
writeClient(id, raw);
console.log(`✓ app/clients/${id}/client.json created (${plan}, ${start} → ${end})\n`);
console.log('Give the client:');
console.log(`  Link:      ${APP_URL}?client=${id}`);
console.log(`  Username:  ${user}`);
console.log(`  Password:  ${password}`);
console.log('\n(The password is not stored anywhere in clear text — keep it now.)');
