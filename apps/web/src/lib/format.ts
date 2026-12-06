/** Small formatting helpers shared by dashboard components. */

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(value);
}

export function formatNumber(value: number, digits = 4): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

/** Order size: "0.63 lot" when the exchange trades in lots, else the base amount. */
export function formatSize(size: number, meta?: { lots?: number } | null): string {
  return meta?.lots ? `${formatNumber(size, 2)} lot` : formatNumber(size);
}

export function formatPrice(value: number): string {
  const digits = value >= 100 ? 2 : value >= 1 ? 4 : 6;
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits }).format(value);
}

export function signedUsd(value: number): string {
  return `${value > 0 ? "+" : ""}${formatUsd(value)}`;
}
