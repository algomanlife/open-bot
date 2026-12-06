/**
 * SIWE (Sign-In with Ethereum, EIP-4361) helpers: message parsing, nonce
 * generation, signature recovery and the message checks the sign-in route
 * applies (domain, URI, version, issue and expiry time).
 */
import { createHash, randomBytes } from "node:crypto";
import { utils } from "ethers";

export type SiweMessage = {
  domain: string;
  address: string;
  statement?: string;
  uri?: string;
  version?: string;
  chainId?: number;
  nonce: string;
  issuedAt?: string;
  expirationTime?: string;
};

const field = (message: string, name: string): string | undefined =>
  message.match(new RegExp(`^${name}:\\s*(.+)$`, "m"))?.[1]?.trim();

/** Parse the plain-text SIWE message produced by the dashboard. */
export function parseSiweMessage(message: string): SiweMessage {
  const domainMatch = message.match(/^(\S+) wants you to sign in with your/);
  const addressMatch = message.match(/your Ethereum account:\s*\n?\s*(0x[a-fA-F0-9]{40})/);
  const nonce = field(message, "Nonce");

  if (!domainMatch?.[1] || !addressMatch?.[1] || !nonce || !/^[a-zA-Z0-9]{8,}$/.test(nonce)) {
    throw new Error("Malformed SIWE message");
  }
  const chainId = field(message, "Chain ID");
  return {
    domain: domainMatch[1],
    address: addressMatch[1].toLowerCase(),
    nonce,
    uri: field(message, "URI"),
    version: field(message, "Version"),
    chainId: chainId && /^\d+$/.test(chainId) ? Number(chainId) : undefined,
    issuedAt: field(message, "Issued At"),
    expirationTime: field(message, "Expiration Time")
  };
}

export function generateNonce(): string {
  return randomBytes(16).toString("hex");
}

/** SHA-256 of a session token: only the hash is stored in the database. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type SiweCheck =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Check a parsed message against this server: it must name one of the
 * allowed domains, carry a matching https/http URI on that host, use
 * version 1, be issued recently (not in the future) and not be expired.
 */
export function checkSiweMessage(
  parsed: SiweMessage,
  options: { domains: string[]; maxAgeMs: number; chainIds?: number[]; now?: number }
): SiweCheck {
  const now = options.now ?? Date.now();
  if (!options.domains.includes(parsed.domain)) return { ok: false, reason: "domain not allowed" };
  if (parsed.version !== "1") return { ok: false, reason: "unsupported SIWE version" };
  if (options.chainIds?.length && (parsed.chainId === undefined || !options.chainIds.includes(parsed.chainId))) {
    return { ok: false, reason: "sign in on Arbitrum One" };
  }
  try {
    const uri = new URL(parsed.uri ?? "");
    if (uri.host !== parsed.domain || !["https:", "http:"].includes(uri.protocol)) {
      return { ok: false, reason: "URI does not match domain" };
    }
  } catch {
    return { ok: false, reason: "invalid URI" };
  }
  const issued = Date.parse(parsed.issuedAt ?? "");
  if (!Number.isFinite(issued)) return { ok: false, reason: "missing issue time" };
  if (issued > now + 60_000 || now - issued > options.maxAgeMs) {
    return { ok: false, reason: "message is too old or from the future" };
  }
  if (parsed.expirationTime) {
    const expires = Date.parse(parsed.expirationTime);
    if (!Number.isFinite(expires) || expires <= now) return { ok: false, reason: "message expired" };
  }
  return { ok: true };
}

/**
 * Verify a SIWE signature against the reconstructed message.
 * Returns the wallet address on success, null otherwise.
 */
export function verifySiwe(
  message: string,
  signature: string
): string | null {
  try {
    const recovered = utils.verifyMessage(message, signature).toLowerCase();
    const parsed = parseSiweMessage(message);
    return recovered === parsed.address ? parsed.address : null;
  } catch {
    return null;
  }
}
