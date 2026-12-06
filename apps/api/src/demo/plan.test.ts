import { describe, expect, it } from "vitest";
import { accountAddress, planAccount, resolve, type Candle, type PlanSpec } from "./plan.js";

/* 60 days of 15m candles: two overlapping waves plus a deterministic wobble */
function candles(count = 5600): Candle[] {
  const out: Candle[] = [];
  let close = 4000;
  for (let i = 0; i < count; i++) {
    const open = close;
    close = 4000 + 120 * Math.sin(i / 300) + 25 * Math.sin(i / 23) + 4 * Math.sin(i * 1.7);
    out.push({
      time: 1_790_000_000_000 + i * 900_000,
      open,
      close,
      high: Math.max(open, close) + 1.5,
      low: Math.min(open, close) - 1.5
    });
  }
  return out;
}

const SPEC: PlanSpec = {
  market: "XAU/USD",
  takeProfits: [10, 20, 70],
  stopLoss: 7,
  lots: 0.63,
  contractSize: 100,
  outcomes: { TP1: 48, TP3: 1, SL: 4 },
  strategies: ["a", "b"],
  candleMs: 900_000
};

describe("demo plan", () => {
  const data = candles();
  const positions = planAccount(data, SPEC, "Wallet 1", "seed-1");

  it("places the requested outcomes with the expected P&L", () => {
    expect(positions).toHaveLength(53);
    const count = (outcome: string) => positions.filter((p) => p.outcome === outcome).length;
    expect([count("TP1"), count("TP3"), count("SL")]).toEqual([48, 1, 4]);
    for (const p of positions) {
      const expected = { TP1: 630, TP2: 1260, TP3: 4410, SL: -441 }[p.outcome];
      expect(p.pnl).toBeCloseTo(expected, 6);
    }
    expect(positions.reduce((sum, p) => sum + p.pnl, 0)).toBeCloseTo(32_886, 6);
  });

  it("holds one position at a time", () => {
    const sorted = [...positions].sort((a, b) => a.openedAt - b.openedAt);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.openedAt).toBeGreaterThan(sorted[i - 1]!.closedAt - 900_000);
  });

  it("closes each position where the real path reaches first", () => {
    for (const p of positions) {
      const index = data.findIndex((c) => c.time + 900_000 === p.openedAt);
      const take = p.outcome === "SL" ? 10 : { TP1: 10, TP2: 20, TP3: 70 }[p.outcome];
      const result = resolve(data, index + 1, p.side, p.entry, { take, stop: 7 });
      expect(result?.hit).toBe(p.outcome === "SL" ? "stop" : "take");
    }
  });

  it("gives other accounts their own entry candles", () => {
    const taken = new Set<number>();
    const first = planAccount(data, SPEC, "Wallet 1", "s1", taken);
    const second = planAccount(data, SPEC, "Wallet 2", "s2", taken);
    const entries = new Set(first.map((p) => p.openedAt));
    expect(second.some((p) => entries.has(p.openedAt))).toBe(false);
  });

  it("derives stable checksummed addresses", () => {
    expect(accountAddress("x")).toBe(accountAddress("x"));
    expect(accountAddress("x")).toMatch(/^0x[0-9a-fA-F]{40}$/);
    expect(accountAddress("x")).not.toBe(accountAddress("y"));
  });
});
