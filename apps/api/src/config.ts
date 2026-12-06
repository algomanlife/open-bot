/** Central env-var access for the API server. */
import { z } from "zod";

const walletList = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? "")
      .split(",")
      .map((address) => address.trim().toLowerCase())
      .filter(Boolean)
  )
  .refine(
    (addresses) => addresses.every((address) => /^0x[0-9a-f]{40}$/.test(address)),
    "every entry must be a 0x-prefixed 20-byte address"
  );

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    API_PORT: z.coerce.number().default(3000),
    API_HOST: z.string().default("0.0.0.0"),
    DATABASE_URL: z.string().min(1),
    /* Public TradingView webhook secret. Without it the webhook refuses
       every alert (503); production refuses to start without it. */
    WEBHOOK_PASSPHRASE: z.string().optional(),
    /* Wallets allowed to sign in. Open Bot trades with the operator's own
       exchange keys, so only the owner(s) may reach the dashboard and the
       signal endpoints. Required in production. */
    OWNER_WALLETS: walletList,
    /* Hosts a SIWE message may name (the dashboard's host). Defaults to the
       hosts of CORS_ORIGINS. */
    SIWE_DOMAINS: z.string().optional(),
    CORS_ORIGINS: z.string().default("http://localhost:3001"),
    CREDENTIALS_ENCRYPTION_KEY: z.string().optional(),
    AUTH_SESSION_TTL_HOURS: z.coerce.number().positive().default(168),
    /* SIWE chain(s), as in Openfund: Arbitrum One (42161) only by default. */
    AUTH_CHAIN_IDS: z
      .string()
      .default("42161")
      .transform((value) => value.split(",").map((id) => Number(id.trim())).filter((id) => Number.isInteger(id) && id > 0)),
    /* Behind a proxy (the dashboard on Render), read the client IP from X-Forwarded-For. */
    TRUST_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    /* The Gains test panel places real orders when GAINS_CHAIN=arbitrum.
       It is refused on mainnet unless this is explicitly "true". */
    GAINS_TEST_ALLOW_MAINNET: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info")
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    if (!env.WEBHOOK_PASSPHRASE || env.WEBHOOK_PASSPHRASE.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["WEBHOOK_PASSPHRASE"],
        message: "required in production (at least 16 characters)"
      });
    }
    if (env.OWNER_WALLETS.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["OWNER_WALLETS"],
        message: "required in production: the wallet(s) allowed to sign in"
      });
    }
    if (env.CORS_ORIGINS.trim() === "*") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CORS_ORIGINS"],
        message: "must list the dashboard origin(s) in production, not *"
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(processEnv: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(processEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}

export function corsOrigins(env: Env): string[] {
  return env.CORS_ORIGINS === "*"
    ? ["*"]
    : env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);
}

/** Hosts (host[:port]) a SIWE message may be issued for. */
export function siweDomains(env: Env): string[] {
  if (env.SIWE_DOMAINS) {
    return env.SIWE_DOMAINS.split(",").map((domain) => domain.trim()).filter(Boolean);
  }
  return corsOrigins(env).flatMap((origin) => {
    try {
      return [new URL(origin).host];
    } catch {
      return [];
    }
  });
}

/** Whether a wallet may sign in. Without OWNER_WALLETS (development only) any wallet may. */
export function isOwnerWallet(env: Env, address: string): boolean {
  if (env.OWNER_WALLETS.length === 0) return env.NODE_ENV !== "production";
  return env.OWNER_WALLETS.includes(address.toLowerCase());
}
