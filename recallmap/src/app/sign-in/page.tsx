import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/sign-in-form";
import { auth, googleEnabled } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in — RecallMap" };

// Reads the request, so it renders per request inside <Suspense>.
async function SignInContent() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/dashboard");
  return <SignInForm googleEnabled={googleEnabled} />;
}

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="flex w-full max-w-sm flex-col items-center gap-8">
        <div className="text-center">
          <Link href="/" className="text-2xl font-semibold tracking-tight">
            Recall<span className="text-indigo-500">Map</span>
          </Link>
          <p className="mt-2 text-sm text-black/60 dark:text-white/60">
            Sign in or create an account
          </p>
        </div>
        <Suspense fallback={<div className="h-56 w-full" aria-busy="true" />}>
          <SignInContent />
        </Suspense>
      </div>
    </main>
  );
}
