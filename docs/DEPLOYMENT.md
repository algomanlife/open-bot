# Deployment Guide

Three supported paths: Docker Compose (self-host), any Node host (VPS,
Railway, Fly.io), and development mode.

## Render: bot.openfi.cloud

`render.yaml` defines everything: `openbot-db` (Postgres), `openbot-api`
(private service: not reachable from the internet) and `openbot-web` (the
dashboard, public at `bot.openfi.cloud`). The dashboard proxies `/api`, `/ws`
and `/healthz` to the API over Render's private network, so TradingView, the
browser and the HttpOnly session cookie share one origin.

1. Render → New → Blueprint → this repository (branch `main`). Render creates
   the three resources; `WEBHOOK_PASSPHRASE` is generated.
2. Set the `sync: false` values:
   - `openbot-api`: `OWNER_WALLETS` (required: the API refuses to start
     without it), `CREDENTIALS_ENCRYPTION_KEY` (`openssl rand -hex 32`), and the
     keys of the exchanges you route to.
   - `openbot-web`: `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (Openfund's project
     id; without it only browser wallets are offered).
   Redeploy `openbot-web` after changing it: `NEXT_PUBLIC_*` values and the API
   address are read at build time.
3. DNS (Cloudflare, `openfi.cloud`): a `CNAME` record `bot` →
   `openbot-web.onrender.com` (the service's onrender host), then verify the
   domain in Render. Sign-in only works on `bot.openfi.cloud` (`SIWE_DOMAINS`).
4. TradingView webhook URL: `https://bot.openfi.cloud/api/webhook`, with the
   generated passphrase in every alert.

Gains runs on the Arbitrum Sepolia demo chain until you change `GAINS_CHAIN`.

### Sample history

To check the dashboard with a full history before real trading, seed sample
data for an owner wallet: three Gains accounts with XAU/USD positions placed on
real Open Oracle candles over the last four months, none in the last week (each closes at the level the price reached first).

```bash
# Render: openbot-api → Shell, or a one-off job
cd apps/api && node dist/demo/cli.js seed --wallet 0xYourOwnerWallet   # last 120 days, none in the last 7 (--days, --quiet-days)
cd apps/api && node dist/demo/cli.js remove     # deletes only the seeded rows
```

The seeded rows carry `demo = true` in the database, so `remove` never touches
real trades. The accounts have no key and cannot place orders.

## Docker Compose (production)

`docker-compose.yml` runs three services: `postgres`, `api`, `web`.

```bash
cp .env.example .env        # fill DATABASE_URL, passphrase, DEX keys
docker compose up -d --build
docker compose exec api pnpm db:migrate
```

- Dashboard: `http://<host>:3001`
- API + Swagger: `http://<host>:3000/docs`
- Put a TLS reverse proxy (Caddy/Traefik/Nginx) in front; TradingView
  requires HTTPS webhook URLs.

## VPS / bare Node (pnpm ≥ 9, Node ≥ 20)

```bash
pnpm install
pnpm build                       # turbo build: core → api → web
pnpm db:migrate
node apps/api/dist/index.js      # API :3000
node apps/web/.next/standalone/server.js   # Dashboard :3001
```

Run under a process manager (systemd, PM2). Set `API_HOST=0.0.0.0`.

## Railway / Fly.io

- **API**: root = `apps/api`, build `pnpm install && pnpm --filter @openbot/api build`,
  start `node dist/index.js`. Attach a managed PostgreSQL and set
  `DATABASE_URL`; release command `pnpm db:migrate`.
- **Web**: root = `apps/web`, `OPENBOT_API_URL=<internal API URL>` at build
  time; the dashboard proxies `/api`, `/ws` and `/healthz` to it, so expose
  only the dashboard. The Next config uses `output: "standalone"`.

## Environment checklist (production)

- [ ] `NODE_ENV=production`
- [ ] `DATABASE_URL` points at a private Postgres
- [ ] `WEBHOOK_PASSPHRASE` set (random, 16+ characters; the API refuses to start without it)
- [ ] `OWNER_WALLETS` lists the wallet(s) allowed to sign in (required)
- [ ] `SIWE_DOMAINS` = the dashboard host, if it differs from the `CORS_ORIGINS` hosts
- [ ] `OPENFUND_ORACLE_URL`, `OPENBOT_API_URL` and `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` set at dashboard **build** time
- [ ] `TRUST_PROXY=true` when the API sits behind the dashboard or another proxy
- [ ] `CREDENTIALS_ENCRYPTION_KEY` = `openssl rand -hex 32`
- [ ] `CORS_ORIGINS=https://<dashboard host>` (no `*`; refused in production)
- [ ] DEX credentials for exactly the exchanges you route to
- [ ] TLS termination in front of both ports
- [ ] Backups: Postgres dumps contain your trade history (`pg_dump openbot`)

## Health & monitoring

- `GET /healthz` — liveness probe
- Pino JSON logs on stdout → ship to any log aggregator
- Alert rejections appear in the dashboard Alert Log with reasons

## Scaling notes

The current design targets a single trading instance (strategy state is
in-process, nonces in-memory). For HA: run one trading instance, and scale
only the read-only dashboard behind it.
