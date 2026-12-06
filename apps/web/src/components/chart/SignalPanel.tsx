"use client";

/**
 * Routing panel (presentational): where chart signals go, the arm switch,
 * manual signals, price levels and the signal feed. Logic lives in the page.
 */
import { useState } from "react";
import type { FeedEntry, PriceWatcher, SignalConfig } from "./chartTypes";

const EXCHANGES = ["gains", "hyperliquid", "dydxv4", "gmx", "perpetual", "bluefin"] as const;

const field = "mt-1 w-full rounded-lg border border-line bg-obsidian px-2.5 py-1.5 text-sm text-ink focus:border-mint focus:outline-none";

export function SignalPanel({
  config,
  market,
  onConfigChange,
  onManual,
  onWatch,
  onUnwatch,
  feed,
  watchers
}: {
  config: SignalConfig;
  market: string;
  onConfigChange: (patch: Partial<SignalConfig>) => void;
  onManual: (order: "buy" | "sell") => void;
  onWatch: (price: number, direction: "above" | "below") => void;
  onUnwatch: (id: number) => void;
  feed: FeedEntry[];
  watchers: PriceWatcher[];
}) {
  const [level, setLevel] = useState("");
  const [direction, setDirection] = useState<"above" | "below">("above");

  function addLevel(): void {
    const price = Number(level);
    if (!Number.isFinite(price) || price <= 0) return;
    onWatch(price, direction);
    setLevel("");
  }

  return (
    <div className="space-y-4">
      <section className="of-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ink">Routing</h3>
            <p className="mt-1 text-xs text-muted">Signals from the chart go to POST /api/signals → engine → DEX.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.armed}
            onClick={() => onConfigChange({ armed: !config.armed })}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              config.armed ? "bg-mint text-obsidian" : "border border-line text-muted hover:border-mint hover:text-ink"
            }`}
          >
            {config.armed ? "● Armed" : "Disarmed"}
          </button>
        </div>
        {config.armed ? (
          <p className="mt-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
            Live: matching alerts place real orders on {config.exchange} with your keys.
          </p>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs text-muted">
            Exchange
            <select value={config.exchange} onChange={(event) => onConfigChange({ exchange: event.target.value })} className={field}>
              {EXCHANGES.map((exchange) => (
                <option key={exchange} value={exchange}>
                  {exchange}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Strategy
            <input value={config.strategy} onChange={(event) => onConfigChange({ strategy: event.target.value })} className={field} />
          </label>
          <label className="text-xs text-muted">
            Size ({market.split("/")[0]})
            <input
              type="number"
              min="0"
              step="0.001"
              value={config.size}
              onChange={(event) => onConfigChange({ size: Number(event.target.value) })}
              className={field}
            />
          </label>
          <label className="flex items-end gap-2 pb-1.5 text-xs text-muted">
            <input
              type="checkbox"
              checked={config.routeJsonAlerts}
              onChange={(event) => onConfigChange({ routeJsonAlerts: event.target.checked })}
              className="h-4 w-4 accent-mint"
            />
            Route JSON alerts
          </label>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onManual("buy")} className="of-btn bg-positive text-obsidian hover:bg-mint">
            Buy / long {market}
          </button>
          <button type="button" onClick={() => onManual("sell")} className="of-btn bg-negative text-obsidian hover:opacity-90">
            Sell / short {market}
          </button>
        </div>
      </section>

      <section className="of-card p-4">
        <h3 className="text-sm font-bold text-ink">Price levels</h3>
        <p className="mt-1 text-xs text-muted">One shot: when the Open Oracle price of {market} crosses the level, a signal routes.</p>
        <div className="mt-3 flex items-end gap-2">
          <label className="flex-1 text-xs text-muted">
            Price
            <input
              value={level}
              onChange={(event) => setLevel(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && addLevel()}
              placeholder="e.g. 98000"
              inputMode="decimal"
              className={field}
            />
          </label>
          <button
            type="button"
            onClick={() => setDirection(direction === "above" ? "below" : "above")}
            className="of-btn border border-line text-ink hover:border-mint"
            aria-label="Toggle direction"
          >
            {direction === "above" ? "↑ above → buy" : "↓ below → sell"}
          </button>
          <button type="button" onClick={addLevel} className="of-btn bg-mint text-obsidian hover:bg-mint-strong">
            Watch
          </button>
        </div>
        {watchers.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {watchers.map((watcher) => (
              <li key={watcher.id} className="flex items-center gap-1.5 rounded-full border border-mint/30 bg-mint/10 px-2.5 py-1 text-mint">
                {watcher.market} {watcher.direction} {watcher.price}
                <button type="button" onClick={() => onUnwatch(watcher.id)} aria-label="Remove level" className="text-muted hover:text-ink">
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="of-card p-4">
        <h3 className="text-sm font-bold text-ink">Signal feed</h3>
        <ul className="mt-2 max-h-96 space-y-1.5 overflow-y-auto text-xs">
          {feed.length === 0 ? (
            <li className="text-muted">
              No alerts yet. Add an Openfund indicator from the chart&apos;s Indicators menu; its alerts appear here.
            </li>
          ) : (
            feed.map((entry) => (
              <li
                key={entry.id}
                className={`flex gap-2 rounded-lg px-2 py-1.5 ${
                  entry.tone === "ok" ? "bg-positive/10 text-positive" : entry.tone === "err" ? "bg-negative/10 text-negative" : "bg-surface-raised text-ink"
                }`}
              >
                <span className="shrink-0 tabular-nums text-muted">{entry.time}</span>
                <span className="shrink-0 text-muted">[{entry.source}]</span>
                <span className="min-w-0 break-words">{entry.text}</span>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
