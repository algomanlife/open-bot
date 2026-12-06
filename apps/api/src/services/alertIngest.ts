/**
 * Shared alert ingestion: used by both the public TradingView webhook
 * (passphrase-protected) and the authenticated dashboard signal endpoint.
 */
import { getEngine } from "../lib/engine.js";
import { prisma } from "../lib/prisma.js";
import { broadcastHub } from "../lib/ws.js";
import { logger } from "../lib/logger.js";
import { OpenBotError } from "@openbot/core";

export type IngestResult = {
  status: number;
  body: { accepted: boolean; reason?: string; simulated?: boolean };
};

/**
 * `webhook`: the public TradingView endpoint; the alert must carry
 * WEBHOOK_PASSPHRASE. `dashboard`: a signal from an authenticated owner
 * session (chart alerts, the signal panel); the session is the proof.
 */
export type AlertOrigin = "webhook" | "dashboard";

export async function processAlert(
  userId: string | null,
  payload: unknown,
  origin: AlertOrigin
): Promise<IngestResult> {
  const engine = getEngine();
  /* what is stored and broadcast never contains the passphrase */
  const stored = redactPayload(payload);
  try {
    const outcome = await engine.route(payload, {
      source: origin === "dashboard" ? "trusted" : "webhook"
    });
    await persistAlert(userId, stored, outcome.accepted, outcome.reason ?? null);
    broadcastHub.publish({ type: "alert", data: outcome });
    if (outcome.accepted) {
      return { status: 200, body: { accepted: true } };
    }
    return { status: 200, body: { accepted: false, reason: outcome.reason } };
  } catch (error) {
    if (error instanceof OpenBotError) {
      await persistAlert(userId, stored, false, error.message);
      broadcastHub.publish({
        type: "alert",
        data: { accepted: false, reason: error.message }
      });
      return { status: error.statusCode, body: { accepted: false, reason: error.message } };
    }
    logger.error({ error }, "Alert routing failed unexpectedly");
    await persistAlert(userId, stored, false, "internal error");
    return { status: 500, body: { accepted: false, reason: "internal error" } };
  }
}

async function persistAlert(
  userId: string | null,
  payload: unknown,
  accepted: boolean,
  reason: string | null
): Promise<void> {
  try {
    await prisma.alert.create({
      data: {
        userId,
        exchange: extractField(payload, "exchange") ?? "unknown",
        strategy: extractField(payload, "strategy") ?? "unknown",
        payload: (payload ?? {}) as object,
        accepted,
        reason
      }
    });
  } catch (error) {
    logger.error({ error }, "Failed to persist alert log");
  }
}

/** A copy of the alert without its passphrase (safe to store and show). */
export function redactPayload(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return payload;
  const { passphrase: _passphrase, ...rest } = payload as Record<string, unknown>;
  return rest;
}

function extractField(payload: unknown, field: string): string | null {
  if (typeof payload !== "object" || payload === null) return null;
  const value = (payload as Record<string, unknown>)[field];
  return typeof value === "string" ? value : null;
}
