"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";

const emailSchema = z.email("Enter a valid email address");
const codeSchema = z.string().regex(/^\d{6}$/, "The code is 6 digits");

// Friendlier text for Better Auth's error codes.
const messages: Record<string, string> = {
  INVALID_OTP: "That code isn't right. Check it and try again.",
  OTP_EXPIRED: "That code has expired. Request a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong tries. Request a new code.",
};

type AuthError = { code?: string; message?: string; status?: number };

function describe(error: AuthError, fallback: string) {
  if (error.status === 429) return "Too many tries. Wait a minute and try again.";
  return (error.code && messages[error.code]) || error.message || fallback;
}

const input =
  "w-full rounded-lg border border-black/15 bg-transparent px-4 py-3 text-base outline-none focus:border-indigo-500 dark:border-white/20";
const primary =
  "w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60";

export function SignInForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email.trim().toLowerCase());
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email: parsed.data,
      type: "sign-in",
    });
    setBusy(false);
    if (error) return setError(describe(error, "Could not send the code"));
    setEmail(parsed.data);
    setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    const parsed = codeSchema.safeParse(code.trim());
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError(null);
    const { error } = await authClient.signIn.emailOtp({ email, otp: parsed.data });
    setBusy(false);
    if (error) return setError(describe(error, "That code didn't work"));
    router.push("/dashboard");
    router.refresh();
  }

  async function google() {
    setBusy(true);
    setError(null);
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
    });
    // On success the browser is already navigating to Google.
    if (error) {
      setBusy(false);
      setError(describe(error, "Google sign-in failed"));
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {googleEnabled && step === "email" && (
        <>
          <button
            type="button"
            onClick={google}
            disabled={busy}
            className="w-full rounded-lg border border-black/15 px-4 py-3 font-medium transition hover:bg-black/5 disabled:opacity-60 dark:border-white/20 dark:hover:bg-white/5"
          >
            Continue with Google
          </button>
          <div className="flex items-center gap-3 text-xs text-black/50 dark:text-white/40">
            <span className="h-px flex-1 bg-current opacity-30" />
            or
            <span className="h-px flex-1 bg-current opacity-30" />
          </div>
        </>
      )}

      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-3" noValidate>
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
            required
          />
          <button type="submit" disabled={busy} className={primary}>
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-3" noValidate>
          <label htmlFor="code" className="text-sm font-medium">
            Enter the 6-digit code sent to <span className="break-all">{email}</span>
          </label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className={`${input} text-center font-mono text-2xl tracking-[0.5em]`}
            autoFocus
            required
          />
          <button type="submit" disabled={busy} className={primary}>
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError(null);
            }}
            className="text-sm text-black/60 underline-offset-4 hover:underline dark:text-white/60"
          >
            Use a different email
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
