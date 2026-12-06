"use client";

/**
 * The Openfund chart in the Open Bot dashboard: the same Vela workspace,
 * Openfund indicators, Open Oracle data and chart branding as openfi.cloud
 * and Open Trade, mounted through the Openfund bridge (OpenfundCharts.mount).
 *
 * It reports the chart's alerts (with the market they fired on) and market
 * switches; the chart page decides what routes.
 */
import { useEffect, useRef, useState } from "react";
import { loadOpenfundCharts, type OpenfundChartController, type VelaAlert } from "@/lib/openfund";

type Props = {
  symbol: string;
  timeframe?: string;
  onAlert: (alert: VelaAlert, symbol: string) => void;
  onMarket: (symbol: string) => void;
  /** The mounted chart, once ready (null again when it unmounts) */
  onReady?: (controller: OpenfundChartController | null) => void;
};

/** The chart mark the bridge places in the plot's corner (#chart-brand), made
    outside React because the bridge moves it into the chart's own DOM. */
function ensureChartBrand(): void {
  if (document.getElementById("chart-brand")) return;
  const brand = document.createElement("div");
  brand.id = "chart-brand";
  brand.className = "chart-brand";
  brand.innerHTML =
    '<span class="brand-o">O</span><span class="brand-rest">penfund</span><small>Chart by Openfund Data</small>';
  document.body.appendChild(brand);
}

export function ChartWorkspace({ symbol, timeframe = "15", onAlert, onMarket, onReady }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handlers = useRef({ onAlert, onMarket, onReady });
  handlers.current = { onAlert, onMarket, onReady };
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let controller: OpenfundChartController | null = null;
    const offs: (() => void)[] = [];

    loadOpenfundCharts()
      .then(async () => {
        if (disposed || !containerRef.current || !window.OpenfundCharts) return;
        document.documentElement.dataset.theme = "dark";
        ensureChartBrand();
        controller = window.OpenfundCharts.mount(containerRef.current, {
          symbol,
          timeframe,
          storageKey: "openbot-chart-v1"
        });
        await controller.chart?.ready();
        if (disposed) return;
        const current = () => controller?.chart?.market.symbol ?? symbol;
        offs.push(
          controller.on("alert", (payload) => handlers.current.onAlert(payload as VelaAlert, current())),
          controller.on("market:changed", () => handlers.current.onMarket(current()))
        );
        handlers.current.onMarket(current());
        handlers.current.onReady?.(controller);
      })
      .catch((reason: unknown) => {
        if (!disposed) setError(reason instanceof Error ? reason.message : "the chart could not load");
      });

    return () => {
      disposed = true;
      offs.forEach((off) => off());
      handlers.current.onReady?.(null);
      controller?.destroy();
    };
    // The chart owns its market after mount (its own selector and saved workspace).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-obsidian">
      {error ? (
        <div className="flex h-[600px] items-center justify-center px-6 text-center text-sm text-negative">
          Chart unavailable: {error}
        </div>
      ) : (
        <div ref={containerRef} className="openfund-chart h-[600px] w-full" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-1.5 text-[11px] text-muted">
        <span>
          <span className="of-oracle-badge">O</span> Open Oracle data by Openfund
        </span>
        <a className="hover:text-mint" href="/assets/notices/Vela-NOTICE.txt" target="_blank" rel="noreferrer">
          Chart: Vela by LuxAlgo (Apache-2.0) · PineTS (AGPL-3.0)
        </a>
      </div>
    </div>
  );
}
