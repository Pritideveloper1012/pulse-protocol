import "dotenv/config";
import cron from "node-cron";
import { z } from "zod";
const flag = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");
const schema = z.strictObject({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z
    .url({ protocol: /^postgres(ql)?$/ })
    .refine((v) => !!new URL(v).hostname),
  FRONTEND_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .refine((v) => new URL(v).origin === v),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  JWT_SECRET: z.string().min(32).max(512).regex(/^\S+$/),
  HEARTBEAT_CRON: z
    .string()
    .max(128)
    .refine((v) => cron.validate(v))
    .default("*/5 * * * * *"),
  ENABLE_EMBEDDED_WORKER: flag,
  DEMO_LINKS: flag,
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  RESEND_API_KEY: z.string().max(512).regex(/^\S*$/).default(""),
  RESEND_FROM: z.email().max(254).default("onboarding@resend.dev"),
});
const config = schema.safeParse(
  Object.fromEntries(
    Object.keys(schema.shape).map((key) => [key, process.env[key]]),
  ),
);
if (!config.success) {
  console.error(
    "Invalid settings:",
    config.error.issues.map((e) => e.path[0]).join(", "),
  );
  process.exit(1);
}
export const env = config.data;
