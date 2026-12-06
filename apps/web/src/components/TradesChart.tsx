"use client";

/** Cumulative realized P&L over time, from closed positions (lazy-loaded). */
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { get, type ClosedPosition } from "@/lib/api";
import { formatUsd } from "@/lib/format";

const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact" });

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function TradesChart() {
  const { data } = useQuery({
    queryKey: ["positions-history", "all"],
    queryFn: () => get<{ positions: ClosedPosition[] }>("/api/positions/history?limit=1000")
  });

  const series = useMemo(() => {
    const positions = [...(data?.positions ?? [])].sort((a, b) => a.closedAt.localeCompare(b.closedAt));
    let cumulative = 0;
    return positions.map((position) => {
      cumulative += position.pnl;
      return { time: position.closedAt, pnl: Math.round(cumulative * 100) / 100 };
    });
  }, [data]);

  if (series.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
        The P&amp;L chart appears once positions have closed.
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4" aria-label="Cumulative P&L chart">
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <defs>
            <linearGradient id="pnlFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#82e7bd" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#82e7bd" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#ffffff12" strokeDasharray="3 3" />
          <XAxis dataKey="time" tickFormatter={day} stroke="#84928e" fontSize={12} minTickGap={32} />
          <YAxis
            stroke="#84928e"
            fontSize={12}
            width={72}
            tickFormatter={(value: number) => compactUsd.format(value)}
          />
          <Tooltip
            labelFormatter={(value: string) => new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
            formatter={(value: number) => [formatUsd(value), "Cumulative P&L"]}
            contentStyle={{ backgroundColor: "#0e1712", border: "1px solid #ffffff2a", borderRadius: 8, color: "#f1f3ef" }}
          />
          <Area type="monotone" dataKey="pnl" stroke="#82e7bd" strokeWidth={2} fill="url(#pnlFill)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
