export const START_CASH = 25_000;
export const FEE_RATE = 0.001;
export const COOLDOWN_MS = 28_000;
export const PLAN_TTL_MS = 4 * 60 * 1000;

export type Strategy = "trend" | "revert" | "guarded";
export type Stance = "bullish" | "bearish" | "neutral";
export type Side = "buy" | "sell";
export type Via = "you" | "pilot";

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

export type Plan = {
  at: number;
  stance: "buy" | "sell" | "hold";
  weight: number;
  line: string;
};

export type Fill = {
  id: string;
  side: Side;
  btc: number;
  price: number;
  notional: number;
  fee: number;
  at: number;
  via: Via;
  reason: string;
};

export type Book = {
  cash: number;
  btc: number;
  avgCost: number;
  realized: number;
  fees: number;
};

export type Order = {
  side: Side;
  /** Buy: dollars of cash to spend, fee included. Sell: bitcoin to sell. */
  amount: number;
  reason: string;
};

export type Read = {
  rsi: number;
  emaFast: number;
  emaSlow: number;
  bias: number;
  stance: Stance;
  conviction: number;
  note: string;
};

export type Assess = {
  read: Read;
  equity: number;
  pnl: number;
  weight: number;
  mid: number;
  order: Order | null;
  urgent: boolean;
  status: string;
};

export function emptyBook(): Book {
  return { cash: START_CASH, btc: 0, avgCost: 0, realized: 0, fees: 0 };
}

export function ema(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let e = values[0] ?? 0;
  for (let i = 1; i < values.length; i++) {
    const v = values[i] ?? e;
    e = v * k + e * (1 - k);
  }
  return e;
}

export function rsi(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gain = 0;
  let loss = 0;
  const start = closes.length - period;
  for (let i = start; i < closes.length; i++) {
    const d = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    if (d >= 0) gain += d;
    else loss -= d;
  }
  if (loss === 0) return 100;
  const rs = gain / loss;
  return 100 - 100 / (1 + rs);
}

let pilotLockUntil = 0;

/** Blocks a second autopilot decision in the same moment (React strict mode). */
export function claimPilot(ms = 5000): boolean {
  const now = Date.now();
  if (now < pilotLockUntil) return false;
  pilotLockUntil = now + ms;
  return true;
}

function noteFor(stance: Stance, bias: number, rsiValue: number): string {
  const lead = `${bias >= 0 ? "above" : "below"} the slow average by ${(Math.abs(bias) * 100).toFixed(2)}%`;
  if (stance === "bullish" && rsiValue > 74) {
    return `Fast average is ${lead}. RSI ${Math.round(rsiValue)} is stretched, so the pilot will not add.`;
  }
  if (stance === "bullish") {
    return `Fast average is ${lead}. RSI ${Math.round(rsiValue)} still has room.`;
  }
  if (stance === "bearish") {
    return `Fast average is ${lead}. RSI ${Math.round(rsiValue)} argues for less bitcoin.`;
  }
  return `Averages are close (${lead}). RSI ${Math.round(rsiValue)}. No strong lean.`;
}

export function readMarket(candles: Candle[], mid: number): Read {
  const closes = candles.map((c) => c.c).filter((n) => Number.isFinite(n));
  if (closes.length < 30 || mid <= 0) {
    return {
      rsi: 50,
      emaFast: mid,
      emaSlow: mid,
      bias: 0,
      stance: "neutral",
      conviction: 0,
      note: "Gathering one-minute candles before the pilot will trade.",
    };
  }
  const emaFast = ema(closes, 8);
  const emaSlow = ema(closes, 21);
  const bias = emaSlow === 0 ? 0 : (emaFast - emaSlow) / emaSlow;
  const rsiValue = rsi(closes, 14);
  let stance: Stance = "neutral";
  if (bias > 0.00035) stance = "bullish";
  else if (bias < -0.00035) stance = "bearish";
  const mag = Math.min(1, Math.abs(bias) / 0.002);
  const edge =
    stance === "bullish" ? Math.max(0, (68 - rsiValue) / 40) : stance === "bearish" ? Math.max(0, (rsiValue - 40) / 35) : 0.15;
  const conviction = Math.round(Math.max(0, Math.min(100, mag * 72 + edge * 28)));
  return {
    rsi: rsiValue,
    emaFast,
    emaSlow,
    bias,
    stance,
    conviction,
    note: noteFor(stance, bias, rsiValue),
  };
}

function targetWeight(
  strategy: Strategy,
  read: Read,
  maxWeight: number,
  steer: boolean,
  plan: Plan | null,
  now: number,
): number | null {
  if (steer && plan && now - plan.at < PLAN_TTL_MS) {
    if (plan.stance === "hold") return null;
    if (plan.stance === "sell") return 0;
    return Math.min(maxWeight, Math.max(0, plan.weight));
  }
  const { rsi: rsiValue, bias } = read;
  if (strategy === "trend") {
    if (bias < -0.00028) return 0;
    if (bias > 0.00028 && rsiValue > 74) return null;
    if (bias > 0.0008 && rsiValue < 66) return maxWeight;
    if (bias > 0.00028) return maxWeight * 0.5;
    return null;
  }
  if (strategy === "revert") {
    if (rsiValue < 32) return maxWeight;
    if (rsiValue < 40) return maxWeight * 0.45;
    if (rsiValue > 68) return 0;
    return null;
  }
  if (bias > 0.001 && rsiValue > 45 && rsiValue < 60) return Math.min(maxWeight, 0.28);
  if (bias < -0.0005 || rsiValue > 70) return 0;
  return null;
}

export function assess(input: {
  candles: Candle[];
  book: Book;
  bid: number;
  ask: number;
  strategy: Strategy;
  maxWeight: number;
  riskRails: boolean;
  steer: boolean;
  plan: Plan | null;
  now?: number;
}): Assess {
  const now = input.now ?? Date.now();
  const bid = input.bid > 0 ? input.bid : input.ask;
  const ask = input.ask > 0 ? input.ask : input.bid;
  const mid = bid > 0 && ask > 0 ? (bid + ask) / 2 : 0;
  const equity = input.book.cash + input.book.btc * mid;
  const pnl = equity - START_CASH;
  const weight = equity > 0 ? (input.book.btc * mid) / equity : 0;
  const read = readMarket(input.candles, mid);
  const base = { read, equity, pnl, weight, mid };

  if (mid <= 0) {
    return { ...base, order: null, urgent: false, status: "Waiting for a live bid and ask." };
  }
  if (input.candles.length < 30) {
    return { ...base, order: null, urgent: false, status: read.note };
  }

  if (
    input.riskRails &&
    input.book.btc > 0 &&
    input.book.avgCost > 0 &&
    mid <= input.book.avgCost * (1 - 0.018)
  ) {
    return {
      ...base,
      urgent: true,
      order: {
        side: "sell",
        amount: input.book.btc,
        reason: "Stop. Price is 1.8% under your average.",
      },
      status: "Stop. Price is 1.8% under your average. Flattening.",
    };
  }

  if (
    input.riskRails &&
    input.book.btc > 0 &&
    input.book.avgCost > 0 &&
    mid >= input.book.avgCost * (1 + 0.024) &&
    weight > 0.08
  ) {
    const target = weight * 0.5;
    const sellUsd = (weight - target) * equity;
    const qty = Math.min(input.book.btc, sellUsd / bid);
    if (qty * bid >= 20) {
      return {
        ...base,
        urgent: false,
        order: { side: "sell", amount: qty, reason: "Trim. The position is up more than 2.4%." },
        status: "Trim. Up more than 2.4% from your average. Selling half.",
      };
    }
  }

  const target = targetWeight(input.strategy, read, input.maxWeight, input.steer, input.plan, now);
  const steered = input.steer && input.plan && now - input.plan.at < PLAN_TTL_MS;
  const who = steered ? "Grok's plan" : "Pilot";

  if (target === null) {
    const hot = input.strategy === "trend" && read.bias > 0.00028 && read.rsi > 74;
    return {
      ...base,
      order: null,
      urgent: false,
      status: hot
        ? "Trend is up, but RSI is hot. Pilot is not chasing."
        : steered
          ? "Grok said hold. Pilot is sitting on its hands."
          : "Inside the band. Pilot is holding.",
    };
  }

  const gap = target - weight;
  if (Math.abs(gap) < 0.035) {
    return {
      ...base,
      order: null,
      urgent: false,
      status: `Weight is near ${(target * 100).toFixed(0)}%. Pilot is holding.`,
    };
  }

  const usd = Math.min(Math.abs(gap) * equity, equity * 0.12);
  if (usd < 20) {
    return { ...base, order: null, urgent: false, status: "Gap is too small to pay the fee. Holding." };
  }

  if (gap > 0) {
    return {
      ...base,
      urgent: false,
      order: {
        side: "buy",
        amount: Math.min(usd, input.book.cash),
        reason: `${who} wants about ${(target * 100).toFixed(0)}% in bitcoin.`,
      },
      status: `${who} is buying toward ${(target * 100).toFixed(0)}% of equity.`,
    };
  }

  const qty = Math.min(input.book.btc, usd / bid);
  return {
    ...base,
    urgent: false,
    order: {
      side: "sell",
      amount: qty,
      reason: `${who} wants about ${(target * 100).toFixed(0)}% in bitcoin.`,
    },
    status: `${who} is selling toward ${(target * 100).toFixed(0)}% of equity.`,
  };
}

function fillId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function execute(
  book: Book,
  order: Order,
  bid: number,
  ask: number,
  via: Via,
): (Book & { fill: Fill }) | null {
  if (order.side === "buy") {
    const budget = Math.min(order.amount, book.cash);
    if (!(budget >= 10) || !(ask > 0)) return null;
    const notional = budget / (1 + FEE_RATE);
    const fee = budget - notional;
    const qty = notional / ask;
    const btc = book.btc + qty;
    const avgCost = btc > 0 ? (book.avgCost * book.btc + notional + fee) / btc : 0;
    return {
      cash: book.cash - budget,
      btc,
      avgCost,
      realized: book.realized,
      fees: book.fees + fee,
      fill: {
        id: fillId(),
        side: "buy",
        btc: qty,
        price: ask,
        notional,
        fee,
        at: Date.now(),
        via,
        reason: order.reason,
      },
    };
  }

  const qty = Math.min(order.amount, book.btc);
  if (!(qty > 0) || !(bid > 0)) return null;
  const gross = qty * bid;
  if (gross < 10) return null;
  const fee = gross * FEE_RATE;
  const left = book.btc - qty;
  const dust = left < 1e-8;
  return {
    cash: book.cash + gross - fee,
    btc: dust ? 0 : left,
    avgCost: dust ? 0 : book.avgCost,
    realized: book.realized + (bid - book.avgCost) * qty - fee,
    fees: book.fees + fee,
    fill: {
      id: fillId(),
      side: "sell",
      btc: qty,
      price: bid,
      notional: gross,
      fee,
      at: Date.now(),
      via,
      reason: order.reason,
    },
  };
}
