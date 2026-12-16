#!/usr/bin/env node
/** Print the value for client.json → auth.passwordSha256 (same formula as Doodle World).
 *   npm run hash-password -- <client-id> '<password>' */
import { passwordHash } from './lib.mjs';

const [id, pw] = process.argv.slice(2);
if (!id || !pw) { console.error("usage: npm run hash-password -- <client-id> '<password>'"); process.exit(1); }
if (pw.length < 8) console.warn('⚠ use at least 8 characters — client.json is publicly readable');
console.log(passwordHash(id, pw));
