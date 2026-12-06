"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardCard } from "@openbot/ui";
import { get, type Stats } from "@/lib/api";
import { formatPercent, formatUsd } from "@/lib/format";

export function KpiGrid() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["stats"],
    queryFn: () => get<Stats>("/api/stats")
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-800 bg-slate-900/40" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <p className="text-sm text-rose-400" role="alert">
        Failed to load stats. Is the API server running?
      </p>
    );
  }

  const accounts = data.accounts.filter((row) => row.account);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <DashboardCard
          title="Net P&L"
          value={formatUsd(data.totalPnl)}
          delta={{ value: data.totalPnl >= 0 ? "profit" : "loss", positive: data.totalPnl >= 0 }}
        />
        <DashboardCard title="Closed trades" value={data.totalTrades.toLocaleString("en-US")} />
        <DashboardCard title="Win rate" value={formatPercent(data.winRate)} />
        <DashboardCard title="Gross profit" value={<span className="text-emerald-400">{formatUsd(data.grossProfit)}</span>} />
        <DashboardCard title="Gross loss" value={<span className="text-rose-400">{formatUsd(data.grossLoss)}</span>} />
        <DashboardCard title="Open positions · alerts (24h)" value={`${data.openPositions} · ${data.alertsToday}`} />
      </div>
      {accounts.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="P&L by account">
          {accounts.map((row) => (
            <DashboardCard
              key={`${row.exchange}-${row.account}`}
              title={`${row.account} · ${row.exchange === "gains" ? "Gains" : row.exchange}`}
              value={formatUsd(row.pnl)}
              delta={{ value: `${row.trades} closed trades`, positive: row.pnl >= 0 }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
