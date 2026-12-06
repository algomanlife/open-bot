"use client";

import { PositionsTable } from "@/components/PositionsTable";
import { ClosedPositionsTable } from "@/components/ClosedPositionsTable";

export default function PositionsPage() {
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">Positions</h1>
          <p className="mt-1 text-sm text-slate-400">Open positions, then every closed position with its levels and result.</p>
        </div>
        <h2 className="text-sm font-medium text-slate-300">Open</h2>
        <PositionsTable />
      </section>
      <section className="space-y-4" aria-label="Closed positions">
        <h2 className="text-sm font-medium text-slate-300">Closed</h2>
        <ClosedPositionsTable />
      </section>
    </div>
  );
}
