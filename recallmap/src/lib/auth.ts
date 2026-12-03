import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendSignInCode } from "@/lib/email";
import { env } from "@/lib/env";

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined;

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: google ? { google } : {},
  session: {
    expiresIn: 60 * 60 * 24 * 30, // a session lasts 30 days...
    updateAge: 60 * 60 * 24, // ...and is extended at most once a day while in use
    // Keep a signed copy of the session in a short-lived cookie,
    // so most requests don't need a database lookup.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  advanced: {
    ipAddress: {
      // Used for rate limiting. Only Caddy can reach the app (no published port),
      // and Caddy overwrites this header with the real client IP.
      ipAddressHeaders: ["x-forwarded-for"],
    },
  },
  account: {
    // Signing in with Google and with a code for the same verified email
    // ends up on the same user.
    accountLinking: { enabled: true, trustedProviders: ["google"] },
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: "hashed", // a database leak doesn't reveal valid codes
      async sendVerificationOTP({ email, otp }) {
        // Not awaited, so response time doesn't reveal whether sending worked.
        void sendSignInCode(email, otp).catch((err) =>
          console.error("Failed to send sign-in code", err),
        );
      },
    }),
    nextCookies(), // must be last: lets server actions set auth cookies
  ],
});

export type Session = typeof auth.$Infer.Session;
export const googleEnabled = Boolean(google);
