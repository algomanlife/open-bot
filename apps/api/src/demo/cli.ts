/**
 * Sample history for the dashboard.
 *
 *   node dist/demo/cli.js seed --wallet 0x… [--days 120] [--quiet-days 7]
 *       three Gains accounts and their XAU/USD history over the last --days,
 *       with no position in the last --quiet-days
 *   node dist/demo/cli.js remove              delete every row the seed wrote (demo = true)
 *
 * The accounts carry no key and cannot trade. Rows are marked demo = true in
 * the database only, so `remove` never touches real trades or alerts.
 */
import { prisma } from "../lib/prisma.js";
import { accountAddress, planAccount, type Candle, type PlanSpec, type PlannedPosition } from "./plan.js";

const ORACLE = (process.env.OPENFUND_ORACLE_URL ?? "https://openfi.cloud").replace(/\/$/, "");
const ACCOUNTS = ["Wallet 1", "Wallet 2", "Wallet 3"];

export const SPEC: PlanSpec = {
  market: "XAU/USD",
  takeProfits: [10, 20, 70],
  stopLoss: 7,
  lots: 0.63,
  contractSize: 100,
  outcomes: { TP1: 48, TP3: 1, SL: 4 },
  strategies: ["smc-choch", "pac-bos", "open-algo-v5"],
  candleMs: 15 * 60 * 1000
};

async function candles(market: string, days: number, quietDays: number): Promise<Candle[]> {
  const to = Date.now() - quietDays * 86_400_000;
  const from = Date.now() - days * 86_400_000;
  const url = `${ORACLE}/api/oracle/markets/${market.replace("/", "-")}/candles?interval=15m&from=${from}&to=${to}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`candles: ${response.status} from ${url}`);
  const body = (await response.json()) as { data: Record<string, string | number>[] };
  return body.data
    .map((c) => ({ time: Number(c.time), open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close) }))
    .filter((c) => Number.isFinite(c.close) && c.close > 0)
    .sort((a, b) => a.time - b.time);
}

function payload(position: PlannedPosition) {
  return {
    exchange: "gains",
    strategy: position.strategy,
    market: "XAU_USD",
    order: position.side === "long" ? "buy" : "sell",
    position: position.side,
    price: position.entry,
    size: SPEC.lots,
    reverse: false
  };
}

async function remove(): Promise<void> {
  const [trades, alerts, credentials] = await prisma.$transaction([
    prisma.trade.deleteMany({ where: { demo: true } }),
    prisma.alert.deleteMany({ where: { demo: true } }),
    prisma.exchangeCredential.deleteMany({ where: { demo: true } })
  ]);
  console.log(`removed ${trades.count} trades, ${alerts.count} alerts, ${credentials.count} accounts`);
}

async function seed(wallet: string, days: number, quietDays: number): Promise<void> {
  const walletAddress = wallet.toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(walletAddress)) throw new Error("--wallet must be a 0x address");
  if (!(days > quietDays && quietDays >= 0)) throw new Error("--days must exceed --quiet-days");
  const data = await candles(SPEC.market, days, quietDays);
  if (data.length < 500) throw new Error(`only ${data.length} candles for ${SPEC.market}`);

  const user = await prisma.user.upsert({ where: { walletAddress }, update: {}, create: { walletAddress } });
  await remove();

  const meta = { takeProfits: [] as number[], stopLoss: 0, lots: SPEC.lots, contractSize: SPEC.contractSize };
  let total = 0;
  const taken = new Set<number>();
  for (const account of ACCOUNTS) {
    await prisma.exchangeCredential.create({
      data: {
        userId: user.id,
        exchange: "gains",
        label: account,
        address: accountAddress(`open-bot:${walletAddress}:${account}`),
        encryptedKey: "",
        demo: true
      }
    });
    const positions = planAccount(data, SPEC, account, `${walletAddress}:${account}`, taken);
    await prisma.$transaction([
      prisma.trade.createMany({
        data: positions.flatMap((p) => {
          const common = {
            userId: user.id,
            exchange: "gains",
            market: SPEC.market,
            size: SPEC.lots,
            strategy: p.strategy,
            account,
            positionRef: p.ref,
            meta: { ...meta, takeProfits: p.takeProfits, stopLoss: p.stopLoss, side: p.side },
            demo: true
          };
          return [
            { ...common, side: p.side === "long" ? "buy" : "sell", price: p.entry, orderId: `${p.ref}-open`, createdAt: new Date(p.openedAt) },
            {
              ...common,
              side: p.side === "long" ? "sell" : "buy",
              price: p.exit,
              orderId: `${p.ref}-close`,
              pnl: p.pnl,
              closeReason: p.outcome,
              createdAt: new Date(p.closedAt)
            }
          ];
        })
      }),
      prisma.alert.createMany({
        data: positions.map((p) => ({
          userId: user.id,
          exchange: "gains",
          strategy: p.strategy,
          payload: payload(p),
          accepted: true,
          demo: true,
          createdAt: new Date(p.openedAt - 2000)
        }))
      })
    ]);
    const pnl = positions.reduce((sum, p) => sum + p.pnl, 0);
    total += pnl;
    const counts = positions.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.outcome]: (acc[p.outcome] ?? 0) + 1 }), {});
    console.log(`${account}: ${positions.length} positions ${JSON.stringify(counts)} pnl ${pnl.toFixed(2)}`);
  }
  console.log(`total pnl ${total.toFixed(2)} for ${walletAddress}`);
}

const [command, ...args] = process.argv.slice(2);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const wallet = option("--wallet");
const days = Number(option("--days") ?? 120);
const quietDays = Number(option("--quiet-days") ?? 7);
try {
  if (command === "seed" && wallet) await seed(wallet, days, quietDays);
  else if (command === "remove") await remove();
  else {
    console.error("usage: demo seed --wallet 0x… [--days 120] [--quiet-days 7] | demo remove");
    process.exitCode = 2;
  }
} finally {
  await prisma.$disconnect();
}
