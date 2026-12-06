/** TradingView webhook receiver — the external alert entrypoint. */
import type { FastifyInstance } from "fastify";
import { processAlert } from "../services/alertIngest.js";

export async function webhookRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/api/webhook",
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: "1 minute"
        }
      }
    },
    async (request, reply) => {
      /* The webhook is not tied to a user: a client-supplied ?userId= was
         spoofable and is ignored. The passphrase is the only credential. */
      const outcome = await processAlert(null, request.body, "webhook");
      return reply.code(outcome.status).send(outcome.body);
    }
  );
}
