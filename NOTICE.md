# NOTICE

## Open Bot

Open Bot, an Openfund product (https://github.com/algomanlife/open-bot).
Licensed under the GNU General Public License v3.0 only (see [LICENSE](LICENSE)).

## Upstream: tradingview-alert-connector

The DEX clients (dYdX v4, Hyperliquid, GMX v2, Perpetual Protocol, Bluefin),
the TradingView alert rules and the strategy and position-sizing logic in
`packages/core` derive from:

- Project: [junta/tradingview-alert-connector](https://github.com/junta/tradingview-alert-connector)
- Original author: 0xIbuki
- License: GPL-3.0-only

The code was ported and substantially refactored (Fastify API, Prisma,
engine architecture, strict TypeScript, tests). Open Bot is distributed under
the same license.

## Openfund components (Apache-2.0)

The following files are copied unchanged from the Openfund repository by
`scripts/sync-openfund.mjs` and pinned in
`apps/web/public/assets/openfund/PROVENANCE.json`:

- `apps/web/public/assets/openfund/vela-bridge.js` and `gains-adapter.js`
- `apps/web/public/assets/vela-workspace.global.min.js` (the Openfund Vela
  workspace build, with the Openfund indicators compiled in)
- `indicators/` (Pine sources; each file keeps its own license header)

They remain under the Apache License, Version 2.0, and their NOTICE is
reproduced as required by its section 4(d):

> Openfund
> Copyright 2026 Openfund (https://github.com/algomanlife/openfund)
>
> This product includes software developed by Openfund and its contributors,
> licensed under the Apache License, Version 2.0 (see LICENSE).
>
> Attribution: redistributions and derivative works must retain this NOTICE
> file, including the name "Openfund" and the link above, as required by
> section 4(d) of the Apache License, Version 2.0. The Apache License grants
> no right to use the Openfund name, logos or other trademarks except as
> needed to state this origin (section 6).

## Openfund name and mark

The Openfund name and the Openfund mark (`assets/logo.svg`,
`apps/web/public/assets/mark-mint.svg`) are Openfund trademarks. Open Bot
uses them as an Openfund product; they are not licensed under the GPL or the
Apache License.

## Vela and PineTS

- **Vela** by LuxAlgo (https://velacharts.dev), Apache-2.0. Its NOTICE asks for
  a visible attribution wherever a chart is shown; the dashboard links it
  below the chart. Texts: `apps/web/public/assets/notices/Vela-Apache-2.0.txt`,
  `Vela-NOTICE.txt`.
- **PineTS** and the Vela Pine addon, AGPL-3.0-only, bundled in
  `apps/web/public/assets/openfund-pine-worker.min.js` (built in the Openfund
  repository). Texts: `apps/web/public/assets/notices/PineTS-AGPL-3.0.txt`,
  `Vela-PineTS-AGPL-3.0.txt`. Its complete corresponding source is the
  Openfund repository at the commit recorded in `PROVENANCE.json`, and this
  repository for Open Bot itself.

## Fonts

- Ubuntu: Ubuntu Font Licence 1.0 (`apps/web/public/assets/Ubuntu-LICENSE.txt`).
- Dastkhat: SIL Open Font License 1.1 (`apps/web/public/assets/fonts/dastkhat/OFL.txt`).

## Trademarks

TradingView is a registered trademark of TradingView, Inc. Gains Network,
Hyperliquid, dYdX, GMX, Perpetual Protocol and Bluefin are trademarks of
their owners and are named only to describe compatibility. Open Bot is not
affiliated with or endorsed by them.

DEX SDKs: `@dydxprotocol/v4-client-js`, `@nktkas/hyperliquid`,
`@perp/sdk-curie`, `@bluefin-exchange/bluefin-v2-client`, `ethers`.
