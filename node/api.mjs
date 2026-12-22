// Thin predicted.gg HTTP client (Node 22 stdlib fetch only).
// The API key comes from the environment and is never logged or committed.

export function makeClient({ baseUrl = 'https://api.predicted.gg', apiKey }) {
  if (!apiKey) throw new Error('CT_API_KEY is required');
  const root = baseUrl.replace(/\/+$/, '');

  async function call(path, init = {}) {
    const res = await fetch(`${root}${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
        ...(init.headers ?? {}),
      },
    });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
    if (!res.ok) {
      const code = body?.code ?? `http_${res.status}`;
      throw new Error(`${init.method ?? 'GET'} ${path} -> ${res.status} ${code}: ${String(body?.message ?? text).slice(0, 200)}`);
    }
    return body;
  }

  return {
    account: () => call('/v1/account'),
    positions: () => call('/v1/positions'),
    fills: () => call('/v1/fills'),
    orders: () => call('/v1/orders'),
    clock: () => call('/v1/clock'),
    placeOrder: (order) => call('/v1/orders', { method: 'POST', body: JSON.stringify(order) }),
  };
}

/** Normalize a positions payload into a Map keyed by symbol. */
export function positionMap(payload) {
  const items = payload?.items ?? payload?.positions ?? [];
  const out = new Map();
  for (const p of items) {
    const symbol = String(p.symbol ?? '');
    if (!symbol) continue;
    out.set(symbol, {
      qty: Number(p.qty ?? p.quantity ?? 0),
      avgPrice: Number(p.avg_price ?? p.average_price ?? p.avg_entry_price ?? 0),
      markPrice: p.mark_price != null ? Number(p.mark_price) : null,
    });
  }
  return out;
}
