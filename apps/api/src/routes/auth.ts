/** SIWE authentication routes (owner wallets only). */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import {
  checkSiweMessage,
  generateNonce,
  hashToken,
  parseSiweMessage,
  verifySiwe
} from "../lib/siwe.js";
import { extractSessionToken, resolveUser, requireAuth, SESSION_COOKIE } from "../plugins/auth.js";
import { isOwnerWallet, loadEnv, siweDomains } from "../config.js";
import { logger } from "../lib/logger.js";

/** Nonce TTL store (single-instance in-memory; short-lived by design). */
const pendingNonces = new Map<string, number>();
const NONCE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_NONCES = 10_000;

function pruneNonces(): void {
  const now = Date.now();
  for (const [nonce, expiresAt] of pendingNonces) {
    if (expiresAt < now) pendingNonces.delete(nonce);
  }
}

/** HttpOnly, same-site session cookie (Secure in production), as in Openfund. */
export function sessionCookieOptions(secure: boolean, expires: Date) {
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/", expires };
}

const verifySchema = z.object({
  message: z.string().min(1).max(4096),
  signature: z.string().regex(/^0x[0-9a-fA-F]+$/).max(1024)
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const env = loadEnv();
  const domains = siweDomains(env);
  if (env.OWNER_WALLETS.length === 0) {
    logger.warn(
      "OWNER_WALLETS is not set: any wallet can sign in (development only; production refuses to start)"
    );
  }

  app.post(
    "/api/auth/nonce",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (_request, reply) => {
      pruneNonces();
      if (pendingNonces.size >= MAX_PENDING_NONCES) {
        return reply.code(503).send({ error: "too many pending sign-ins" });
      }
      const nonce = generateNonce();
      pendingNonces.set(nonce, Date.now() + NONCE_TTL_MS);
      return reply.code(200).send({ nonce });
    }
  );

  app.post(
    "/api/auth/verify",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const parsed = verifySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "message and signature required" });
      }
      const { message, signature } = parsed.data;

      let parsedMessage;
      try {
        parsedMessage = parseSiweMessage(message);
      } catch {
        return reply.code(400).send({ error: "malformed SIWE message" });
      }

      /* the nonce is single-use whatever the outcome */
      const expiresAt = pendingNonces.get(parsedMessage.nonce);
      pendingNonces.delete(parsedMessage.nonce);
      if (!expiresAt || expiresAt < Date.now()) {
        return reply.code(401).send({ error: "nonce expired or unknown" });
      }

      const check = checkSiweMessage(parsedMessage, {
        domains,
        maxAgeMs: NONCE_TTL_MS,
        chainIds: env.AUTH_CHAIN_IDS
      });
      if (!check.ok) return reply.code(401).send({ error: check.reason });

      const walletAddress = verifySiwe(message, signature);
      if (!walletAddress) {
        return reply.code(401).send({ error: "invalid signature" });
      }

      if (!isOwnerWallet(env, walletAddress)) {
        logger.warn({ walletAddress }, "SIWE sign-in refused: wallet is not in OWNER_WALLETS");
        return reply.code(403).send({ error: "this wallet is not allowed to use this Open Bot" });
      }

      const user = await prisma.user.upsert({
        where: { walletAddress },
        update: {},
        create: { walletAddress }
      });

      const token = randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + env.AUTH_SESSION_TTL_HOURS * 3600 * 1000);
      await prisma.session.create({
        data: { userId: user.id, token: hashToken(token), expiresAt: expires }
      });

      logger.info({ walletAddress }, "SIWE sign-in succeeded");
      reply.setCookie(SESSION_COOKIE, token, sessionCookieOptions(env.NODE_ENV === "production", expires));
      return reply.code(200).send({
        user: {
          walletAddress: user.walletAddress,
          displayName: user.displayName
        }
      });
    }
  );

  app.get("/api/auth/me", { preHandler: [requireAuth] }, async (request) => {
    return {
      walletAddress: request.user?.walletAddress,
      displayName: request.user?.displayName
    };
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const token = extractSessionToken(request);
    if (token) {
      await prisma.session.deleteMany({ where: { token: hashToken(token) } });
    }
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return reply.code(200).send({ ok: true });
  });

  app.get("/api/auth/session", async (request, reply) => {
    const user = await resolveUser(request);
    if (!user) return reply.code(401).send({ error: "Unauthorized" });
    return reply.code(200).send({
      walletAddress: user.walletAddress,
      displayName: user.displayName
    });
  });
}
