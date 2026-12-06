"use client";

/**
 * Closed positions on the Openfund chart, drawn the way openfi.cloud's
 * terminal draws Prop positions: execution marks for every entry and exit on
 * the chart's market, and for the selected position Vela's position tool
 * (entry, stop, final target) with TP1 and TP2 as locked segments.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { get, type ClosedPosition } from "@/lib/api";
import { chartPair, type OpenfundChartController } from "@/lib/openfund";
import { formatDateTime, formatPrice, signedUsd } from "@/lib/format";

type Drawing = { id: string };
type Drawings = {
  add: (type: string, init: Record<string, unknown>) => Drawing | null | undefined;
  update: (id: string, patch: Record<string, unknown>) => void;
  remove: (id: string) => void;
};
type Marks = { set: (marks: unknown[]) => void; defineGroup?: (group: { id: string; label: string }) => void };
type ChartSurface = {
  drawings?: Drawings;
  marks?: Marks;
  setVisibleRange?: (range: { from: number; to: number }) => void;
  market?: { timeframe?: string };
};

const MINUTES: Record<string, number> = { "1": 1, "3": 3, "5": 5, "15": 15, "30": 30, "45": 45, "60": 60, "120": 120, "240": 240, D: 1440, "1D": 1440, W: 10080, "1W": 10080 };

/** One bar of the chart's current timeframe, in ms. */
function barMs(chart: ChartSurface | null): number {
  const tf = String(chart?.market?.timeframe ?? "15").toUpperCase();
  return (MINUTES[tf] ?? (Number.parseInt(tf, 10) || 15)) * 60_000;
}

const PROFIT = "#2fbf86";
const LOSS = "#e89483";
const LEVEL = "#82e7bd";

function surface(controller: OpenfundChartController | null): ChartSurface | null {
  return (controller?.chart as unknown as ChartSurface | undefined) ?? null;
}

function marksFor(positions: ClosedPosition[]) {
  return positions.flatMap((p) => {
    const long = p.side === "long";
    const win = p.pnl >= 0;
    const fields = (label: string, price: number, time: string) => [
      { type: "field", label: "Account", value: p.account ?? "—" },
      { type: "field", label, value: formatPrice(price) },
      { type: "field", label: "Time", value: formatDateTime(time) }
    ];
    return [
      {
        id: `ob-open-${p.id}`,
        time: Date.parse(p.openedAt),
        group: "ob-executions",
        title: long ? "BUY" : "SELL",
        glyph: { shape: "circle", color: long ? "#12965D" : "#C0453E", letter: long ? "B" : "S" },
        tooltip: `${long ? "BUY" : "SELL"} ${p.size} lot · ${formatPrice(p.entryPrice)} · ${p.account ?? ""}`,
        content: { panel: { items: fields("Entry", p.entryPrice, p.openedAt) } }
      },
      {
        id: `ob-close-${p.id}`,
        time: Date.parse(p.closedAt),
        group: "ob-executions",
        title: p.closeReason ?? "CLOSE",
        glyph: { shape: "circle", color: win ? PROFIT : LOSS, letter: p.closeReason === "SL" ? "S" : "T" },
        tooltip: `${p.closeReason ?? "Close"} · ${formatPrice(p.exitPrice)} · ${signedUsd(p.pnl)}`,
        content: {
          panel: { items: [...fields("Exit", p.exitPrice, p.closedAt), { type: "field", label: "P&L", value: signedUsd(p.pnl) }] }
        }
      }
    ];
  });
}

export function usePositionOverlay(controller: OpenfundChartController | null, symbol: string) {
  const market = chartPair(symbol);
  const { data } = useQuery({
    queryKey: ["positions-history", market],
    queryFn: () => get<{ positions: ClosedPosition[] }>(`/api/positions/history?market=${encodeURIComponent(market)}&limit=1000`)
  });
  const positions = useMemo(() => data?.positions ?? [], [data]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = positions.find((p) => p.id === selectedId) ?? positions[0] ?? null;

  /* execution marks for every position on this market */
  useEffect(() => {
    const marks = surface(controller)?.marks;
    if (!marks?.set) return;
    try {
      marks.defineGroup?.({ id: "ob-executions", label: "Open Bot executions" });
      marks.set(marksFor(positions));
    } catch {
      /* this chart build has no marks surface: the list below still works */
    }
    return () => {
      try {
        marks.set([]);
      } catch {
        /* chart already destroyed */
      }
    };
  }, [controller, positions]);

  /* levels of the selected position */
  useEffect(() => {
    const chart = surface(controller);
    const dr = chart?.drawings;
    if (!dr || !selected) return;
    /* like openfi.cloud: a box spans at least 12 bars so a quick trade is not a sliver */
    const bar = barMs(chart);
    const start = Date.parse(selected.openedAt);
    const end = Math.max(Date.parse(selected.closedAt), start + 12 * bar);
    const [tp1, tp2, tp3] = selected.takeProfits;
    const stop = selected.stopLoss ?? selected.entryPrice;
    const target = tp3 ?? selected.exitPrice;
    const ids: string[] = [];
    const add = (type: string, anchors: { time: number; price: number }[], patch: Record<string, unknown>) => {
      try {
        const drawing = dr.add(type, { paneId: "price", anchors });
        if (!drawing?.id) return;
        ids.push(drawing.id);
        dr.update(drawing.id, { anchors, locked: true, ...patch });
      } catch {
        /* renderer without drawing support */
      }
    };
    add(
      "position",
      [
        { time: start, price: selected.entryPrice },
        { time: end, price: stop },
        { time: end, price: target }
      ],
      {
        style: { lineColor: "#D4E3D8", lineWidth: 1, lineStyle: "solid" },
        props: { showText: false, showPrices: true, showLossSize: false, showHeader: true, profitColor: PROFIT, lossColor: LOSS }
      }
    );
    for (const [label, price] of [
      ["TP1", tp1],
      ["TP2", tp2]
    ] as const) {
      if (price === undefined) continue;
      add(
        "trendline",
        [
          { time: start, price },
          { time: end, price }
        ],
        {
          style: { lineColor: LEVEL, lineWidth: 1, lineStyle: "dashed" },
          text: { value: `${label} ${formatPrice(price)}`, color: LEVEL, size: "tiny", bold: false, place: "start" }
        }
      );
    }
    add(
      "trendline",
      [
        { time: Date.parse(selected.closedAt), price: selected.exitPrice },
        { time: end + 4 * bar, price: selected.exitPrice }
      ],
      {
        style: { lineColor: selected.pnl >= 0 ? PROFIT : LOSS, lineWidth: 2, lineStyle: "solid" },
        text: { value: `${selected.closeReason ?? "Exit"} ${signedUsd(selected.pnl)}`, color: selected.pnl >= 0 ? PROFIT : LOSS, size: "tiny", bold: true, place: "end" }
      }
    );
    return () => {
      for (const id of ids) {
        try {
          dr.remove(id);
        } catch {
          /* already gone */
        }
      }
    };
  }, [controller, selected]);

  /** Bring a position into view, with room either side of it. */
  function reveal(position: ClosedPosition): void {
    const chart = surface(controller);
    const bar = barMs(chart);
    const from = Date.parse(position.openedAt);
    const to = Math.max(Date.parse(position.closedAt), from + 12 * bar);
    const pad = Math.max(40 * bar, (to - from) * 1.5);
    try {
      chart?.setVisibleRange?.({ from: from - pad, to: to + pad });
    } catch {
      /* keep the current view */
    }
  }

  function focus(position: ClosedPosition): void {
    setSelectedId(position.id);
    reveal(position);
  }

  /* on a market with positions, open on the newest one */
  const revealed = useRef<string | null>(null);
  useEffect(() => {
    const newest = positions[0];
    if (!controller || !newest || revealed.current === market) return;
    revealed.current = market;
    setSelectedId(newest.id);
    const timer = window.setTimeout(() => reveal(newest), 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller, market, positions]);

  return { market, positions, selected, focus };
}

export function PositionList({
  positions,
  selectedId,
  onSelect
}: {
  positions: ClosedPosition[];
  selectedId: string | null;
  onSelect: (position: ClosedPosition) => void;
}) {
  const [shown, setShown] = useState(20);
  if (positions.length === 0) return null;
  const total = positions.reduce((sum, p) => sum + p.pnl, 0);
  return (
    <section className="rounded-2xl border border-line bg-surface-raised p-4" aria-label="Positions on this chart">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">Positions on this chart</h2>
        <span className={`text-sm tabular-nums ${total >= 0 ? "text-positive" : "text-negative"}`}>
          {positions.length} · {signedUsd(total)}
        </span>
      </div>
      <ul className="max-h-[420px] divide-y divide-line-soft overflow-y-auto">
        {positions.slice(0, shown).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onSelect(p)}
              aria-pressed={selectedId === p.id}
              className={`grid w-full grid-cols-[1fr_auto] gap-x-3 px-2 py-2 text-start text-xs hover:bg-surface-hover ${selectedId === p.id ? "bg-mint/10" : ""}`}
            >
              <span className="text-ink">
                <span className={p.side === "long" ? "text-positive" : "text-negative"}>{p.side === "long" ? "Long" : "Short"}</span>{" "}
                {p.size} lot · {p.account}
              </span>
              <span className={`tabular-nums ${p.pnl >= 0 ? "text-positive" : "text-negative"}`}>
                {p.closeReason} {signedUsd(p.pnl)}
              </span>
              <span className="text-muted tabular-nums">
                {formatPrice(p.entryPrice)} → {formatPrice(p.exitPrice)}
              </span>
              <span className="text-muted">{formatDateTime(p.closedAt)}</span>
            </button>
          </li>
        ))}
      </ul>
      {shown < positions.length ? (
        <button type="button" onClick={() => setShown((n) => n + 20)} className="mt-2 text-xs text-mint hover:underline">
          Show more ({positions.length - shown})
        </button>
      ) : null}
    </section>
  );
}
