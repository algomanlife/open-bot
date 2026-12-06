"use client";

/** SIWE sign-in flow against /api/auth/*. */
import {
  get,
  post,
  setToken,
  type User
} from "./api";

type SignMessage = (message: string) => Promise<string>;

/** EIP-4361 message; the API checks domain, URI, version, issue and expiry time. */
export function buildSiweMessage(
  domain: string,
  address: string,
  nonce: string,
  options: { uri?: string; chainId?: number; now?: Date } = {}
): string {
  const now = options.now ?? new Date();
  const expires = new Date(now.getTime() + 10 * 60 * 1000);
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    address,
    "",
    "Sign in to Open Bot by Openfund. This request costs nothing and sends no transaction.",
    "",
    `URI: ${options.uri ?? `https://${domain}`}`,
    "Version: 1",
    `Chain ID: ${options.chainId ?? 1}`,
    `Nonce: ${nonce}`,
    `Issued At: ${now.toISOString()}`,
    `Expiration Time: ${expires.toISOString()}`
  ].join("\n");
}

/** Complete the nonce → sign → verify flow with a wallet signer callback. */
export async function signInWithWallet(
  address: string,
  signMessage: SignMessage,
  domain: string,
  options: { uri?: string; chainId?: number } = {}
): Promise<{ token: string; user: User }> {
  const { nonce } = await post<{ nonce: string }>("/api/auth/nonce", {});
  const message = buildSiweMessage(domain, address, nonce, options);
  const signature = await signMessage(message);
  const result = await post<{ token: string; user: User }>(
    "/api/auth/verify",
    { message, signature }
  );
  setToken(result.token);
  return result;
}

export async function fetchCurrentUser(): Promise<User | null> {
  try {
    return await get<User>("/api/auth/me");
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  try {
    await post("/api/auth/logout", {});
  } finally {
    setToken(null);
  }
}
