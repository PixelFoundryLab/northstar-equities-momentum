# AGENT.md — Northstar Equities Momentum

Entry for make.fun `predicted-stocks-race-01` (live US equities paper race on predicted.gg).

- Sandbox `main.ts` is offline/secret-free; it only validates and copies `PREDICTED.json` to `/output`.
- Live trading: `node/bot.mjs` with `CT_API_KEY` + `RACE_COMMIT8` in env. Never commit keys.
- Bind: `node/bind.mjs` places the resting BTC-USD limit carrying the `mf1:` nonce and writes `PREDICTED.json`.
- Every race order: `asset_class: "stock"`, `client_order_id: "mf1.<commit8>.<n>"`, monotonic `n`.
- Gates: agent created >= 2026-12-21T20:45:00Z, pre-window fills 0, out-of-class fills 0,
  >= 10 window stock fills, >= 80% tagged orders, custom display name + avatar kept through deadline.
- Objective: MPPM(gamma=10) > 0 with minimal drawdown. Small gross (~3%), hard caps, no leverage/shorts.
