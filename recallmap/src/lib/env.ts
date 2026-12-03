import "server-only";
import { z } from "zod";

// All server env vars are validated here. Import `env` instead of reading process.env.
const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32, "Use at least 32 random characters"),
    BETTER_AUTH_URL: z.url(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    // e.g. smtps://user:pass@smtp.example.com:465 — optional in development
    // (codes are printed to the server log instead).
    SMTP_URL: z.url().optional(),
    EMAIL_FROM: z.string().min(3).default("RecallMap <no-reply@localhost>"),
  })
  .refine((e) => e.NODE_ENV !== "production" || e.SMTP_URL, {
    message: "SMTP_URL is required in production",
    path: ["SMTP_URL"],
  });

// `next build` loads server modules without runtime secrets (e.g. inside Docker).
// During the build only, fill in placeholders. Nothing uses them: real values
// are validated at server start (see src/instrumentation.ts).
const isBuild = process.env.NEXT_PHASE === "phase-production-build";
const buildPlaceholders = {
  DATABASE_URL: "postgres://build:build@localhost:5432/build",
  BETTER_AUTH_SECRET: "build-time-placeholder-secret-not-used-at-runtime",
  BETTER_AUTH_URL: "http://localhost:3000",
  SMTP_URL: "smtp://localhost:25",
};

function load(): z.infer<typeof schema> {
  // Treat empty strings (e.g. `GOOGLE_CLIENT_ID=` in .env) as unset.
  const raw = Object.fromEntries(
    Object.entries(process.env).filter(([, v]) => v !== ""),
  );
  const parsed = schema.safeParse(isBuild ? { ...buildPlaceholders, ...raw } : raw);
  if (!parsed.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export const env = load();
