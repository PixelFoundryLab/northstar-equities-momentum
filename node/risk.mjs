// Risk sizing for MPPM(gamma=10).
//
// The scorer annualizes two daily splits with relative risk aversion 10, so
// variance is punished roughly five times harder than mean return is
// rewarded, and a liquidation scores -100 outright. The winning shape is
// therefore boring on purpose: a few percent of equity spread over liquid
// names, hard per-name caps, a portfolio drawdown brake, and no leverage,
// no shorting, no averaging into a falling name beyond the plan.

export const RISK = {
  // Total gross exposure target as a fraction of equity. At 3% gross, even a
  // -3% index day costs ~9bp of equity — visible in MPPM, never ruinous.
  grossTargetFrac: 0.03,
  // No single name above 0.8% of equity.
  perNameCapFrac: 0.008,
  // Stop adding if equity is down this much from the session start snapshot.
  drawdownBrakeFrac: 0.004,
  // Trim a name that has fallen this far below its average entry.
  stopLossFrac: 0.025,
  // Take profit into strength to bank variance reduction.
  takeProfitFrac: 0.03,
  // Minimum order notional; below this the spread eats the signal.
  minNotionalUsd: 25,
};

// Liquid, diversified basket: broad market, quality mega-caps, one
// defensive. Weights sum to 1 across the gross target.
export const BASKET = [
  { symbol: 'SPY', weight: 0.30 },
  { symbol: 'QQQ', weight: 0.20 },
  { symbol: 'AAPL', weight: 0.12 },
  { symbol: 'MSFT', weight: 0.12 },
  { symbol: 'NVDA', weight: 0.10 },
  { symbol: 'AMZN', weight: 0.08 },
  { symbol: 'BRK.B', weight: 0.08 },
];

/** Dollar target for one basket line, capped per name. */
export function targetNotional(equity, line) {
  const planned = equity * RISK.grossTargetFrac * line.weight;
  const cap = equity * RISK.perNameCapFrac;
  return Math.min(planned, cap);
}

/** True when the drawdown brake says: no new buys this tick. */
export function brakeEngaged(equity, sessionStartEquity) {
  if (!(sessionStartEquity > 0)) return false;
  return equity < sessionStartEquity * (1 - RISK.drawdownBrakeFrac);
}

/**
 * Decide one line's action.
 * position: { qty, avgPrice, markPrice } | null
 * Returns { side: 'buy'|'sell', notional } or null to hold.
 */
export function decideLine({ equity, line, position, brake }) {
  const target = targetNotional(equity, line);
  const qty = position?.qty ?? 0;
  const mark = position?.markPrice ?? null;
  const current = mark && qty > 0 ? qty * mark : 0;

  if (qty > 0 && mark && position.avgPrice > 0) {
    const pnlFrac = mark / position.avgPrice - 1;
    if (pnlFrac <= -RISK.stopLossFrac) return { side: 'sell', notional: current, reason: 'stop-loss' };
    if (pnlFrac >= RISK.takeProfitFrac) return { side: 'sell', notional: current / 2, reason: 'take-profit-half' };
  }

  const delta = target - current;
  if (delta >= RISK.minNotionalUsd && !brake) {
    // Stage entries in two tranches so one bad print cannot fill the book.
    return { side: 'buy', notional: Math.max(RISK.minNotionalUsd, delta / 2), reason: 'build-to-target' };
  }
  if (delta <= -RISK.minNotionalUsd && current > 0) {
    return { side: 'sell', notional: Math.min(current, -delta), reason: 'trim-to-target' };
  }
  return null;
}
