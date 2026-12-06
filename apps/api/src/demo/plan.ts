/**
 * Sample trading history for the dashboard, built on real candles.
 *
 * Every position is placed on the actual price path: it opens at a candle
 * close and closes at the first level the following candles reach (a take
 * profit or the stop), so its markers and levels line up on the chart. A
 * candle that touches both levels is skipped, because the order of the
 * touches inside it is unknown.
 */
import { createHash } from "node:crypto";
import { utils } from "ethers";

export type Candle = { time: number; open: number; high: number; low: number; close: number };
export type Outcome = "TP1" | "TP2" | "TP3" | "SL";

export type PlanSpec = {
  market: string;
  /** Price distances from the entry, in quote currency */
  takeProfits: [number, number, number];
  stopLoss: number;
  lots: number;
  contractSize: number;
  /** Outcome counts per account, e.g. { TP1: 48, TP3: 1, SL: 4 } */
  outcomes: Partial<Record<Outcome, number>>;
  strategies: string[];
  candleMs: number;
};

export type PlannedPosition = {
  ref: string;
  account: string;
  strategy: string;
  side: "long" | "short";
  entry: number;
  exit: number;
  openedAt: number;
  closedAt: number;
  outcome: Outcome;
  takeProfits: [number, number, number];
  stopLoss: number;
  pnl: number;
};

/** Deterministic PRNG (mulberry32) so a seed always yields the same history. */
export function random(seed: string): () => number {
  let a = createHash("sha256").update(seed).digest().readUInt32LE(0);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable, checksummed address derived from a label (no private key exists for it). */
export function accountAddress(seed: string): string {
  return utils.getAddress("0x" + createHash("sha256").update(seed).digest("hex").slice(0, 40));
}

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

/** First level reached after `from`, or null when a candle touches both sides or none is reached. */
export function resolve(
  candles: Candle[],
  from: number,
  side: "long" | "short",
  entry: number,
  levels: { take: number; stop: number }
): { index: number; hit: "take" | "stop" } | null {
  const dir = side === "long" ? 1 : -1;
  const take = entry + dir * levels.take;
  const stop = entry - dir * levels.stop;
  for (let i = from; i < candles.length; i++) {
    const c = candles[i]!;
    const takeHit = dir > 0 ? c.high >= take : c.low <= take;
    const stopHit = dir > 0 ? c.low <= stop : c.high >= stop;
    if (takeHit && stopHit) return null;
    if (takeHit) return { index: i, hit: "take" };
    if (stopHit) return { index: i, hit: "stop" };
  }
  return null;
}

/** Positions for one account, one at a time, spread across the candle range. */
export function planAccount(
  candles: Candle[],
  spec: PlanSpec,
  account: string,
  seed: string,
  /** Entry candles already used by other accounts: each account opens on its own candles */
  taken: Set<number> = new Set()
): PlannedPosition[] {
  const rnd = random(seed);
  const queue: Outcome[] = [];
  for (const [outcome, count] of Object.entries(spec.outcomes) as [Outcome, number][]) {
    for (let i = 0; i < count; i++) queue.push(outcome);
  }
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [queue[i], queue[j]] = [queue[j]!, queue[i]!];
  }

  const [tp1, tp2, tp3] = spec.takeProfits;
  const distance: Record<Outcome, number> = { TP1: tp1, TP2: tp2, TP3: tp3, SL: spec.stopLoss };
  const spacing = Math.floor(candles.length / (queue.length + 1));
  const positions: PlannedPosition[] = [];
  let cursor = Math.floor(rnd() * Math.max(1, spacing / 2));

  queue.forEach((outcome, n) => {
    const earliest = Math.max(cursor, Math.floor(spacing * n + rnd() * spacing * 0.8));
    for (let i = earliest; i < candles.length - 1; i++) {
      if (taken.has(i) || taken.has(i - 1) || taken.has(i + 1)) continue;
      const first: "long" | "short" = rnd() < 0.5 ? "long" : "short";
      for (const side of [first, first === "long" ? "short" : "long"] as const) {
        const entry = round(candles[i]!.close, 2);
        const result =
          outcome === "SL"
            ? resolve(candles, i + 1, side, entry, { take: tp1, stop: spec.stopLoss })
            : resolve(candles, i + 1, side, entry, { take: distance[outcome], stop: spec.stopLoss });
        const wanted = outcome === "SL" ? "stop" : "take";
        if (!result || result.hit !== wanted) continue;
        /* a take profit beyond TP1 closes there only if the price never came
           back to the stop on the way; resolve() already guarantees that */
        const dir = side === "long" ? 1 : -1;
        const exit = round(outcome === "SL" ? entry - dir * spec.stopLoss : entry + dir * distance[outcome], 2);
        const closeCandle = candles[result.index]!;
        positions.push({
          ref: `${account}-${String(n + 1).padStart(3, "0")}`,
          account,
          strategy: spec.strategies[Math.floor(rnd() * spec.strategies.length)]!,
          side,
          entry,
          exit,
          openedAt: candles[i]!.time + spec.candleMs,
          closedAt: closeCandle.time + Math.floor(rnd() * spec.candleMs),
          outcome,
          takeProfits: [round(entry + dir * tp1, 2), round(entry + dir * tp2, 2), round(entry + dir * tp3, 2)],
          stopLoss: round(entry - dir * spec.stopLoss, 2),
          pnl: round((exit - entry) * dir * spec.lots * spec.contractSize)
        });
        taken.add(i);
        cursor = result.index + 1;
        return;
      }
    }
    throw new Error(`no ${outcome} setup left after candle ${earliest} for ${account}`);
  });
  return positions;
}
