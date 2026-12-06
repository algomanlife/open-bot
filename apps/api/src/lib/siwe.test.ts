import { describe, expect, it } from "vitest";
import {
  checkSiweMessage,
  generateNonce,
  hashToken,
  parseSiweMessage,
  verifySiwe
} from "../lib/siwe.js";
import { Wallet } from "ethers";

const message = [
  "example.com wants you to sign in with your Ethereum account:",
  "0x0000000000000000000000000000000000000001",
  "",
  "Sign in to Open Bot",
  "",
  "Nonce: abc123def456",
  "Issued At: 2026-01-01T00:00:00.000Z"
].join("\n");

describe("parseSiweMessage", () => {
  it("extracts domain, address and nonce", () => {
    const parsed = parseSiweMessage(message);
    expect(parsed.domain).toBe("example.com");
    expect(parsed.address).toBe("0x0000000000000000000000000000000000000001");
    expect(parsed.nonce).toBe("abc123def456");
  });

  it("throws on malformed messages", () => {
    expect(() => parseSiweMessage("hello world")).toThrow(/Malformed/);
  });
});

describe("generateNonce", () => {
  it("returns a unique hex string", () => {
    const first = generateNonce();
    const second = generateNonce();
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[a-f0-9]{32}$/);
  });
});

describe("verifySiwe", () => {
  it("verifies a valid signature and returns the address", async () => {
    const wallet = Wallet.createRandom();
    const siwe = [
      "example.com wants you to sign in with your Ethereum account:",
      wallet.address,
      "",
      "Sign in to Open Bot",
      "",
      "Nonce: abc123def456",
      "Issued At: 2026-01-01T00:00:00.000Z"
    ].join("\n");
    const signature = await wallet.signMessage(siwe);
    expect(verifySiwe(siwe, signature)).toBe(wallet.address.toLowerCase());
  });

  it("rejects a signature from a different signer", async () => {
    const other = await Wallet.createRandom().signMessage(message);
    expect(verifySiwe(message, other)).toBeNull();
  });

  it("rejects garbage signatures", () => {
    expect(verifySiwe(message, "0xdeadbeef")).toBeNull();
  });
});

describe("checkSiweMessage", () => {
  const now = Date.parse("2026-01-01T00:05:00.000Z");
  const base = {
    domain: "bot.example.com",
    address: "0x0000000000000000000000000000000000000001",
    nonce: "abc123def456",
    uri: "https://bot.example.com",
    version: "1",
    issuedAt: "2026-01-01T00:00:00.000Z",
    expirationTime: "2026-01-01T00:10:00.000Z"
  };
  const opts = { domains: ["bot.example.com"], maxAgeMs: 10 * 60 * 1000, now };

  it("accepts a current message for an allowed domain", () => {
    expect(checkSiweMessage(base, opts)).toEqual({ ok: true });
  });

  it("accepts only the configured sign-in chain (Arbitrum One by default)", () => {
    const arbitrumOnly = { ...opts, chainIds: [42161] };
    expect(checkSiweMessage({ ...base, chainId: 42161 }, arbitrumOnly)).toEqual({ ok: true });
    expect(checkSiweMessage({ ...base, chainId: 1 }, arbitrumOnly).ok).toBe(false);
    expect(checkSiweMessage(base, arbitrumOnly).ok).toBe(false);
  });

  it("parses a viem createSiweMessage message", () => {
    const message = [
      "bot.example.com wants you to sign in with your Ethereum account:",
      "0x0000000000000000000000000000000000000001",
      "",
      "Sign in to Open Bot by Openfund.",
      "",
      "URI: https://bot.example.com",
      "Version: 1",
      "Chain ID: 42161",
      "Nonce: abc123def456",
      "Issued At: 2026-01-01T00:00:00.000Z",
      "Expiration Time: 2026-01-01T00:10:00.000Z"
    ].join("\n");
    const parsed = parseSiweMessage(message);
    expect(parsed).toMatchObject({ domain: "bot.example.com", chainId: 42161, nonce: "abc123def456", version: "1" });
    expect(checkSiweMessage(parsed, { ...opts, chainIds: [42161] })).toEqual({ ok: true });
  });

  it("rejects a message signed for another site", () => {
    expect(checkSiweMessage({ ...base, domain: "phish.example", uri: "https://phish.example" }, opts).ok).toBe(false);
  });

  it("rejects a URI on a different host than the domain", () => {
    expect(checkSiweMessage({ ...base, uri: "https://evil.example" }, opts).ok).toBe(false);
  });

  it("rejects an expired, stale or future message", () => {
    expect(checkSiweMessage({ ...base, expirationTime: "2026-01-01T00:04:00.000Z" }, opts).ok).toBe(false);
    expect(checkSiweMessage({ ...base, issuedAt: "2025-12-31T23:00:00.000Z" }, opts).ok).toBe(false);
    expect(checkSiweMessage({ ...base, issuedAt: "2026-01-01T01:00:00.000Z" }, opts).ok).toBe(false);
  });

  it("rejects a missing or wrong version", () => {
    expect(checkSiweMessage({ ...base, version: undefined }, opts).ok).toBe(false);
  });
});

describe("hashToken", () => {
  it("is a stable SHA-256 hex digest that differs from the token", () => {
    expect(hashToken("abc")).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe("abc");
  });
});
