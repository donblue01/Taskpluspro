import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  COOLDOWN_MS,
  type Book,
  type Fill,
  type Order,
  type Plan,
  type Strategy,
  type Via,
  emptyBook,
  execute,
} from "@/lib/engine";

type DeskState = Book & {
  fills: Fill[];
  pilot: boolean;
  strategy: Strategy;
  maxWeight: number;
  riskRails: boolean;
  sizePct: number;
  lastPilotAt: number;
  steer: boolean;
  plan: Plan | null;
  commit: (order: Order, bid: number, ask: number, via: Via) => Fill | null;
  setPilot: (on: boolean) => void;
  setStrategy: (strategy: Strategy) => void;
  setMaxWeight: (weight: number) => void;
  setRiskRails: (on: boolean) => void;
  setSizePct: (pct: number) => void;
  setSteer: (on: boolean) => void;
  setPlan: (plan: Plan | null) => void;
  reset: () => void;
};

const start = emptyBook();

export const useDesk = create<DeskState>()(
  persist(
    (set, get) => ({
      ...start,
      fills: [],
      pilot: true,
      strategy: "trend",
      maxWeight: 0.5,
      riskRails: true,
      sizePct: 0.25,
      lastPilotAt: 0,
      steer: false,
      plan: null,
      commit: (order, bid, ask, via) => {
        const snap = get();
        if (via === "pilot" && Date.now() - snap.lastPilotAt < COOLDOWN_MS) {
          const urgent = order.reason.startsWith("Stop.");
          if (!urgent) return null;
        }
        const next = execute(snap, order, bid, ask, via);
        if (!next) return null;
        set({
          cash: next.cash,
          btc: next.btc,
          avgCost: next.avgCost,
          realized: next.realized,
          fees: next.fees,
          fills: [next.fill, ...snap.fills].slice(0, 40),
          lastPilotAt: via === "pilot" ? next.fill.at : snap.lastPilotAt,
        });
        return next.fill;
      },
      setPilot: (pilot) => set({ pilot }),
      setStrategy: (strategy) => set({ strategy }),
      setMaxWeight: (maxWeight) => set({ maxWeight: Math.min(0.8, Math.max(0.15, maxWeight)) }),
      setRiskRails: (riskRails) => set({ riskRails }),
      setSizePct: (sizePct) => set({ sizePct }),
      setSteer: (steer) => set({ steer }),
      setPlan: (plan) => set({ plan }),
      reset: () =>
        set({
          ...emptyBook(),
          fills: [],
          lastPilotAt: 0,
          plan: null,
        }),
    }),
    {
      name: "helix-desk-v1",
      skipHydration: true,
      partialize: (s) => ({
        cash: s.cash,
        btc: s.btc,
        avgCost: s.avgCost,
        realized: s.realized,
        fees: s.fees,
        fills: s.fills,
        pilot: s.pilot,
        strategy: s.strategy,
        maxWeight: s.maxWeight,
        riskRails: s.riskRails,
        sizePct: s.sizePct,
        lastPilotAt: s.lastPilotAt,
        steer: s.steer,
        plan: s.plan,
      }),
    },
  ),
);
