"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Table, THead, TBody, TR, TH, TD, EmptyState, StatusBadge } from "@openbot/ui";
import { get, type Trade } from "@/lib/api";
import { formatDateTime, formatPrice, formatSize, signedUsd } from "@/lib/format";

const PAGE = 50;

export function TradesTable() {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery({
    queryKey: ["trades", page],
    queryFn: () => get<{ trades: Trade[] }>(`/api/trades?limit=${PAGE + 1}&offset=${page * PAGE}`),
    placeholderData: keepPreviousData
  });

  if (isLoading) return <p className="text-sm text-slate-400">Loading trades…</p>;

  const rows = data?.trades ?? [];
  const trades = rows.slice(0, PAGE);
  if (trades.length === 0 && page === 0) {
    return <EmptyState title="No trades yet" description="Executed orders from routed alerts will be listed here." />;
  }

  return (
    <div className="space-y-3">
      <Table>
        <THead>
          <TR>
            <TH>Time</TH>
            <TH>Account</TH>
            <TH>Market</TH>
            <TH>Side</TH>
            <TH>Size</TH>
            <TH>Price</TH>
            <TH>Strategy</TH>
            <TH>Fill</TH>
            <TH>P&amp;L</TH>
          </TR>
        </THead>
        <TBody>
          {trades.map((trade) => {
            const buy = trade.side.toLowerCase() === "buy";
            return (
              <TR key={trade.id}>
                <TD className="whitespace-nowrap">{formatDateTime(trade.createdAt)}</TD>
                <TD className="whitespace-nowrap">
                  <span className="capitalize">{trade.exchange}</span>
                  {trade.account ? <span className="text-slate-500"> · {trade.account}</span> : null}
                </TD>
                <TD className="font-medium text-slate-100">{trade.market}</TD>
                <TD>
                  <StatusBadge label={buy ? "Buy" : "Sell"} tone={buy ? "success" : "danger"} />
                </TD>
                <TD className="tabular-nums">{formatSize(trade.size, trade.meta)}</TD>
                <TD className="tabular-nums">{formatPrice(trade.price)}</TD>
                <TD className="whitespace-nowrap">{trade.strategy}</TD>
                <TD>
                  {trade.pnl === null ? (
                    <StatusBadge label="Entry" tone="info" />
                  ) : (
                    <StatusBadge
                      label={trade.closeReason ?? "Close"}
                      tone={trade.closeReason === "SL" ? "danger" : "success"}
                    />
                  )}
                </TD>
                <TD className={`tabular-nums ${trade.pnl === null ? "text-slate-500" : trade.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {trade.pnl === null ? "—" : signedUsd(trade.pnl)}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
      <Pager page={page} hasNext={rows.length > PAGE} onChange={setPage} />
    </div>
  );
}

export function Pager({ page, hasNext, onChange }: { page: number; hasNext: boolean; onChange: (page: number) => void }) {
  if (page === 0 && !hasNext) return null;
  const button = "rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-surface-hover disabled:opacity-40";
  return (
    <div className="flex items-center justify-end gap-3 text-sm text-muted">
      <button type="button" className={button} disabled={page === 0} onClick={() => onChange(page - 1)}>
        Newer
      </button>
      <span className="tabular-nums">Page {page + 1}</span>
      <button type="button" className={button} disabled={!hasNext} onClick={() => onChange(page + 1)}>
        Older
      </button>
    </div>
  );
}
