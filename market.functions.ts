import { createServerFn } from "@tanstack/react-start";
import type { Candle } from "@/lib/engine";

export type Print = {
  id: string;
  side: "buy" | "sell";
  size: number;
  price: number;
};

export type Market =
  | {
      ok: true;
      source: "Coinbase" | "Kraken";
      price: number;
      bid: number;
      ask: number;
      open: number;
      high: number;
      low: number;
      volume: number;
      changePct: number;
      asOf: string;
      stale: boolean;
      candles: Candle[];
      prints: Print[];
    }
  | { ok: false; error: string };

type OkMarket = Extract<Market, { ok: true }>;

let cache: { at: number; data: OkMarket } | null = null;

async function getJson(url: string, ms = 7000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { accept: "application/json", "user-agent": "Helix/1.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : NaN;
}

async function fromCoinbase(): Promise<OkMarket> {
  const end = new Date();
  const start = new Date(end.getTime() - 2 * 60 * 60 * 1000);
  const qs = `granularity=60&start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`;
  const [ticker, stats, rows, trades] = await Promise.all([
    getJson("https://api.exchange.coinbase.com/products/BTC-USD/ticker"),
    getJson("https://api.exchange.coinbase.com/products/BTC-USD/stats"),
    getJson(`https://api.exchange.coinbase.com/products/BTC-USD/candles?${qs}`),
    getJson("https://api.exchange.coinbase.com/products/BTC-USD/trades?limit=8"),
  ]);

  const t = ticker as Record<string, unknown>;
  const s = stats as Record<string, unknown>;
  const price = num(t.price);
  const bid = num(t.bid);
  const ask = num(t.ask);
  const open = num(s.open);
  const high = num(s.high);
  const low = num(s.low);
  const volume = num(s.volume);
  if (!(price > 0) || !(bid > 0) || !(ask > 0)) throw new Error("ticker");
  if (!Array.isArray(rows)) throw new Error("candles");

  const candles: Candle[] = rows
    .map((row) => {
      if (!Array.isArray(row)) return null;
      const candle: Candle = {
        t: num(row[0]) * 1000,
        l: num(row[1]),
        h: num(row[2]),
        o: num(row[3]),
        c: num(row[4]),
        v: num(row[5]),
      };
      if (!(candle.c > 0) || !Number.isFinite(candle.t)) return null;
      return candle;
    })
    .filter((c): c is Candle => c !== null)
    .sort((a, b) => a.t - b.t);

  const prints: Print[] = Array.isArray(trades)
    ? trades.slice(0, 8).flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const tr = row as Record<string, unknown>;
        const side = tr.side === "sell" ? "sell" : tr.side === "buy" ? "buy" : null;
        const size = num(tr.size);
        const px = num(tr.price);
        if (!side || !(size > 0) || !(px > 0)) return [];
        return [{ id: String(tr.trade_id ?? `${side}-${px}-${size}`), side, size, price: px }];
      })
    : [];

  return pack("Coinbase", { price, bid, ask, open, high, low, volume, candles, prints });
}

async function fromKraken(): Promise<OkMarket> {
  const [ticker, ohlc] = await Promise.all([
    getJson("https://api.kraken.com/0/public/Ticker?pair=XBTUSD"),
    getJson("https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=1"),
  ]);
  const tRoot = ticker as { error?: unknown; result?: Record<string, unknown> };
  if (Array.isArray(tRoot.error) && tRoot.error.length > 0) throw new Error("kraken ticker");
  const pair = tRoot.result?.XXBTZUSD as Record<string, unknown> | undefined;
  if (!pair) throw new Error("kraken pair");
  const ask = num((pair.a as unknown[])?.[0]);
  const bid = num((pair.b as unknown[])?.[0]);
  const price = num((pair.c as unknown[])?.[0]);
  const volume = num((pair.v as unknown[])?.[1]);
  const low = num((pair.l as unknown[])?.[1]);
  const high = num((pair.h as unknown[])?.[1]);
  const open = num(pair.o);
  if (!(price > 0)) throw new Error("kraken price");

  const oRoot = ohlc as { result?: Record<string, unknown> };
  const series = oRoot.result?.XXBTZUSD;
  const candles: Candle[] = Array.isArray(series)
    ? series
        .slice(-120)
        .map((row) => {
          if (!Array.isArray(row)) return null;
          const candle: Candle = {
            t: num(row[0]) * 1000,
            o: num(row[1]),
            h: num(row[2]),
            l: num(row[3]),
            c: num(row[4]),
            v: num(row[6]),
          };
          return candle.c > 0 ? candle : null;
        })
        .filter((c): c is Candle => c !== null)
    : [];

  return pack("Kraken", { price, bid, ask, open, high, low, volume, candles, prints: [] });
}

function pack(
  source: OkMarket["source"],
  input: {
    price: number;
    bid: number;
    ask: number;
    open: number;
    high: number;
    low: number;
    volume: number;
    candles: Candle[];
    prints: Print[];
  },
): OkMarket {
  const open = input.open > 0 ? input.open : input.price;
  return {
    ok: true,
    source,
    price: input.price,
    bid: input.bid > 0 ? input.bid : input.price,
    ask: input.ask > 0 ? input.ask : input.price,
    open,
    high: input.high > 0 ? input.high : input.price,
    low: input.low > 0 ? input.low : input.price,
    volume: input.volume > 0 ? input.volume : 0,
    changePct: ((input.price - open) / open) * 100,
    asOf: new Date().toISOString(),
    stale: false,
    candles: input.candles,
    prints: input.prints,
  };
}

export const fetchMarket = createServerFn({ method: "GET" }).handler(async (): Promise<Market> => {
  const now = Date.now();
  if (cache && now - cache.at < 2500) return cache.data;
  try {
    const data = await fromCoinbase();
    cache = { at: now, data };
    return data;
  } catch {
    try {
      const data = await fromKraken();
      cache = { at: now, data };
      return data;
    } catch {
      if (cache) return { ...cache.data, stale: true, asOf: cache.data.asOf };
      return { ok: false, error: "The live Bitcoin rate is unreachable right now." };
    }
  }
});
