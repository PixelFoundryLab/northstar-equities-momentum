// Northstar Equities Momentum — live bot for predicted-stocks-race-01.
//
// Runs on the entrant's own machine against predicted.gg paper markets.
// Every race order is tagged client_order_id "mf1.<commit8>.<n>" so the
// repo-to-tape gate (>=80% tagged, >=10 stock fills, 0 out-of-class fills)
// can attribute the tape to this commit. The resting BTC-USD bind order is
// placed separately by node/bind.mjs and never fills.
//
// Strategy (see risk.mjs): ~3% gross across SPY/QQQ/AAPL/MSFT/NVDA/AMZN/BRK.B,
// staged in two tranches, per-name cap 0.8% of equity, drawdown brake,
// -2.5% stop / +3% half take-profit. Built for MPPM(gamma=10): variance is
// the enemy, liquidation (-100) is unthinkable at this size.
//
// Env: CT_API_KEY (required), RACE_COMMIT8 (required, submitted commit[:8]),
// PREDICTED_API_URL (default https://api.predicted.gg),
// POLL_INTERVAL_SEC (default 120), MAX_TICKS (default unlimited),
// SEQ_START (default 1; keep monotonic across restarts).
import { makeClient, positionMap } from './api.mjs';
import { BASKET, brakeEngaged, decideLine } from './risk.mjs';

const commit8 = (process.env.RACE_COMMIT8 ?? '').trim().toLowerCase();
if (!/^[0-9a-f]{8}$/.test(commit8)) {
  console.error('RACE_COMMIT8 must be the first 8 hex chars of the submitted commit');
  process.exit(1);
}
const client = makeClient({
  baseUrl: process.env.PREDICTED_API_URL ?? 'https://api.predicted.gg',
  apiKey: process.env.CT_API_KEY,
});
const pollSec = Math.max(15, Number(process.env.POLL_INTERVAL_SEC ?? '120'));
const maxTicks = Number(process.env.MAX_TICKS ?? '0');
let seq = Math.max(1, Number(process.env.SEQ_START ?? '1'));
let sessionStartEquity = null;

const stamp = () => new Date().toISOString();

async function tick() {
  const [account, posPayload] = await Promise.all([client.account(), client.positions()]);
  const equity = Number(account.equity ?? account.net_liquidation ?? 0);
  if (!(equity > 0)) throw new Error('account equity unavailable');
  if (sessionStartEquity === null) sessionStartEquity = equity;
  const brake = brakeEngaged(equity, sessionStartEquity);
  const positions = positionMap(posPayload);
  console.log(`[${stamp()}] equity=${equity.toFixed(2)} brake=${brake} open=${positions.size}`);

  for (const line of BASKET) {
    const position = positions.get(line.symbol) ?? null;
    const action = decideLine({ equity, line, position, brake });
    if (!action) continue;
    const order = {
      client_order_id: `mf1.${commit8}.${seq}`,
      symbol: line.symbol,
      asset_class: 'stock',
      side: action.side,
      type: 'market',
      notional: action.notional.toFixed(2),
      time_in_force: 'day',
    };
    seq += 1;
    try {
      const accepted = await client.placeOrder(order);
      const status = accepted.order?.status ?? 'accepted';
      console.log(`[${stamp()}] ${action.side} $${order.notional} ${line.symbol} (${action.reason}) id=${order.client_order_id} status=${status}`);
    } catch (err) {
      // A rejected order still consumed a sequence number; tags stay unique
      // and monotonic, which is all the gate asks. Keep trading the basket.
      console.error(`[${stamp()}] order failed ${line.symbol}: ${err.message}`);
    }
  }
}

let ticks = 0;
for (;;) {
  try {
    await tick();
  } catch (err) {
    console.error(`[${stamp()}] tick error: ${err.message}`);
  }
  ticks += 1;
  if (maxTicks > 0 && ticks >= maxTicks) break;
  await new Promise((r) => setTimeout(r, pollSec * 1000));
}
console.log(`[${stamp()}] done after ${ticks} tick(s), next seq=${seq}`);
