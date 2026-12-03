import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";

// Plain SMTP, so any provider works (including a self-hosted mail server).
const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

export async function sendSignInCode(to: string, code: string) {
  if (!transport) {
    // Development only: env.ts makes SMTP_URL required in production.
    console.info(`[dev] Sign-in code for ${to}: ${code}`);
    return;
  }
  await transport.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject: `Your RecallMap code: ${code}`,
    text: `Your RecallMap sign-in code is ${code}.\nIt expires in 10 minutes. If you didn't ask for it, ignore this email.`,
  });
}
