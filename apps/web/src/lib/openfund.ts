/**
 * The Openfund chart runtime, loaded exactly as openfi.cloud and Open Trade
 * load it: the Open Oracle adapter, the Vela workspace bundle (with the
 * Openfund indicators compiled in) and the Openfund bridge, in that order.
 * The files are synced byte for byte by scripts/sync-openfund.mjs.
 */

export type OpenfundPrice = {
  market: string;
  mark: number;
  updatedAt: number;
  source: string;
  stale: boolean;
};

export type VelaAlert = {
  id?: string;
  title?: string;
  message: string;
  time: number;
  indicator?: string;
};

type Unsubscribe = () => void;

export type VelaChart = {
  on: (event: string, handler: (payload: unknown) => void) => Unsubscribe;
  market: { symbol: string; timeframe: string };
  ready: () => Promise<void>;
};

export type OpenfundChartController = {
  readonly chart: VelaChart | undefined;
  setSymbol: (symbol: string) => Promise<void>;
  setTimeframe: (timeframe: string) => Promise<void>;
  setTheme: (theme: "dark" | "light") => unknown;
  resize: () => void;
  on: (event: string, handler: (payload: unknown) => void) => Unsubscribe;
  destroy: () => void;
};

declare global {
  interface Window {
    OpenfundCharts?: {
      mount: (
        container: HTMLElement,
        options: { symbol?: string; timeframe?: string; storageKey?: string }
      ) => OpenfundChartController;
      TIMEFRAMES: string[];
    };
    OpenfundGains?: {
      subscribePrices: (handler: (price: OpenfundPrice) => void) => Unsubscribe;
    };
  }
}

const SCRIPTS = [
  "/assets/openfund/gains-adapter.js",
  "/assets/vela-workspace.global.min.js",
  "/assets/openfund/vela-bridge.js"
];

let loading: Promise<void> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-openfund="${src}"]`);
    if (existing?.dataset.loaded === "true") return resolve();
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error(`could not load ${src}`)));
    if (!existing) {
      script.src = src;
      script.async = false;
      script.dataset.openfund = src;
      document.head.appendChild(script);
    }
  });
}

/** Load the Openfund chart runtime once per page (sequentially: order matters). */
export function loadOpenfundCharts(): Promise<void> {
  if (window.OpenfundCharts) return Promise.resolve();
  loading ??= SCRIPTS.reduce<Promise<void>>((chain, src) => chain.then(() => loadScript(src)), Promise.resolve()).catch(
    (error: unknown) => {
      loading = null;
      throw error;
    }
  );
  return loading;
}

/** "openoracle:BTC/USD" → "BTC/USD" (the chart's market pair). */
export function chartPair(symbol: string): string {
  return symbol.replace(/^[a-z]+:/i, "").toUpperCase();
}

/**
 * Chart pair → the market an Open Bot alert carries. "BASE_QUOTE" is the
 * connector-wide form every DEX client understands: dYdX turns it into
 * BTC-USD, GMX and Perp look it up, Hyperliquid takes the base, Gains turns it
 * back into BTC/USD and Bluefin into BTC-PERP.
 */
export function alertMarket(symbol: string): string {
  const [base, quote = "USD"] = chartPair(symbol).split(/[/_-]/);
  return `${base}_${quote}`;
}
