import { describe, expect, it } from "vitest";
import { isOwnerWallet, loadEnv, siweDomains } from "./config.js";

const owner = "0x00000000000000000000000000000000000000aa";
const base = { DATABASE_URL: "postgresql://x" };

describe("loadEnv", () => {
  it("signs in on Arbitrum One only unless configured", () => {
    expect(loadEnv(base).AUTH_CHAIN_IDS).toEqual([42161]);
    expect(loadEnv({ ...base, AUTH_CHAIN_IDS: "42161, 421614" }).AUTH_CHAIN_IDS).toEqual([42161, 421614]);
    expect(loadEnv(base).TRUST_PROXY).toBe(false);
  });

  it("refuses to start in production without a passphrase or owner wallets", () => {
    expect(() => loadEnv({ ...base, NODE_ENV: "production" })).toThrow(/WEBHOOK_PASSPHRASE/);
    expect(() =>
      loadEnv({ ...base, NODE_ENV: "production", WEBHOOK_PASSPHRASE: "a-long-enough-secret" })
    ).toThrow(/OWNER_WALLETS/);
  });

  it("refuses a wildcard CORS origin in production", () => {
    expect(() =>
      loadEnv({
        ...base,
        NODE_ENV: "production",
        WEBHOOK_PASSPHRASE: "a-long-enough-secret",
        OWNER_WALLETS: owner,
        CORS_ORIGINS: "*"
      })
    ).toThrow(/CORS_ORIGINS/);
  });

  it("rejects malformed owner wallets", () => {
    expect(() => loadEnv({ ...base, OWNER_WALLETS: "not-a-wallet" })).toThrow(/OWNER_WALLETS/);
  });

  it("starts in production with everything set", () => {
    const env = loadEnv({
      ...base,
      NODE_ENV: "production",
      WEBHOOK_PASSPHRASE: "a-long-enough-secret",
      OWNER_WALLETS: owner.toUpperCase().replace("0X", "0x")
    });
    expect(env.OWNER_WALLETS).toEqual([owner]);
  });
});

describe("isOwnerWallet", () => {
  it("allows only listed wallets, case-insensitively", () => {
    const env = loadEnv({ ...base, OWNER_WALLETS: owner });
    expect(isOwnerWallet(env, owner.toUpperCase().replace("0X", "0x"))).toBe(true);
    expect(isOwnerWallet(env, "0x00000000000000000000000000000000000000bb")).toBe(false);
  });

  it("allows any wallet only outside production when no list is set", () => {
    expect(isOwnerWallet(loadEnv(base), owner)).toBe(true);
  });
});

describe("siweDomains", () => {
  it("defaults to the hosts of CORS_ORIGINS", () => {
    const env = loadEnv({ ...base, CORS_ORIGINS: "https://bot.example.com,http://localhost:3001" });
    expect(siweDomains(env)).toEqual(["bot.example.com", "localhost:3001"]);
  });
});
