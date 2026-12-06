/** Fastify application factory. */
import Fastify, { type FastifyError } from "fastify";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import websocket from "@fastify/websocket";
import { fastifyTRPCPlugin } from "@trpc/server/adapters/fastify";
import { corsOrigins, loadEnv } from "./config.js";
import { authRoutes } from "./routes/auth.js";
import { webhookRoutes } from "./routes/webhook.js";
import { signalRoutes } from "./routes/signals.js";
import { gainsRoutes } from "./routes/gains.js";
import { exchangeRoutes } from "./routes/exchanges.js";
import { dataRoutes } from "./routes/data.js";
import { broadcastHub } from "./lib/ws.js";
import { appRouter, createContext } from "./trpc/router.js";
import { userFromToken } from "./plugins/auth.js";
import { OpenBotError } from "@openbot/core";

export async function buildApp() {
  const env = loadEnv();

  const app = Fastify({
    logger: { level: env.LOG_LEVEL, base: { app: "open-bot" } }
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, { origin: corsOrigins(env) });
  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: "1 minute"
  });
  await app.register(websocket);

  await app.register(swagger, {
    openapi: {
      openapi: "3.0.0",
      info: {
        title: "Open Bot API",
        description:
          "A comprehensive open-source trading bot that routes TradingView alerts to multiple DEXes",
        version: "2.0.0"
      },
      servers: [{ url: `http://localhost:${env.API_PORT}` }],
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer" }
        }
      }
    }
  });
  /* the interactive API explorer is a development aid only */
  if (env.NODE_ENV !== "production") {
    await app.register(swaggerUi, { routePrefix: "/docs" });
  }

  await app.register(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fastifyTRPCPlugin as any,
    {
      prefix: "/trpc",
      trpcOptions: { router: appRouter, createContext }
    }
  );

  // WebSocket endpoint for realtime dashboard updates. A browser cannot set
  // headers on a WebSocket, so the first message must be
  // {"type":"auth","token":"<session token>"}; nothing is sent before that,
  // and an unauthenticated socket is closed after 5 seconds.
  app.get("/ws", { websocket: true }, (socket) => {
    let authed = false;
    const timer = setTimeout(() => {
      if (!authed) socket.close(4401, "unauthorized");
    }, 5000);
    socket.on("close", () => clearTimeout(timer));
    socket.on("message", async (raw: Buffer) => {
      if (authed) return;
      let token: string | null = null;
      try {
        const message = JSON.parse(raw.toString("utf8")) as { type?: unknown; token?: unknown };
        if (message.type === "auth" && typeof message.token === "string") token = message.token;
      } catch {
        /* not JSON: treated as unauthenticated */
      }
      const user = await userFromToken(token).catch(() => null);
      if (!user) {
        socket.close(4401, "unauthorized");
        return;
      }
      authed = true;
      clearTimeout(timer);
      broadcastHub.add(socket);
      socket.send(JSON.stringify({ type: "ready" }));
    });
  });

  await app.register(authRoutes);
  await app.register(webhookRoutes);
  await app.register(signalRoutes);
  await app.register(gainsRoutes);
  await app.register(exchangeRoutes);
  await app.register(dataRoutes);

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error instanceof OpenBotError) {
      return reply.code(error.statusCode).send({
        error: error.code,
        message: error.message
      });
    }
    if (error.validation) {
      return reply.code(422).send({ error: "Validation failed", detail: error.message });
    }
    app.log.error({ err: error }, "Unhandled error");
    return reply.code(500).send({ error: "Internal server error" });
  });

  return app;
}
