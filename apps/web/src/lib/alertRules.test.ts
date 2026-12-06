import { describe, expect, it } from "vitest";
import { createAlertDeduper, matchRule, signalFromJson, signalFromRule, type AlertRule } from "./alertRules";
import { alertMarket, chartPair } from "./openfund";

const context = { exchange: "gains", strategy: "openfund-chart", market: "BTC_USD", size: 0.01, price: 97000 };

const rule = (patch: Partial<AlertRule>): AlertRule => ({
  id: "r",
  enabled: true,
  indicator: "",
  title: "Bullish CHoCH",
  action: "long",
  reverse: true,
  ...patch
});

describe("chart symbols", () => {
  it("maps the Openfund chart symbol to the connector market form", () => {
    expect(chartPair("openoracle:BTC/USD")).toBe("BTC/USD");
    expect(alertMarket("openoracle:BTC/USD")).toBe("BTC_USD");
    expect(alertMarket("openoracle:eth/usd")).toBe("ETH_USD");
    expect(alertMarket("SOL")).toBe("SOL_USD");
  });
});

describe("matchRule", () => {
  const alert = { title: "Bullish CHoCH", message: "Internal Bullish CHoCH formed", time: 1, indicator: "Smart Money Concepts [Openfund]" };

  it("matches the alert title case-insensitively", () => {
    expect(matchRule([rule({ title: "bullish choch" })], alert)?.id).toBe("r");
  });

  it("ignores disabled rules and other titles", () => {
    expect(matchRule([rule({ enabled: false })], alert)).toBeUndefined();
    expect(matchRule([rule({ title: "Bearish CHoCH" })], alert)).toBeUndefined();
  });

  it("restricts a rule to one indicator when set", () => {
    expect(matchRule([rule({ indicator: "Smart Money Concepts" })], alert)?.id).toBe("r");
    expect(matchRule([rule({ indicator: "Price Action Concepts" })], alert)).toBeUndefined();
  });

  it("never matches an alert without a title", () => {
    expect(matchRule([rule({})], { message: "x", time: 1 })).toBeUndefined();
  });
});

describe("signalFromRule", () => {
  it("opens with reverse as configured", () => {
    expect(signalFromRule(rule({ action: "short" }), context)).toMatchObject({ order: "sell", position: "short", reverse: true });
  });

  it("closes flat without reversing", () => {
    expect(signalFromRule(rule({ action: "close_long" }), context)).toMatchObject({ order: "sell", position: "flat", reverse: false });
    expect(signalFromRule(rule({ action: "close_short" }), context)).toMatchObject({ order: "buy", position: "flat", reverse: false });
  });
});

describe("signalFromJson", () => {
  it("reads a TradingView-style JSON signal, filling gaps from the panel", () => {
    expect(signalFromJson('{"order":"buy","position":"long"}', context)).toEqual({ ...context, order: "buy", position: "long", reverse: false });
    expect(signalFromJson('{"order":"sell","position":"flat","market":"ETH_USD","size":2,"exchange":"hyperliquid"}', context)).toMatchObject({
      market: "ETH_USD",
      size: 2,
      exchange: "hyperliquid"
    });
  });

  it("refuses free text and malformed signals", () => {
    expect(signalFromJson("Bullish FVG formed", context)).toBeNull();
    expect(signalFromJson('{"order":"hold","position":"long"}', context)).toBeNull();
    expect(signalFromJson('{"order":"buy","position":"long","size":-1}', context)).toBeNull();
    expect(signalFromJson('{"order":"buy","position":"long","size":"lots"}', context)).toBeNull();
  });
});

describe("createAlertDeduper", () => {
  it("passes an alert once per indicator, title and bar", () => {
    const isNew = createAlertDeduper(2);
    const alert = { title: "Bullish BOS", message: "m", time: 10, indicator: "PAC" };
    expect(isNew(alert)).toBe(true);
    expect(isNew({ ...alert })).toBe(false);
    expect(isNew({ ...alert, time: 11 })).toBe(true);
  });
});
