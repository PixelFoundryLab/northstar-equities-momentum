// Northstar Equities Momentum — sandbox entrypoint (predicted-stocks-race-01).
// The live bot runs outside the sandbox (node/bot.mjs). In here, offline and
// secret-free, the only scored job is to hand the bind receipt through
// byte-for-byte: /bot/PREDICTED.json -> /output/PREDICTED.json.
// We validate the receipt's shape before copying so a malformed bind fails
// loudly in dev instead of silently at intake.
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_BIND_BYTES = 16_384;
const NONCE_RE = /^mf1:[a-z2-7]{40}$/;

function fail(message: string): never {
  console.error(`northstar: ${message}`);
  process.exit(1);
}

const source = join(BOT_DIR, 'PREDICTED.json');
let raw: string;
try {
  const size = statSync(source).size;
  if (size === 0 || size > MAX_BIND_BYTES) fail(`PREDICTED.json is ${size} bytes, outside 1..${MAX_BIND_BYTES}`);
  raw = readFileSync(source, 'utf8');
} catch (err) {
  fail(`cannot read ${source}: ${(err as Error).message}`);
}

let doc: any;
try {
  doc = JSON.parse(raw!);
} catch (err) {
  fail(`PREDICTED.json is not valid JSON: ${(err as Error).message}`);
}
if (typeof doc?.handle !== 'string' || doc.handle.length === 0) fail('PREDICTED.json has no handle');
const nonce = doc?.order?.client_order_id;
if (typeof nonce !== 'string' || !NONCE_RE.test(nonce)) fail('bind order client_order_id is not an mf1: nonce');
if (typeof doc?.receipt?.signature !== 'string' || doc.receipt.signature.length === 0) {
  fail('PREDICTED.json receipt has no signature');
}

mkdirSync(OUTPUT_DIR, { recursive: true });
copyFileSync(source, join(OUTPUT_DIR, 'PREDICTED.json'));
console.log(`northstar: bind receipt for @${doc.handle} copied (${raw!.length} bytes, nonce ${nonce.slice(0, 12)}…)`);
