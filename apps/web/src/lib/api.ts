/**
 * Typed REST client for the Open Bot API. The dashboard and the API share one
 * origin (the dashboard proxies /api and /ws to the API), so requests are
 * same-origin and carry the HttpOnly session cookie; no token is handled
 * here. NEXT_PUBLIC_API_URL points elsewhere only for unusual setups.
 */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers }
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new ApiError(
      response.status,
      body.error ?? `Request failed with ${response.status}`
    );
  }
  return (await response.json()) as T;
}

export function get<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export function del<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}

// ── Domain types ────────────────────────────────────────────────────────────

export type User = { walletAddress: string; displayName: string | null };

export type Trade = {
  id: string;
  exchange: string;
  market: string;
  side: string;
  size: number;
  price: number;
  orderId: string | null;
  strategy: string;
  pnl: number | null;
  status: string;
  account: string | null;
  positionRef: string | null;
  closeReason: string | null;
  meta: { lots?: number; contractSize?: number } | null;
  createdAt: string;
};

export type ClosedPosition = {
  id: string;
  exchange: string;
  market: string;
  account: string | null;
  strategy: string;
  side: "long" | "short";
  size: number;
  entryPrice: number;
  exitPrice: number;
  openedAt: string;
  closedAt: string;
  pnl: number;
  closeReason: string | null;
  takeProfits: number[];
  stopLoss: number | null;
};

export type Position = {
  id: string;
  exchange: string;
  market: string;
  side: string;
  size: number;
  entryPrice: number;
  strategy: string | null;
  status: string;
  openedAt: string;
};

export type Alert = {
  id: string;
  exchange: string;
  strategy: string;
  accepted: boolean;
  reason: string | null;
  createdAt: string;
};

export type ExchangeStatus = {
  exchange: string;
  ready: boolean;
  hasStoredCredential: boolean;
  labels: string[];
};

export type ExchangeList = {
  exchanges: ExchangeStatus[];
  credentials: { exchange: string; label: string; address: string | null; createdAt: string }[];
};

export type Stats = {
  totalTrades: number;
  winRate: number;
  totalPnl: number;
  grossProfit: number;
  grossLoss: number;
  openPositions: number;
  alertsToday: number;
  accounts: { exchange: string; account: string | null; trades: number; pnl: number }[];
};

// ── Chart & Signals / Gains test types ──────────────────────────────────────

export type SignalResult = {
  accepted: boolean;
  reason?: string;
  simulated?: boolean;
};

export type GainsStatus = {
  configured: boolean;
  chain: string;
  isDemoChain: boolean;
  agentAddress: string | null;
};

export type GainsPosition = {
  id: string;
  market: string;
  side: "long" | "short";
  size: string;
  leverage: string;
  openPrice: string;
  status: string;
};

export type GainsTestResult = {
  accepted: boolean;
  chain: string;
  order: unknown;
  positions: GainsPosition[];
};
