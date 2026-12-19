# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

## [3.0.0] — 2026-12-19

### Added
- Positions page: every closed position with account, entry, exit, TP1–TP3,
  stop, result, holding time and P&L, filterable by account.
- Chart & Alerts: closed positions on the Openfund chart (execution marks,
  Vela position box with stop and target, TP1/TP2 levels) and a list that
  jumps to each position.
- Overview: gross profit and loss, and P&L per exchange account.
- Exchange accounts with addresses; several accounts per exchange.
- `demo seed` / `demo remove` (apps/api) for a sample XAU/USD history.

### Fixed
- Releases: the Release workflow failed on every push since 2026-12-06 because
  it installed the newest semantic-release, which needs Node 26. It now pins
  semantic-release 25 (Node 22), keeps its settings in `.releaserc.json` and
  creates the tag and GitHub release only. Workflow actions moved to their
  Node 24 majors.
- Win rate and trade count now use closed trades only (opening fills counted
  as losses before).
- The cumulative P&L chart used the last 200 fills and showed only the time.
- Trade side badges were always red (case mismatch).
- The chart header kept the previous market's price after a market switch.
- The sidebar note slid under the menu when the page scrolled.
- Exchanges page restyled to the Openfund look; disconnect works per account.

### Changed

- **Open Bot is now an Openfund product.** Renamed from Open Multiroute DEX
  Bot (packages `@openbot/*`, repository `open-bot`) and relicensed as
  GPL-3.0-only, the license of the upstream it derives from.
- **The Openfund chart.** Chart & Alerts embeds the exact Openfund Vela
  workspace (Open Algo V5, Price Action Concepts, Smart Money Concepts) with
  Open Oracle data, copied byte for byte by `scripts/sync-openfund.mjs` and
  pinned in `PROVENANCE.json`. Replaces the npm Vela package and the Binance
  feed.
- **Openfund look.** Openfund colours, Ubuntu and Dastkhat, the Openfund
  mark, an "Open Bot by Openfund" header and links to Openfund Prop and Open
  Trade.

### Added

- **Render Blueprint for bot.openfi.cloud** (`render.yaml`): Postgres, the API
  as a private service and the dashboard as the one public origin, which
  proxies `/api`, `/ws` and `/healthz` to the API.
- **Openfund wallet sign-in**: the same RainbowKit/wagmi setup and
  WalletConnect project as openfi.cloud, SIWE on Arbitrum One built with viem,
  and an HttpOnly session cookie (no token in the browser). Switching or
  disconnecting the wallet signs out.
- Alert rules: map Openfund indicator alerts (CHoCH, BOS, order block
  breakouts, FVG, equal highs/lows) to open or close orders, per indicator.
- An arm switch: chart alerts, JSON alerts and price levels route only when
  armed. Duplicate alerts are dropped.
- `OWNER_WALLETS`, `SIWE_DOMAINS`, `AUTH_CHAIN_IDS`, `TRUST_PROXY`,
  `GAINS_TEST_ALLOW_MAINNET`, `OPENFUND_ORACLE_URL`, `OPENBOT_API_URL`.
- ESLint for every package; web unit tests; CI checks the Openfund asset pins.

### Fixed

- The public webhook accepted alerts with no passphrase when
  `WEBHOOK_PASSPHRASE` was unset; it now refuses them (503), and a missing or
  wrong passphrase gets 401 instead of 200. Passphrases are
  compared in constant time and no longer stored with the alert.
- Any wallet could sign in and see every trade; sign-in is limited to
  `OWNER_WALLETS`, SIWE messages are checked (domain, URI, version, time) and
  session tokens are stored hashed.
- The dashboard WebSocket broadcast to anyone; it now requires a session.
- `?userId=` on the webhook let a caller pick whose account an alert ran on;
  it is ignored.
- Chart signals sent a bare base symbol (`BTC`) that dYdX, GMX and Gains
  could not route; they now send `BTC_USD`.
- Hyperliquid and Perpetual referral codes and the Hyperliquid builder fee
  were applied by default; they are now opt-in.
- The Gains test panel could place mainnet orders; mainnet needs
  `GAINS_TEST_ALLOW_MAINNET=true`.
- The Settings page no longer offers a display-name form that saved nothing.
- CI: the pnpm version clash with `packageManager`, Docker builds copying a
  missing `tsconfig.json`, and `pnpm lint` failing with no ESLint installed.
- `.env.example` pointed Perpetual at a non-Optimism RPC.

### Added (before the Openfund integration)

- **Gains Network** DEX client (`gains`) via the official `@gainstrade/api`
  SDK — agent-key auth, market orders with oracle fills, position queries;
  defaults to the demo/testnet chain (`arbitrum-sepolia`, demo.gains.trade).
- **Chart & Signals** dashboard page: embedded Vela Charts workspace
  (@luxalgo/vela) with live Binance data; script alerts carrying JSON
  payloads route to the engine exactly like TradingView webhooks; one-shot
  price-crossing watcher; manual BUY/SELL signal triggers.
- `POST /api/signals` (SIWE-authenticated) — internal signal ingestion for
  dashboard charts (passphrase injected server-side).
- `GET /api/gains/status`, `GET /api/gains/positions`,
  `POST /api/gains/test` — Gains demo/test-mode endpoints that place a small
  order and return the resulting position for pipeline verification.

## [2.0.0] — 2026-11-05

Complete rebrand, modernization and rebuild of
`tradingview-alert-connector` as **Open Multiroute DEX Bot**.

### Added

- Turborepo monorepo: `apps/api`, `apps/web`, `packages/core`, `packages/ui`.
- Fastify API server (replaces Express) with Zod validation, Pino structured
  logging, `@fastify/helmet`, CORS allow-list, rate limiting.
- PostgreSQL persistence via Prisma: `User`, `Session`,
  `ExchangeCredential`, `Trade`, `Position`, `Alert`, `Strategy`.
- SIWE wallet authentication with DB-backed sessions.
- REST API: `/api/auth/*`, `/api/exchanges`, `/api/trades`,
  `/api/positions`, `/api/alerts`, `/api/stats`, `/api/webhook`, `/healthz`.
- tRPC type-safe API (`/trpc`) for dashboard queries.
- Swagger/OpenAPI UI at `/docs`.
- WebSocket (`/ws`) realtime broadcast of trades, alerts and positions.
- Next.js 15 + React 19 dashboard (App Router): login, overview KPIs, P&L
  chart, positions, trades, alerts, exchange management, settings.
- RainbowKit + wagmi wallet connection; SIWE sign-in flow.
- AES-256-GCM encryption for stored exchange credentials.
- Trading engine with custom error hierarchy, retry with backoff, and
  pluggable strategy-state store (replaces node-json-db).
- Vitest unit tests for core trading logic, validation, crypto and SIWE.
- Docker Compose (prod + dev), multi-stage Dockerfiles.
- GitHub Actions CI: lint, typecheck, tests, docker build.
- Community files: CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, NOTICE, docs/.

### Changed

- All upstream DEX clients (dYdX v4, Hyperliquid, GMX v2, Perpetual,
  Bluefin) ported to `packages/core` with lazy construction and
  env-based configuration (replaces `node-config` YAML files).
- Alert validation rewritten with Zod (same rules as upstream).
- Config: YAML files → environment variables with safe defaults.

### Removed

- Legacy dYdX v3 code paths and dead `checkAfterPosition` scaffolding.
- `docker-compose-dev.yml` legacy file, Sentry v6 integration,
  `node-json-db` strategy store, CSV-only trade history as the primary
  persistence (CSV export remains available via `OMDB_EXPORT_DIR`).
- GRVT client (not part of the v2 routing scope).

### Credits

Derived from [tradingview-alert-connector](https://github.com/junta/tradingview-alert-connector)
by 0xIbuki (GPL-3.0). See [NOTICE.md](NOTICE.md).
