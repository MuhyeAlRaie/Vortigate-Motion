#!/usr/bin/env node
/** Validate games/manifest.json and every games/<id>/config.json (+ entry files). Exit 1 on problems. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { APP, readJson, validateManifest, validateGameConfig } from './lib.mjs';

let errors = 0; const rows = [];
const entries = validateManifest(readJson(join(APP, 'games/manifest.json')));
for (const e of entries) {
  try {
    const cfg = validateGameConfig(readJson(join(APP, 'games', e.id, 'config.json')), e.id);
    const need = [cfg.thumbnail, cfg.banner].filter(Boolean);
    if (cfg.status === 'available') need.push(cfg.entry);
    for (const f of need) if (!existsSync(join(APP, 'games', e.id, f))) throw new Error(`missing file ${f}`);
    rows.push({ game: e.id, version: cfg.version, tracking: cfg.tracking, players: `${cfg.players.min}-${cfg.players.max}`, access: cfg.access, status: cfg.status, enabled: e.enabled && cfg.enabled });
  } catch (err) { errors++; rows.push({ game: e.id, version: '✗', tracking: err.message }); }
}
const listed = new Set(entries.map((e) => e.id));
for (const d of readdirSync(join(APP, 'games'), { withFileTypes: true })) {
  if (d.isDirectory() && !d.name.startsWith('_') && !listed.has(d.name)) { errors++; rows.push({ game: d.name, version: '✗', tracking: 'folder not listed in games/manifest.json' }); }
}
console.table(rows);
if (errors) { console.error(`✗ ${errors} problem(s)`); process.exit(1); }
console.log(`✓ ${entries.length} games valid`);
