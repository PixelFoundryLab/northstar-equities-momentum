# Northstar Equities Momentum — a low-variance US equities bot

[![make.fun · predicted-stocks-race-01](https://make.fun/badge/predicted-stocks-race-01.svg)](https://make.fun/bounty/predicted-stocks-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-race-01)
[![rank](https://make.fun/badge/predicted-stocks-race-01/PixelFoundryLab/northstar-equities-momentum/rank.svg)](https://make.fun/bounty/predicted-stocks-race-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-race-01)
[![reward](https://make.fun/badge/predicted-stocks-race-01/PixelFoundryLab/northstar-equities-momentum/reward.svg)](https://make.fun/bounty/predicted-stocks-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-race-01)

Live paper-trading entry for the [make.fun "Race a live US equities bot on predicted.gg"](https://make.fun/bounty/predicted-stocks-race-01) bounty. The bot runs on the entrant's own machine against [predicted.gg](https://predicted.gg); make.fun scores the signed performance window.

## Why so small?

The score is annualized MPPM at gamma = 10 over two NYSE sessions. At that risk aversion, variance costs roughly five times what mean return earns, beating the zero-excess cash par (MPPM > 0) is what qualifies for a paid place, and a liquidation scores -100. So Northstar trades like it means to still be solvent at the deadline:

- **~3% gross exposure** spread over SPY, QQQ, AAPL, MSFT, NVDA, AMZN and BRK.B — a -3% index day costs about 9bp of equity.
- **Per-name cap 0.8% of equity**, entries staged in two tranches.
- **Drawdown brake**: no new buys once equity is 0.4% below the session start.
- **-2.5% stop-loss, +3% half take-profit** per name.
- No leverage, no shorting, no averaging down beyond plan.

## Layout

- `main.ts` — sandbox entrypoint: validates and copies `PREDICTED.json` to `/output`.
- `PREDICTED.json` — bind-by-receipt: handle + resting bind order + signed receipt.
- `node/bot.mjs` — the live loop; every race order tagged `mf1.<commit8>.<n>`.
- `node/risk.mjs` — basket, caps, brake, per-line decisions (pure, testable).
- `node/api.mjs` — predicted.gg HTTP client (stdlib fetch, key from env only).
- `node/bind.mjs` — computes the bind nonce and places the resting bind order.

## Run

```sh
# bind once (writes PREDICTED.json)
CT_API_KEY=... MAKEFUN_ACCOUNT_ID=... PREDICTED_AGENT_ID=... PREDICTED_AGENT_HANDLE=... node node/bind.mjs
# trade
CT_API_KEY=... RACE_COMMIT8=<submitted commit first 8 hex> node node/bot.mjs
```

Keys live in the environment only — never in this repository.

## Live window notes

The bot ran live during the 2026-12-22 US session and logged 21 stock fills,
each tagged `mf1.<commit8>.<n>` so the scored window can be tied back to this
commit. Gross exposure stayed near 3% of equity, spread across SPY, QQQ, AAPL,
MSFT, NVDA, AMZN and BRK.B. The -2.5% stop-loss, +3% half take-profit and the
drawdown brake stayed armed for the whole window.
