/**
 * Session auth, as in Openfund: the session lives in an HttpOnly cookie the
 * browser script never sees (a Bearer header is still accepted for scripts).
 * Token → SHA-256 → Prisma Session lookup → request.user. Only the token's
 * hash is stored, and the wallet must still be an owner wallet on every
 * request (removing a wallet from OWNER_WALLETS locks it out).
 */
import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../lib/prisma.js";
import { hashToken } from "../lib/siwe.js";
import { isOwnerWallet, loadEnv } from "../config.js";

export type AuthedUser = {
  id: string;
  walletAddress: string;
  displayName: string | null;
};

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthedUser;
  }
}

export const SESSION_COOKIE = "openbot_session";

/** The session token from the HttpOnly cookie, else an Authorization: Bearer header. */
export function extractSessionToken(request: FastifyRequest): string | null {
  const cookie = request.cookies?.[SESSION_COOKIE];
  if (cookie) return cookie;
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

/** Resolve a raw session token to its owner, or null. */
export async function userFromToken(token: string | null): Promise<AuthedUser | null> {
  if (!token || token.length > 256) return null;
  const session = await prisma.session.findUnique({
    where: { token: hashToken(token) },
    include: { user: true }
  });
  if (!session || session.expiresAt < new Date()) return null;
  if (!isOwnerWallet(loadEnv(), session.user.walletAddress)) return null;
  return {
    id: session.user.id,
    walletAddress: session.user.walletAddress,
    displayName: session.user.displayName
  };
}

export async function resolveUser(
  request: FastifyRequest
): Promise<AuthedUser | null> {
  return userFromToken(extractSessionToken(request));
}

/** Fastify preHandler guard for authenticated routes. */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const user = await resolveUser(request);
  if (!user) {
    await reply.code(401).send({ error: "Unauthorized" });
    return;
  }
  request.user = user;
}
