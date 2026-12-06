/** Dashboard data routes: trades, positions, alerts, stats. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../plugins/auth.js";

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0)
});

const historyQuerySchema = z.object({
  market: z.string().max(40).optional(),
  account: z.string().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(500)
});

/** "XAU_USD", "xau-usd" and "XAU/USD" name the same market. */
export function normalizeMarket(market: string): string {
  return market.replace(/^[a-z]+:/i, "").replace(/[_-]/g, "/").toUpperCase();
}

type TradeRow = {
  id: string;
  exchange: string;
  market: string;
  side: string;
  size: number;
  price: number;
  strategy: string;
  pnl: number | null;
  account: string | null;
  positionRef: string | null;
  closeReason: string | null;
  meta: unknown;
  createdAt: Date;
};

export type ClosedPosition = {
  id: string;
  exchange: string;
  market: string;
  account: string | null;
  strategy: string;
  side: "long" | "short";
  size: number;
  entryPrice: number;
  exitPrice: number;
  openedAt: Date;
  closedAt: Date;
  pnl: number;
  closeReason: string | null;
  takeProfits: number[];
  stopLoss: number | null;
};

/** Pair each position's opening and closing fills (shared positionRef). */
export function closedPositions(rows: TradeRow[]): ClosedPosition[] {
  const groups = new Map<string, TradeRow[]>();
  for (const row of rows) {
    if (!row.positionRef) continue;
    groups.set(row.positionRef, [...(groups.get(row.positionRef) ?? []), row]);
  }
  const out: ClosedPosition[] = [];
  for (const [ref, fills] of groups) {
    const open = fills.find((fill) => fill.pnl === null);
    const close = fills.find((fill) => fill.pnl !== null);
    if (!open || !close) continue;
    const meta = (open.meta ?? {}) as { takeProfits?: number[]; stopLoss?: number };
    out.push({
      id: ref,
      exchange: open.exchange,
      market: normalizeMarket(open.market),
      account: open.account,
      strategy: open.strategy,
      side: open.side === "buy" ? "long" : "short",
      size: open.size,
      entryPrice: open.price,
      exitPrice: close.price,
      openedAt: open.createdAt,
      closedAt: close.createdAt,
      pnl: close.pnl ?? 0,
      closeReason: close.closeReason,
      takeProfits: Array.isArray(meta.takeProfits) ? meta.takeProfits : [],
      stopLoss: typeof meta.stopLoss === "number" ? meta.stopLoss : null
    });
  }
  return out.sort((a, b) => b.closedAt.getTime() - a.closedAt.getTime());
}

export async function dataRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/api/trades",
    { preHandler: [requireAuth] },
    async (request) => {
      const { limit, offset } = listQuerySchema.parse(request.query);
      const trades = await prisma.trade.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset
      });
      return { trades, limit, offset };
    }
  );

  app.get(
    "/api/positions",
    { preHandler: [requireAuth] },
    async () => {
      const positions = await prisma.position.findMany({
        where: { status: "OPEN" },
        orderBy: { openedAt: "desc" }
      });
      return { positions };
    }
  );

  app.get(
    "/api/positions/history",
    { preHandler: [requireAuth] },
    async (request) => {
      const { market, account, limit } = historyQuerySchema.parse(request.query);
      const wanted = market ? normalizeMarket(market) : null;
      const rows = await prisma.trade.findMany({
        where: { positionRef: { not: null }, ...(account ? { account } : {}) },
        orderBy: { createdAt: "desc" },
        take: 5000
      });
      const positions = closedPositions(rows)
        .filter((position) => !wanted || position.market === wanted)
        .slice(0, limit);
      return { positions };
    }
  );

  app.get(
    "/api/alerts",
    { preHandler: [requireAuth] },
    async (request) => {
      const { limit, offset } = listQuerySchema.parse(request.query);
      const alerts = await prisma.alert.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset
      });
      return { alerts, limit, offset };
    }
  );

  app.get(
    "/api/stats",
    { preHandler: [requireAuth] },
    async () => {
      const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
      const closed = { pnl: { not: null } };
      const [closedTrades, winningTrades, profit, loss, openPositions, alertsToday, byAccount] =
        await Promise.all([
          prisma.trade.count({ where: closed }),
          prisma.trade.count({ where: { pnl: { gt: 0 } } }),
          prisma.trade.aggregate({ where: { pnl: { gt: 0 } }, _sum: { pnl: true } }),
          prisma.trade.aggregate({ where: { pnl: { lt: 0 } }, _sum: { pnl: true } }),
          prisma.position.count({ where: { status: "OPEN" } }),
          prisma.alert.count({ where: { createdAt: { gte: dayAgo } } }),
          prisma.trade.groupBy({
            by: ["exchange", "account"],
            where: closed,
            _sum: { pnl: true },
            _count: { _all: true }
          })
        ]);
      const grossProfit = profit._sum.pnl ?? 0;
      const grossLoss = loss._sum.pnl ?? 0;
      return {
        /* closed positions: each closing fill carries the realized P&L */
        totalTrades: closedTrades,
        winRate: closedTrades > 0 ? winningTrades / closedTrades : 0,
        totalPnl: grossProfit + grossLoss,
        grossProfit,
        grossLoss,
        openPositions,
        alertsToday,
        accounts: byAccount
          .map((row) => ({
            exchange: row.exchange,
            account: row.account,
            trades: row._count._all,
            pnl: row._sum.pnl ?? 0
          }))
          .sort((a, b) => String(a.account).localeCompare(String(b.account)))
      };
    }
  );

  app.get("/healthz", async () => ({ status: "ok", app: "open-bot" }));
}
