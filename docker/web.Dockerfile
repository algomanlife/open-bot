# syntax=docker/dockerfile:1.7
# Multi-stage build for the Open Bot dashboard (standalone).

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM deps AS build
COPY turbo.json ./
COPY packages/ui packages/ui
COPY scripts scripts
COPY indicators indicators
COPY apps/web apps/web
ARG OPENFUND_ORACLE_URL=https://openfi.cloud
ENV OPENFUND_ORACLE_URL=$OPENFUND_ORACLE_URL
# The dashboard proxies /api and /ws to the API (read at build time).
ARG OPENBOT_API_URL=http://api:3000
ENV OPENBOT_API_URL=$OPENBOT_API_URL
ARG NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
ENV NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=$NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
RUN pnpm --filter @openbot/web build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME=0.0.0.0
WORKDIR /app
RUN addgroup -S openbot && adduser -S openbot -G openbot

# Next standalone output ships its own minimal node_modules.
COPY --from=build --chown=openbot:openbot /app/apps/web/.next/standalone ./
COPY --from=build --chown=openbot:openbot /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=openbot:openbot /app/apps/web/public ./apps/web/public

USER openbot
EXPOSE 3001
CMD ["node", "apps/web/server.js"]
