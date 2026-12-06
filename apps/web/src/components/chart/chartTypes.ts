/** Shared types for the Chart & Alerts feature. */

export type SignalConfig = {
  exchange: string;
  strategy: string;
  /** Position size in base units (e.g. 0.01 BTC). */
  size: number;
  /** Nothing routes from the chart until the operator arms it (not persisted). */
  armed: boolean;
  /** Route chart alerts whose message is a TradingView-style JSON signal. */
  routeJsonAlerts: boolean;
};

export type FeedEntry = {
  id: number;
  time: string;
  source: string;
  text: string;
  tone: "ok" | "err" | "info";
};

export type PriceWatcher = {
  id: number;
  market: string;
  price: number;
  direction: "above" | "below";
};
