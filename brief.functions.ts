import { createServerFn } from "@tanstack/react-start";

export type BriefResult =
  | { ok: true; stance: "buy" | "sell" | "hold"; weight: number; line: string }
  | { ok: false; error: string };

type BriefIn = {
  price: number;
  changePct: number;
  rsi: number;
  stance: string;
  strategy: string;
  cash: number;
  btc: number;
  equity: number;
  pnl: number;
  maxWeight: number;
};

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part) return String((part as { text: unknown }).text);
      return "";
    })
    .join("");
}

function readBrief(input: unknown): BriefIn | null {
  if (!input || typeof input !== "object") return null;
  const o = input as Record<string, unknown>;
  const num = (key: string, lo: number, hi: number) => {
    const v = o[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) return null;
    return v;
  };
  const price = num("price", 1, 10_000_000);
  const changePct = num("changePct", -95, 95);
  const rsi = num("rsi", 0, 100);
  const cash = num("cash", 0, 1_000_000_000);
  const btc = num("btc", 0, 100_000);
  const equity = num("equity", 0, 1_000_000_000);
  const pnl = num("pnl", -1_000_000_000, 1_000_000_000);
  const maxWeight = num("maxWeight", 0, 1);
  const stance = o.stance;
  const strategy = o.strategy;
  if (
    price === null ||
    changePct === null ||
    rsi === null ||
    cash === null ||
    btc === null ||
    equity === null ||
    pnl === null ||
    maxWeight === null
  ) {
    return null;
  }
  if (stance !== "bullish" && stance !== "bearish" && stance !== "neutral") return null;
  if (strategy !== "trend" && strategy !== "revert" && strategy !== "guarded") return null;
  return { price, changePct, rsi, stance, strategy, cash, btc, equity, pnl, maxWeight };
}

export const askDesk = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<BriefResult> => {
    const brief = readBrief(data);
    if (!brief) return { ok: false, error: "That desk snapshot wasn't readable." };

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return {
        ok: false,
        error: "Grok isn't connected here. The pilot still flies on the live rules.",
      };
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20_000);
    try {
      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "grok-4.5",
          temperature: 0.2,
          max_tokens: 180,
          messages: [
            {
              role: "system",
              content:
                'You are the Helix paper-trading desk for bitcoin. You never place real exchange orders. Reply with JSON only, no markdown: {"stance":"buy"|"sell"|"hold","weight":number,"line":string}. weight is the fraction of equity to leave in bitcoin, from 0 to 0.8. line is one sentence under 40 words, specific to these numbers, with no hype and no guaranteed targets.',
            },
            {
              role: "user",
              content: `BTC ${brief.price.toFixed(2)}. 24h ${brief.changePct.toFixed(2)}%. RSI ${brief.rsi.toFixed(0)}. Local stance ${brief.stance}. Strategy ${brief.strategy}. Cash ${brief.cash.toFixed(0)}. BTC held ${brief.btc.toFixed(6)}. Equity ${brief.equity.toFixed(0)}. PnL ${brief.pnl.toFixed(0)}. Max weight ${brief.maxWeight.toFixed(2)}.`,
            },
          ],
        }),
      });
      if (!res.ok) {
        return { ok: false, error: `Grok didn't answer (${res.status}). The pilot is unchanged.` };
      }
      const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
      const raw = textOf(body.choices?.[0]?.message?.content).trim();
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if (start < 0 || end <= start) {
        return { ok: false, error: "Grok answered in a shape I couldn't read." };
      }
      const parsed = JSON.parse(raw.slice(start, end + 1)) as {
        stance?: unknown;
        weight?: unknown;
        line?: unknown;
      };
      const stance = parsed.stance === "buy" || parsed.stance === "sell" || parsed.stance === "hold" ? parsed.stance : null;
      const weight = typeof parsed.weight === "number" && Number.isFinite(parsed.weight) ? parsed.weight : null;
      const line = typeof parsed.line === "string" ? parsed.line.replace(/\s+/g, " ").trim().slice(0, 320) : "";
      if (!stance || weight === null || !line) {
        return { ok: false, error: "Grok answered in a shape I couldn't read." };
      }
      return { ok: true, stance, weight: Math.min(0.8, Math.max(0, weight)), line };
    } catch {
      return { ok: false, error: "Grok didn't answer in time. The pilot is unchanged." };
    } finally {
      clearTimeout(timer);
    }
  });
