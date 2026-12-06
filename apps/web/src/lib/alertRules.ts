/**
 * Chart alert rules: which Openfund indicator alert opens or closes what.
 *
 * The Openfund indicators (Price Action Concepts, Smart Money Concepts) raise
 * named alerts on live bars ("Bullish CHoCH", "Bearish BOS", …). A rule maps
 * one alert title (optionally from one indicator) to an action; a chart alert
 * whose message is a TradingView-style JSON signal routes as written.
 * Nothing routes until the operator arms auto-routing.
 */
import type { VelaAlert } from "./openfund";

export type RuleAction = "long" | "short" | "close_long" | "close_short";

export type AlertRule = {
  id: string;
  enabled: boolean;
  /** Indicator name the alert must come from ("" = any indicator). */
  indicator: string;
  /** Alert title, matched case-insensitively. */
  title: string;
  action: RuleAction;
  /** Close an opposite position before opening (long/short only). */
  reverse: boolean;
};

export type SignalDraft = {
  exchange: string;
  strategy: string;
  market: string;
  order: "buy" | "sell";
  position: "long" | "short" | "flat";
  reverse: boolean;
  price: number;
  size: number;
};

export const RULE_ACTIONS: { value: RuleAction; label: string }[] = [
  { value: "long", label: "Open long" },
  { value: "short", label: "Open short" },
  { value: "close_long", label: "Close long" },
  { value: "close_short", label: "Close short" }
];

/** Alert titles the Openfund indicators raise (PAC and SMC share them). */
export const OPENFUND_ALERT_TITLES = [
  "Bullish CHoCH",
  "Bearish CHoCH",
  "Bullish BOS",
  "Bearish BOS",
  "Internal Bullish CHoCH",
  "Internal Bearish CHoCH",
  "Internal Bullish BOS",
  "Internal Bearish BOS",
  "Bullish Swing OB Breakout",
  "Bearish Swing OB Breakout",
  "Bullish Internal OB Breakout",
  "Bearish Internal OB Breakout",
  "Bullish FVG",
  "Bearish FVG",
  "Equal Highs",
  "Equal Lows"
];

export const DEFAULT_RULES: AlertRule[] = [
  { id: "choch-long", enabled: false, indicator: "", title: "Bullish CHoCH", action: "long", reverse: true },
  { id: "choch-short", enabled: false, indicator: "", title: "Bearish CHoCH", action: "short", reverse: true }
];

const ACTION_SIGNAL: Record<RuleAction, Pick<SignalDraft, "order" | "position">> = {
  long: { order: "buy", position: "long" },
  short: { order: "sell", position: "short" },
  close_long: { order: "sell", position: "flat" },
  close_short: { order: "buy", position: "flat" }
};

export function matchRule(rules: AlertRule[], alert: VelaAlert): AlertRule | undefined {
  const title = (alert.title ?? "").trim().toLowerCase();
  if (!title) return undefined;
  return rules.find(
    (rule) =>
      rule.enabled &&
      rule.title.trim().toLowerCase() === title &&
      (!rule.indicator.trim() ||
        (alert.indicator ?? "").toLowerCase().includes(rule.indicator.trim().toLowerCase()))
  );
}

export function signalFromRule(
  rule: AlertRule,
  context: { exchange: string; strategy: string; market: string; size: number; price: number }
): SignalDraft {
  const { order, position } = ACTION_SIGNAL[rule.action];
  return {
    ...context,
    order,
    position,
    reverse: position !== "flat" && rule.reverse
  };
}

/**
 * A chart alert whose message is a TradingView-style JSON signal
 * ({"order":"buy","position":"long","strategy":"…", …}). Missing fields come
 * from the panel; anything malformed is not a signal.
 */
export function signalFromJson(
  message: string,
  context: { exchange: string; strategy: string; market: string; size: number; price: number }
): SignalDraft | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(message);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const value = parsed as Record<string, unknown>;
  if (value.order !== "buy" && value.order !== "sell") return null;
  if (value.position !== "long" && value.position !== "short" && value.position !== "flat") return null;
  const size = value.size === undefined ? context.size : Number(value.size);
  const price = value.price === undefined ? context.price : Number(value.price);
  if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(price)) return null;
  return {
    exchange: typeof value.exchange === "string" ? value.exchange : context.exchange,
    strategy: typeof value.strategy === "string" && value.strategy ? value.strategy : context.strategy,
    market: typeof value.market === "string" && value.market ? value.market : context.market,
    order: value.order,
    position: value.position,
    reverse: value.reverse === true,
    price,
    size
  };
}

/**
 * Alerts are announced once per bar, but a chart can re-announce after a
 * reload or a second subscription: one key per indicator, title and bar.
 */
export function createAlertDeduper(capacity = 500): (alert: VelaAlert) => boolean {
  const seen = new Set<string>();
  return (alert) => {
    const key = `${alert.indicator ?? ""}|${alert.title ?? ""}|${alert.message}|${alert.time}`;
    if (seen.has(key)) return false;
    seen.add(key);
    if (seen.size > capacity) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
    return true;
  };
}

const RULES_KEY = "openbot.alertRules.v1";

export function loadRules(): AlertRule[] {
  if (typeof window === "undefined") return DEFAULT_RULES;
  try {
    const raw = window.localStorage.getItem(RULES_KEY);
    if (!raw) return DEFAULT_RULES;
    const parsed = JSON.parse(raw) as AlertRule[];
    return Array.isArray(parsed) ? parsed.filter((rule) => rule && typeof rule.title === "string") : DEFAULT_RULES;
  } catch {
    return DEFAULT_RULES;
  }
}

export function saveRules(rules: AlertRule[]): void {
  window.localStorage.setItem(RULES_KEY, JSON.stringify(rules));
}
