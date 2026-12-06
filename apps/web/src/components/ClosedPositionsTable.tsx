"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Table, THead, TBody, TR, TH, TD, EmptyState, StatusBadge } from "@openbot/ui";
import { get, type ClosedPosition } from "@/lib/api";
import { formatDateTime, formatPrice, formatSize, signedUsd } from "@/lib/format";
import { Pager } from "@/components/TradesTable";

const PAGE = 25;

function duration(from: string, to: string): string {
  const minutes = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function ClosedPositionsTable() {
  const [account, setAccount] = useState("all");
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery({
    queryKey: ["positions-history", "all"],
    queryFn: () => get<{ positions: ClosedPosition[] }>("/api/positions/history?limit=1000")
  });

  const all = useMemo(() => data?.positions ?? [], [data]);
  const accounts = useMemo(
    () => ([...new Set(all.map((p) => p.account).filter(Boolean))] as string[]).sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
    [all]
  );
  const rows = account === "all" ? all : all.filter((p) => p.account === account);
  const summary = useMemo(() => {
    const wins = rows.filter((p) => p.pnl > 0).length;
    return { count: rows.length, wins, pnl: rows.reduce((sum, p) => sum + p.pnl, 0) };
  }, [rows]);

  if (isLoading) return <p className="text-sm text-slate-400">Loading closed positions…</p>;
  if (all.length === 0) {
    return <EmptyState title="No closed positions yet" description="Positions appear here once they close at a take profit, a stop or a signal." />;
  }

  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Account">
          {["all", ...accounts].map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={account === value}
              onClick={() => {
                setAccount(value);
                setPage(0);
              }}
              className={`rounded-full border px-3 py-1 text-sm ${account === value ? "border-mint bg-mint/10 text-mint" : "border-line text-muted hover:text-ink"}`}
            >
              {value === "all" ? "All accounts" : value}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted tabular-nums">
          {summary.count} closed · {summary.count ? Math.round((summary.wins / summary.count) * 1000) / 10 : 0}% wins ·{" "}
          <span className={summary.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}>{signedUsd(summary.pnl)}</span>
        </p>
      </div>
      <Table>
        <THead>
          <TR>
            <TH>Closed</TH>
            <TH>Account</TH>
            <TH>Market</TH>
            <TH>Side</TH>
            <TH>Size</TH>
            <TH>Entry</TH>
            <TH>Exit</TH>
            <TH>TP1 · TP2 · TP3</TH>
            <TH>Stop</TH>
            <TH>Result</TH>
            <TH>Held</TH>
            <TH>P&amp;L</TH>
          </TR>
        </THead>
        <TBody>
          {shown.map((p) => (
            <TR key={p.id}>
              <TD className="whitespace-nowrap">{formatDateTime(p.closedAt)}</TD>
              <TD className="whitespace-nowrap">{p.account ?? "—"}</TD>
              <TD className="font-medium text-slate-100">{p.market}</TD>
              <TD>
                <StatusBadge label={p.side === "long" ? "Long" : "Short"} tone={p.side === "long" ? "success" : "danger"} />
              </TD>
              <TD className="tabular-nums">{formatSize(p.size, { lots: p.size })}</TD>
              <TD className="tabular-nums">{formatPrice(p.entryPrice)}</TD>
              <TD className="tabular-nums">{formatPrice(p.exitPrice)}</TD>
              <TD className="whitespace-nowrap tabular-nums text-slate-400">{p.takeProfits.map(formatPrice).join(" · ") || "—"}</TD>
              <TD className="tabular-nums text-slate-400">{p.stopLoss === null ? "—" : formatPrice(p.stopLoss)}</TD>
              <TD>
                <StatusBadge label={p.closeReason ?? "Closed"} tone={p.closeReason === "SL" ? "danger" : "success"} />
              </TD>
              <TD className="whitespace-nowrap tabular-nums text-slate-400">{duration(p.openedAt, p.closedAt)}</TD>
              <TD className={`tabular-nums ${p.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{signedUsd(p.pnl)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <Pager page={page} hasNext={(page + 1) * PAGE < rows.length} onChange={setPage} />
    </div>
  );
}
