#!/usr/bin/env node
/**
 * Vortigate Motion — local admin dashboard (no Supabase, no server in production).
 *
 *   npm run admin   →   http://localhost:4180
 *
 * Runs ONLY on the Vortigate computer (bound to 127.0.0.1) and edits the client files in
 * app/clients/<id>/client.json + logos in app/assets/clients/<id>/. "Publish" commits and pushes
 * with git, and GitHub Pages deploys the change (clients pick it up within 5 minutes).
 * The admin is never deployed: GitHub Pages only publishes the app/ folder.
 */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOT, APP, APP_URL, plans, games, clientIds, readClient, writeClient, clientStatus, passwordHash, randomPassword, fmtDay, addMonths, readJson } from '../tools/lib.mjs';
import { CLIENT_ID_RE } from '../app/core/license.js';

const PORT = Number(process.env.ADMIN_PORT || 4180);
const HERE = fileURLToPath(new URL('.', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };

const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
const body = (req) => new Promise((resolve, reject) => {
  let s = ''; req.on('data', (c) => { s += c; if (s.length > 8e6) reject(new Error('too large')); });
  req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
});

function state() {
  const now = Date.now();
  const clients = clientIds().map((id) => {
    const raw = readClient(id);
    try { const { license } = clientStatus(raw, now); return { raw, status: license.status, daysLeft: license.daysLeft, error: null }; }
    catch (err) { return { raw, status: 'invalid', daysLeft: null, error: err.message }; }
  });
  return {
    appUrl: APP_URL, today: fmtDay(new Date()),
    plans: plans(),
    categories: readJson(join(APP, 'config/categories.json')).categories,
    games: games().map((g) => ({ id: g.id, title: g.title, access: g.access, status: g.status, tracking: g.tracking, category: g.category, players: g.players, enabled: g.enabled && g.manifest.enabled })),
    clients,
    git: existsSync(join(ROOT, '.git')),
  };
}

/** Only known fields are accepted from the dashboard. */
function merge(raw, patch) {
  const out = { ...raw };
  for (const k of ['plan', 'active', 'displayName', 'subscription', 'games', 'categories', 'maxStations', 'features', 'branding', 'home', 'contactUrl', 'demo']) if (k in patch) out[k] = patch[k];
  if (patch.auth?.username) out.auth = { ...(out.auth || {}), username: patch.auth.username };
  return out;
}

function git(args) {
  return new Promise((resolve) => execFile('git', args, { cwd: ROOT }, (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout}${stderr}`.trim() })));
}

async function api(req, res, path) {
  const m = path.match(/^\/api\/clients\/([a-z0-9-]+)(\/(password|logo))?$/);
  if (req.method === 'GET' && path === '/api/state') return send(res, 200, state());

  if (req.method === 'POST' && path === '/api/clients') {
    const b = await body(req);
    const id = String(b.id || '').trim();
    if (!CLIENT_ID_RE.test(id) || ['public', 'demo'].includes(id)) return send(res, 400, { error: 'Client id: lowercase letters, digits and dashes (2–48)' });
    if (existsSync(join(APP, 'clients', id, 'client.json'))) return send(res, 400, { error: `Client "${id}" already exists` });
    const plan = plans()[b.plan];
    if (!plan || !plan.login) return send(res, 400, { error: 'Choose a paid plan' });
    const password = b.password || randomPassword();
    const start = b.start || fmtDay(new Date());
    const raw = {
      id, plan: b.plan, active: true,
      displayName: { en: b.nameEn || id, ar: b.nameAr || b.nameEn || id },
      subscription: { start, end: b.end || addMonths(start, Number(b.months || 12)) },
      auth: { username: b.username || id, passwordSha256: passwordHash(id, password) },
      games: { enabled: [], disabled: [] }, categories: [], maxStations: plan.maxStations || 1, features: {},
      branding: { name: { en: b.nameEn || id, ar: b.nameAr || b.nameEn || id } }, home: {},
      contactUrl: `${APP_URL}#/page/contact`,
      _notes: `Created ${fmtDay(new Date())} in the admin dashboard.`,
    };
    writeClient(id, raw);
    return send(res, 200, { ok: true, id, password, link: `${APP_URL}?client=${id}` });
  }

  if (m && !m[2] && req.method === 'PUT') {
    const id = m[1];
    const raw = merge(readClient(id), await body(req));
    try { writeClient(id, raw); } catch (err) { return send(res, 400, { error: err.message }); }
    return send(res, 200, { ok: true });
  }

  if (m && m[3] === 'password' && req.method === 'POST') {
    const id = m[1]; const b = await body(req);
    const raw = readClient(id);
    if (!raw.auth) return send(res, 400, { error: 'This client has no login' });
    const password = b.password || randomPassword();
    raw.auth = { username: raw.auth.username, passwordSha256: passwordHash(id, password) };
    writeClient(id, raw);
    return send(res, 200, { ok: true, password });
  }

  if (m && m[3] === 'logo' && req.method === 'POST') {
    const id = m[1]; const b = await body(req);
    const mt = String(b.dataUrl || '').match(/^data:image\/(png|jpeg|webp|svg\+xml);base64,(.+)$/);
    if (!mt) return send(res, 400, { error: 'Logo must be PNG, JPG, WebP or SVG' });
    const ext = { png: 'png', jpeg: 'jpg', webp: 'webp', 'svg+xml': 'svg' }[mt[1]];
    const dir = join(APP, 'assets', 'clients', id);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `logo.${ext}`), Buffer.from(mt[2], 'base64'));
    const raw = readClient(id);
    raw.branding = { ...(raw.branding || {}), logo: `assets/clients/${id}/logo.${ext}` };
    writeClient(id, raw);
    return send(res, 200, { ok: true, logo: raw.branding.logo });
  }

  if (m && !m[2] && req.method === 'DELETE') {
    const id = m[1];
    if (['public', 'demo'].includes(id)) return send(res, 400, { error: 'public and demo cannot be removed' });
    // archived, not deleted: folders starting with _ can never be opened
    await rename(join(APP, 'clients', id), join(APP, 'clients', `_archived-${id}-${Date.now()}`));
    return send(res, 200, { ok: true });
  }

  if (req.method === 'POST' && path === '/api/publish') {
    if (!existsSync(join(ROOT, '.git'))) return send(res, 400, { error: 'This folder is not a git repository yet (see docs/DEPLOYMENT.md).' });
    const b = await body(req);
    const steps = [['add', '-A', 'app/clients', 'app/assets/clients'], ['commit', '-m', b.message || 'Update clients (admin dashboard)'], ['push']];
    const log = [];
    for (const s of steps) { const r = await git(s); log.push(`$ git ${s.join(' ')}\n${r.out}`); if (!r.ok && !/nothing to commit/.test(r.out)) return send(res, 200, { ok: false, log: log.join('\n\n') }); }
    return send(res, 200, { ok: true, log: log.join('\n\n') });
  }
  return send(res, 404, { error: 'unknown API' });
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    if (path.startsWith('/api/')) return await api(req, res, path);
    // dashboard files + read-only access to app/ (logos, game thumbnails)
    let file = path === '/' ? join(HERE, 'index.html') : path.startsWith('/app/') ? normalize(join(APP, path.slice(5))) : normalize(join(HERE, path));
    if (!file.startsWith(HERE) && !file.startsWith(APP)) { res.writeHead(403).end(); return; }
    if (file.endsWith('server.mjs')) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch (err) {
    if (path.startsWith('/api/')) send(res, 500, { error: err.message });
    else { res.writeHead(404).end('not found'); }
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Vortigate Motion admin → http://localhost:${PORT}  (local only)`));
