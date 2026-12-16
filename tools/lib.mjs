/** Shared helpers for the Node tools (client files, plans, games). No dependencies. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';
import { validatePlans, validateClient, evaluateLicense } from '../app/core/license.js';
import { validateManifest, validateGameConfig } from '../app/core/game-schema.js';

export const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
export const APP = join(ROOT, 'app');
export const APP_URL = process.env.VM_APP_URL || 'https://motion.vortigate.com/';
export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
export const writeJson = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`);

export const plans = () => validatePlans(readJson(join(APP, 'config/plans.json')));
export const passwordHash = (id, pw) => createHash('sha256').update(`${id}:${pw}`).digest('hex');
export const randomPassword = () => randomBytes(9).toString('base64url');
export const pad = (n) => String(n).padStart(2, '0');
export const fmtDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addMonths(start, months) {
  const [y, m, d] = start.split('-').map(Number);
  return fmtDay(new Date(y, m - 1 + months, d - 1));
}

export function clientIds({ templates = false } = {}) {
  return readdirSync(join(APP, 'clients')).filter((d) => (templates || !d.startsWith('_')) && existsSync(join(APP, 'clients', d, 'client.json'))).sort();
}
export const clientPath = (id) => join(APP, 'clients', id, 'client.json');
export const readClient = (id) => readJson(clientPath(id));
export function writeClient(id, raw) {
  validateClient(raw, plans(), id);
  mkdirSync(join(APP, 'clients', id), { recursive: true });
  writeJson(clientPath(id), raw);
}

export function games() {
  return validateManifest(readJson(join(APP, 'games/manifest.json'))).map((e) => ({ ...validateGameConfig(readJson(join(APP, 'games', e.id, 'config.json')), e.id), manifest: e }));
}

export function clientStatus(raw, now = Date.now()) {
  const c = validateClient(raw, plans(), raw.id);
  return { client: c, license: evaluateLicense(c, now) };
}

export { validateClient, validateGameConfig, validateManifest };
