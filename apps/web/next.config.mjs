/** @type {import('next').NextConfig} */
const oracle = (process.env.OPENFUND_ORACLE_URL ?? "https://openfi.cloud").replace(/\/+$/, "");
/* The Open Bot API, reached from the dashboard's server (Render: the private
   API service). The browser only ever talks to the dashboard origin. */
const api = (
  process.env.OPENBOT_API_URL ??
  (process.env.OPENBOT_API_HOSTPORT ? `http://${process.env.OPENBOT_API_HOSTPORT}` : "http://localhost:3000")
).replace(/\/+$/, "");

const nextConfig = {
  transpilePackages: ["@openbot/ui"],
  /* Docker ships the standalone server; `next start` (Render, local) does not need it */
  output: process.env.NEXT_OUTPUT_STANDALONE === "false" ? undefined : "standalone",
  async rewrites() {
    return [
      /* Open Oracle (catalog, candles, prices, SSE stream) is same-origin for
         the Openfund chart adapter: proxied to openfi.cloud, which sends no
         CORS headers. */
      { source: "/api/oracle/:path*", destination: `${oracle}/api/oracle/:path*` },
      /* The Pine worker is resolved against the page URL
         (new URL("assets/openfund-pine-worker.min.js", document.baseURI)), so
         /dashboard/chart asks for /dashboard/assets/…: serve the one file. */
      { source: "/:prefix+/assets/openfund-pine-worker.min.js", destination: "/assets/openfund-pine-worker.min.js" },
      /* One origin for the dashboard, the API and the TradingView webhook:
         the session cookie stays same-site and no CORS is needed. */
      { source: "/api/:path*", destination: `${api}/api/:path*` },
      { source: "/ws", destination: `${api}/ws` },
      { source: "/healthz", destination: `${api}/healthz` }
    ];
  },
  webpack: (config, { webpack }) => {
    // @coinbase/cdp-sdk (optional deep dependency of wagmi's coinbase
    // connector) references optional @x402/* packages that don't ship browser
    // builds. They are only touched by x402 payment flows we never execute —
    // ignore them at bundle time.
    config.plugins = [
      ...(config.plugins ?? []),
      new webpack.IgnorePlugin({ resourceRegExp: /^@x402\// })
    ];
    return config;
  }
};

export default nextConfig;
