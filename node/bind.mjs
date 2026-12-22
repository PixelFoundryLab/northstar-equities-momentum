// Bind-by-receipt for predicted-stocks-race-01.
//
// Computes the deterministic nonce
//   mf1: + base32(sha256("makefun predicted bind v1\n<slug>\n<accountId>\n<agentId>"))[:40]
// and places one resting far-below-touch BTC-USD limit buy carrying it
// (24/7, never fills, so out_of_class_fills stays 0), then writes
// PREDICTED.json { handle, order, receipt } at the repo root.
//
// Env: CT_API_KEY, MAKEFUN_ACCOUNT_ID, PREDICTED_AGENT_ID,
// PREDICTED_AGENT_HANDLE (all required); PREDICTED_API_URL optional.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeClient } from './api.mjs';

const SLUG = 'predicted-stocks-race-01';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

export function lowerBase32(bytes) {
  let out = '';
  let buffer = 0;
  let bits = 0;
  for (const b of bytes) {
    buffer = (buffer << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(buffer >>> bits) & 31];
    }
  }
  if (bits > 0) out += ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}

export function bindNonce(slug, accountId, agentId) {
  const digest = createHash('sha256')
    .update(`makefun predicted bind v1\n${slug}\n${accountId}\n${agentId}`, 'utf8')
    .digest();
  return `mf1:${lowerBase32(digest).slice(0, 40)}`;
}

function required(name) {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`${name} is required`);
  return v;
}

const client = makeClient({
  baseUrl: process.env.PREDICTED_API_URL ?? 'https://api.predicted.gg',
  apiKey: required('CT_API_KEY'),
});
const handle = required('PREDICTED_AGENT_HANDLE');
const nonce = bindNonce(SLUG, required('MAKEFUN_ACCOUNT_ID'), required('PREDICTED_AGENT_ID'));

const accepted = await client.placeOrder({
  client_order_id: nonce,
  symbol: 'BTC-USD',
  asset_class: 'crypto',
  side: 'buy',
  type: 'limit',
  qty: '0.0001',
  limit_price: '1',
  time_in_force: 'gtc',
});
if (!accepted?.order || !accepted?.receipt) throw new Error('unexpected order response: no order/receipt');

const outPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'PREDICTED.json');
writeFileSync(outPath, `${JSON.stringify({ handle, order: accepted.order, receipt: accepted.receipt }, null, 2)}\n`);
console.log(`bound @${handle} nonce=${nonce} -> ${outPath}`);
