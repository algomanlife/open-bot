<div align="center">

<img src="assets/logo.svg" alt="Openfund mark" width="72" />

# Open Bot

**Openfund's alert router.** TradingView webhooks and Openfund chart alerts,
routed to six DEXes with your own keys.

[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-82e7bd.svg?labelColor=0c1412)](LICENSE)
[![CI](https://github.com/algomanlife/open-bot/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)
[![Release](https://github.com/algomanlife/open-bot/actions/workflows/release.yml/badge.svg)](https://github.com/algomanlife/open-bot/releases)
[![Openfund](https://img.shields.io/badge/an_Openfund_product-openfi.cloud-82e7bd.svg?labelColor=0c1412)](https://openfi.cloud)

[Openfund products](#openfund-products) · [What it does](#what-it-does) · [Quick start](#quick-start) · [Alerts](#alerts) · [Security model](#security-model) · [Docs](docs/)

</div>

<a name="openfund-products"></a>

## An Openfund product

Openfund is a family of trading products that share one brand, one chart and
one price service (Open Oracle):

| Product | What it is | Where |
| --- | --- | --- |
| **Openfund Prop** | Prop trading challenges, funded accounts and the web terminal | [openfi.cloud](https://openfi.cloud) · [algomanlife/openfund](https://github.com/algomanlife/openfund) |
| **Open Trade** | Desktop workspace with one to four independent Vela charts | [apps/open-trade](https://github.com/algomanlife/openfund/tree/main/apps/open-trade) |
| **Open Bot** | Self-hosted alert router: TradingView and Openfund chart alerts to your own DEX accounts | this repository |

Open Bot is a separate product with its own repository and license. It trades
on **your** exchange accounts with **your** keys; it is not connected to
Openfund Prop accounts, challenges, risk limits or payouts.

<p align="center">
<img src="assets/readme/open-bot.svg" width="49%" alt="Open Bot: Openfund's alert router. TradingView webhooks and Openfund chart alerts, routed to six DEXes with your own keys." />
</p>

<a name="what-it-does"></a>

## What it does

<img src="docs/assets/screenshots/chart-alerts.jpg" alt="Open Bot Chart & Alerts: the Openfund chart with Smart Money Concepts, an Internal Bearish CHoCH alert in the signal feed, and the routing panel" width="100%" />

- **One webhook, six DEXes.** A TradingView alert names its exchange and Open
  Bot places the order: Gains Network, Hyperliquid, dYdX v4, GMX v2,
  Perpetual Protocol, Bluefin.
- **The Openfund chart.** The dashboard embeds exactly the chart openfi.cloud
  and Open Trade use: the Vela workspace with the Openfund indicators (Open
  Algo V5, Price Action Concepts, Smart Money Concepts) and Open Oracle data.
  The files are copied byte for byte from the Openfund repository and pinned
  ([PROVENANCE.json](apps/web/public/assets/openfund/PROVENANCE.json)).
- **Indicator alert rules.** Map an Openfund indicator alert (Bullish CHoCH,
  Bearish BOS, order block breakouts, FVGs…) to open or close a position.
  JSON alerts and one-shot price levels route too. Nothing routes until you
  arm it.
- **Dashboard.** Overview (win rate, gross profit and loss, P&L per exchange
  account), every closed position with entry, exit, TP1–TP3, stop and
  holding time, trades, the alert log, and several exchange accounts per
  exchange, in the Openfund look, with wallet sign-in (SIWE) for the owner
  wallets only.
- **Positions on the chart.** Chart & Alerts marks each closed position's
  executions, its stop and targets, and jumps to it from a list.
- **Self-hosted.** Docker Compose (Postgres, API, dashboard) on your own
  server; keys stay in your environment.

### Supported DEXes

| Exchange | Network | Alert `exchange` | Market in alerts |
| --- | --- | --- | --- |
| Gains Network | Arbitrum (Sepolia demo by default) | `gains` | `BTC_USD` → `BTC/USD` |
| Hyperliquid | mainnet / testnet | `hyperliquid` | `BTC_USD` or `BTC` |
| dYdX v4 | mainnet / testnet | `dydxv4` or `dydx` | `BTC_USD` → `BTC-USD` |
| GMX v2 | Arbitrum | `gmx` | `BTC_USD`, `ETH_USD`, … |
| Perpetual Protocol | Optimism | `perpetual` | `BTC_USD` → `BTCUSD` |
| Bluefin | Sui | `bluefin` | `BTC_USD` → `BTC-PERP` |

`BASE_QUOTE` (for example `BTC_USD`) works for every exchange; the chart sends
that form.

## Architecture

```mermaid
flowchart LR
    TV[TradingView alert] -->|POST + passphrase| WH["/api/webhook"]
    CH[Openfund chart in the dashboard] -->|owner session| SG["/api/signals"]
    WH --> ENG["Engine (@openbot/core)"]
    SG --> ENG
    ENG --> DEX[Gains · Hyperliquid · dYdX · GMX · Perp · Bluefin]
    ENG --> DB[(Postgres: alerts, trades, positions)]
    DB --> API[Fastify API]
    API -->|authenticated WebSocket| WEB[Next.js dashboard]
    OO[Open Oracle · openfi.cloud] -->|candles, prices| CH
```

```
open-bot/
├── apps/
│   ├── api/        Fastify + Prisma + tRPC (webhook, signals, auth, data)
│   └── web/        Next.js 15 dashboard; public/assets = synced Openfund chart
├── packages/
│   ├── core/       Engine, alert validation, DEX clients
│   └── ui/         Shared components
├── indicators/     Openfund Pine sources compiled into the chart (Apache-2.0)
├── scripts/        sync-openfund.mjs (copy + pin the Openfund chart and brand)
├── docker/         API and dashboard images
└── docs/           User, developer, deployment and API guides
```

<a name="quick-start"></a>

## Quick start

### Render (bot.openfi.cloud)

[render.yaml](render.yaml) is a Render Blueprint: Postgres, the API as a
private service and the dashboard at `bot.openfi.cloud`, in Frankfurt next to
Openfund. The dashboard proxies `/api`, `/ws` and `/healthz` to the API, so
the browser, the session cookie and TradingView all use one origin. After the
first deploy, set `OWNER_WALLETS`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` and
the keys of the exchanges you use, and point a `bot` CNAME at the dashboard.
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Docker

```bash
git clone https://github.com/algomanlife/open-bot.git
cd open-bot
cp .env.example .env   # set WEBHOOK_PASSPHRASE, OWNER_WALLETS and your DEX keys
docker compose up -d   # Postgres + API (:3000) + dashboard (:3001)
```

### Local development (Node 22, pnpm 9)

```bash
pnpm install
cp .env.example .env
docker run -d --name openbot-pg -e POSTGRES_USER=openbot -e POSTGRES_PASSWORD=openbot \
  -e POSTGRES_DB=openbot -p 5432:5432 postgres:16
pnpm db:migrate
pnpm --filter @openbot/api dev   # API on :3000
pnpm --filter @openbot/web dev   # dashboard on :3001
```

Node 22 is what CI, the Docker images and the Render Blueprint run; the dYdX
client needs it.

### Sample history

To see the dashboard with data before you trade, seed three key-less Gains
accounts with an XAU/USD history built from Open Oracle candles:

```bash
cd apps/api && pnpm build
node dist/demo/cli.js seed --wallet 0xYourOwnerWallet   # last 120 days, none in the last 7 (--days, --quiet-days)
node dist/demo/cli.js remove                            # deletes only the seeded rows (demo = true)
```

The seeded accounts hold no key and cannot trade.

<a name="alerts"></a>

## Alerts

### TradingView

Webhook URL `https://bot.openfi.cloud/api/webhook` (or your own host), message:

```json
{
  "exchange": "hyperliquid",
  "strategy": "my-strategy",
  "market": "ETH_USD",
  "order": "buy",
  "position": "long",
  "price": {{close}},
  "reverse": false,
  "size": 0.1,
  "passphrase": "your WEBHOOK_PASSPHRASE"
}
```

`position: "flat"` closes; `reverse: true` closes the opposite position and
opens this one. A missing or wrong passphrase gets 401; without
`WEBHOOK_PASSPHRASE` configured the webhook refuses every alert (503).

### Openfund chart (Chart & Alerts)

1. Add an Openfund indicator from the chart's **Indicators** menu.
2. In **Alert rules**, map an alert (for example *Bullish CHoCH*) to *Open
   long*, *Open short*, *Close long* or *Close short*, optionally only from
   one indicator.
3. Choose the exchange, strategy and size in **Routing**, then **Arm**.

Indicator alerts fire on live bars while the page is open; the feed shows
every alert, routed or not. For unattended trading, use TradingView alerts on
the webhook.

<a name="security-model"></a>

## Security model

Open Bot is **single-operator**: one deployment trades for the people who hold
its keys.

- Wallet sign-in works as on openfi.cloud: RainbowKit and WalletConnect, a
  SIWE signature on Arbitrum One, and an HttpOnly session cookie the page
  never sees. Switching or disconnecting the wallet signs out.
- Only wallets in `OWNER_WALLETS` can sign in (required in production). SIWE
  messages are checked for domain, URI, version, chain, nonce and time;
  sessions are stored hashed.
- The public webhook needs `WEBHOOK_PASSPHRASE` (16+ characters in
  production), compared in constant time and never stored with the alert.
- The dashboard WebSocket authenticates before it receives anything.
- Referral codes and builder fees are off unless you set them.
- The Gains test panel refuses mainnet unless `GAINS_TEST_ALLOW_MAINNET=true`.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

## Configuration

Everything is set through the environment; [.env.example](.env.example) lists
it all.

| Variable | Purpose |
| --- | --- |
| `WEBHOOK_PASSPHRASE` | Secret every TradingView alert must carry |
| `OWNER_WALLETS` | Comma-separated wallets allowed to sign in |
| `CORS_ORIGINS` / `SIWE_DOMAINS` | Dashboard origin(s) and sign-in domain(s) |
| `DATABASE_URL` | Postgres connection |
| `OPENFUND_ORACLE_URL` | Open Oracle for the chart (default `https://openfi.cloud`) |
| `OPENBOT_API_URL` | Where the dashboard proxies `/api` and `/ws` (default `http://localhost:3000`) |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect project (Openfund's in production) |
| `AUTH_CHAIN_IDS`, `TRUST_PROXY` | Sign-in chain (42161) and proxy-aware client IPs |
| `GAINS_*`, `HYPERLIQUID_*`, `DYDX_V4_*`, `GMX_*`, `PERP_*`, `BLUEFIN_*` | Per-exchange keys and settings; fill only what you use |

### Updating the Openfund chart

```bash
OPENFUND_DIR=../openfund pnpm sync:openfund   # copy from a built Openfund checkout and re-pin
pnpm check:openfund                          # verify the pinned files (CI, dev and build run this)
```

## Releases and versioning

Every push to `main` runs [semantic-release](.github/workflows/release.yml),
which reads the [Conventional Commits](https://www.conventionalcommits.org)
since the last `v*` tag: `fix:` makes a patch release, `feat:` a minor one and
a `BREAKING CHANGE:` footer a major one. It creates the tag and the
[GitHub release](https://github.com/algomanlife/open-bot/releases) with
generated notes; it does not publish to npm or commit to `main`.
[CHANGELOG.md](CHANGELOG.md) is written by hand under `Unreleased`.

## License and credits

Open Bot is released under the [GNU General Public License v3.0](LICENSE). It
began as a rebuild of
[junta/tradingview-alert-connector](https://github.com/junta/tradingview-alert-connector)
(GPL-3.0, by 0xIbuki), whose DEX client and alert logic it carries forward.

The Openfund chart files keep their own licenses: the Openfund bridge,
adapter and indicators are Apache-2.0 (Copyright 2026 Openfund), Vela by
LuxAlgo is Apache-2.0, and the Pine worker includes PineTS under AGPL-3.0.
The Openfund name and mark identify Openfund products. See
[NOTICE.md](NOTICE.md).

Trading perpetual futures is high risk. Open Bot executes your alerts as
written, with no warranty; test on testnets and demo accounts first.
