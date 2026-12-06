"use client";

/**
 * Chart & Alerts: the Openfund chart (same Vela workspace and indicators as
 * openfi.cloud) whose alerts route to a DEX through the Open Bot engine.
 *
 * What routes, and only once the operator arms it:
 *   • an Openfund indicator alert that matches an enabled rule;
 *   • a chart alert whose message is a TradingView-style JSON signal;
 *   • a one-shot price level crossed by the live Open Oracle price.
 * Every routed signal goes to POST /api/signals and shows in the feed.
 * Chart alerts only fire while this page is open; for unattended trading
 * use TradingView alerts on the webhook.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { SignalPanel } from "@/components/chart/SignalPanel";
import { AlertRulesPanel } from "@/components/chart/AlertRulesPanel";
import { GainsTestPanel } from "@/components/chart/GainsTestPanel";
import type { FeedEntry, PriceWatcher, SignalConfig } from "@/components/chart/chartTypes";
import {
  createAlertDeduper,
  loadRules,
  matchRule,
  saveRules,
  signalFromJson,
  signalFromRule,
  type AlertRule,
  type SignalDraft
} from "@/lib/alertRules";
import { alertMarket, chartPair, loadOpenfundCharts, type VelaAlert } from "@/lib/openfund";
import { get, post, type ClosedPosition, type SignalResult } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { PositionList, usePositionOverlay } from "@/components/chart/PositionOverlay";
import type { OpenfundChartController } from "@/lib/openfund";

const Chart = dynamic(() => import("@/components/chart/ChartWorkspace").then((mod) => mod.ChartWorkspace), {
  ssr: false,
  loading: () => <div className="h-[633px] w-full animate-pulse rounded-2xl border border-line bg-surface" />
});

const INITIAL_SYMBOL = "BTC/USD";

export default function ChartAlertsPage() {
  const [config, setConfig] = useState<SignalConfig>({
    exchange: "gains",
    strategy: "openfund-chart",
    size: 0.01,
    armed: false,
    routeJsonAlerts: true
  });
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [symbol, setSymbol] = useState(INITIAL_SYMBOL);
  const [lastPrice, setLastPrice] = useState<number | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [watchers, setWatchers] = useState<PriceWatcher[]>([]);
  const [controller, setController] = useState<OpenfundChartController | null>(null);
  const overlay = usePositionOverlay(controller, symbol);
  const { data: history } = useQuery({
    queryKey: ["positions-history", "all"],
    queryFn: () => get<{ positions: ClosedPosition[] }>("/api/positions/history?limit=1000")
  });
  const tradedMarkets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of history?.positions ?? []) counts.set(p.market, (counts.get(p.market) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [history]);

  const feedId = useRef(0);
  const live = useRef({ config, rules, symbol, lastPrice, watchers });
  live.current = { config, rules, symbol, lastPrice, watchers };
  const isNew = useMemo(() => createAlertDeduper(), []);

  useEffect(() => setRules(loadRules()), []);

  /* the header price belongs to the chart's market: clear it when that changes */
  useEffect(() => setLastPrice(null), [symbol]);

  function updateRules(next: AlertRule[]): void {
    setRules(next);
    saveRules(next);
  }

  function pushFeed(entry: Omit<FeedEntry, "id" | "time">): void {
    feedId.current += 1;
    const item = { ...entry, id: feedId.current, time: new Date().toLocaleTimeString("en-GB") };
    setFeed((items) => [item, ...items].slice(0, 60));
  }

  async function route(draft: SignalDraft, source: string): Promise<void> {
    const sizeText = `${draft.size} ${draft.market}`;
    const what = draft.position === "flat" ? `close (${draft.order})` : `${draft.order} ${draft.position}`;
    if (!live.current.config.armed) {
      pushFeed({ source, text: `not armed: ${what} ${sizeText} → ${draft.exchange} was not sent`, tone: "info" });
      return;
    }
    pushFeed({ source, text: `${what} ${sizeText} → ${draft.exchange}`, tone: "info" });
    try {
      const result = await post<SignalResult>("/api/signals", draft);
      pushFeed({
        source: "engine",
        text: result.accepted ? `routed to ${draft.exchange}${result.simulated ? " (simulated)" : ""}` : `rejected: ${result.reason}`,
        tone: result.accepted ? "ok" : "err"
      });
    } catch (error) {
      pushFeed({ source: "engine", text: error instanceof Error ? error.message : "request failed", tone: "err" });
    }
  }

  function context(chartSymbol: string) {
    const { config: current, lastPrice: price } = live.current;
    return {
      exchange: current.exchange,
      strategy: current.strategy,
      market: alertMarket(chartSymbol),
      size: current.size,
      price: price ?? 0
    };
  }

  function handleAlert(alert: VelaAlert, chartSymbol: string): void {
    if (!isNew(alert)) return;
    const label = [alert.indicator, alert.title].filter(Boolean).join(" · ") || "chart alert";
    pushFeed({ source: chartPair(chartSymbol), text: `${label}: ${alert.message}`, tone: "info" });

    const rule = matchRule(live.current.rules, alert);
    if (rule) return void route(signalFromRule(rule, context(chartSymbol)), `rule ${rule.title}`);

    if (live.current.config.routeJsonAlerts) {
      const draft = signalFromJson(alert.message, context(chartSymbol));
      if (draft) void route(draft, "json alert");
    }
  }

  /* Live Open Oracle price for the chart's market: price-level watchers and
     the reference price sent with each signal. */
  useEffect(() => {
    let off: (() => void) | undefined;
    let cancelled = false;
    void loadOpenfundCharts().then(() => {
      if (cancelled || !window.OpenfundGains) return;
      off = window.OpenfundGains.subscribePrices((price) => {
        if (price.stale || chartPair(price.market) !== chartPair(live.current.symbol)) return;
        setLastPrice(price.mark);
        for (const watcher of live.current.watchers) {
          if (watcher.market !== chartPair(price.market)) continue;
          const hit = watcher.direction === "above" ? price.mark >= watcher.price : price.mark <= watcher.price;
          if (!hit) continue;
          live.current.watchers = live.current.watchers.filter((item) => item.id !== watcher.id);
          setWatchers((items) => items.filter((item) => item.id !== watcher.id));
          const order = watcher.direction === "above" ? "buy" : "sell";
          void route(
            { ...context(live.current.symbol), price: price.mark, order, position: order === "buy" ? "long" : "short", reverse: false },
            `level ${watcher.direction} ${watcher.price}`
          );
        }
      });
    });
    return () => {
      cancelled = true;
      off?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-ink">Chart &amp; Alerts</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            The Openfund chart with Open Algo, Price Action Concepts and Smart Money Concepts. Indicator alerts that match a
            rule, JSON alerts and price levels route to your DEX once you arm routing. Alerts fire only while this page is
            open; use TradingView webhooks for unattended trading.
          </p>
        </div>
        <div className="text-end text-sm">
          <div className="text-muted">{chartPair(symbol)}</div>
          <div className="font-bold text-ink tabular-nums">{lastPrice ? lastPrice.toLocaleString("en-US") : "—"}</div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,1fr)]">
        <div className="min-w-0 space-y-6">
          {tradedMarkets.length > 0 ? (
            <div className="-mb-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>Your positions:</span>
              {tradedMarkets.map(([market, count]) => (
                <button
                  key={market}
                  type="button"
                  onClick={() => void controller?.setSymbol(market)}
                  className={`rounded-full border px-2.5 py-0.5 tabular-nums ${chartPair(symbol) === market ? "border-mint bg-mint/10 text-mint" : "border-line hover:text-ink"}`}
                >
                  {market} · {count}
                </button>
              ))}
            </div>
          ) : null}
          <Chart symbol={INITIAL_SYMBOL} onAlert={handleAlert} onMarket={setSymbol} onReady={setController} />
          <PositionList positions={overlay.positions} selectedId={overlay.selected?.id ?? null} onSelect={overlay.focus} />
          <AlertRulesPanel rules={rules} onChange={updateRules} />
          <GainsTestPanel />
        </div>
        <SignalPanel
          config={config}
          market={chartPair(symbol)}
          onConfigChange={(patch) => setConfig((value) => ({ ...value, ...patch }))}
          onManual={(order) =>
            void route(
              { ...context(symbol), order, position: order === "buy" ? "long" : "short", reverse: false },
              "manual"
            )
          }
          onWatch={(price, direction) => {
            feedId.current += 1;
            setWatchers((items) => [...items, { id: feedId.current, market: chartPair(symbol), price, direction }]);
          }}
          onUnwatch={(id) => setWatchers((items) => items.filter((item) => item.id !== id))}
          feed={feed}
          watchers={watchers}
        />
      </div>
    </div>
  );
}
