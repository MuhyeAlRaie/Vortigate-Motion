#!/usr/bin/env node
/** Validate every client file and print a subscription overview. Exit 1 on any problem (used by the deploy workflow). */
import { clientIds, readClient, clientStatus, games } from './lib.mjs';

const known = new Set(games().map((g) => g.id));
let errors = 0; const rows = [];
for (const id of clientIds()) {
  try {
    const { client: c, license } = clientStatus(readClient(id));
    for (const g of [...c.games.enabled, ...c.games.disabled, ...(c.demo?.games || [])]) if (!known.has(g)) throw new Error(`unknown game "${g}"`);
    rows.push({ client: id, plan: c.plan, period: c.subscription ? `${c.subscription.start} → ${c.subscription.end}` : '—', status: license.status, daysLeft: license.daysLeft ?? '—' });
  } catch (err) { errors++; rows.push({ client: id, plan: '✗ INVALID', period: err.message, status: '', daysLeft: '' }); }
}
console.table(rows);
const soon = rows.filter((r) => typeof r.daysLeft === 'number' && r.daysLeft <= 14 && r.status === 'ok');
if (soon.length) console.log(`⚠ ending within 14 days: ${soon.map((r) => r.client).join(', ')}`);
if (errors) { console.error(`✗ ${errors} problem(s)`); process.exit(1); }
console.log('✓ all client files are valid');
