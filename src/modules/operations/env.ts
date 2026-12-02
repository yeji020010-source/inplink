import "server-only";
import { z } from "zod";

const https = z.url({ protocol: /^https$/ });
const required = z.string().trim().min(1);
const production = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  AUTH_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(32),
  NEXT_PUBLIC_APP_URL: https.refine(value => new URL(value).origin === value.replace(/\/$/, "")),
  PII_ENCRYPTION_KEY: z.string().regex(/^(?:[a-fA-F0-9]{64}|[A-Za-z0-9+/]{43}=)$/),
  LLM_API_URL: https,
  LLM_API_KEY: required,
  LLM_MODEL: required,
  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  SMTP_FROM: z.email(),
  STORAGE_ENDPOINT: https,
  STORAGE_BUCKET: required,
  STORAGE_ACCESS_KEY_ID: required,
  STORAGE_SECRET_ACCESS_KEY: required,
  SENTRY_DSN: https,
});

export function productionConfigured() {
  return production.safeParse(process.env).success;
}
