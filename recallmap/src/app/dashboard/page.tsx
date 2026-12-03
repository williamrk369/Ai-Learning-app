import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { Suspense } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { db } from "@/db";
import { account } from "@/db/schema";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard — RecallMap" };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

// Everything user-specific lives in here, rendered per request.
async function UserPanel() {
  const { user, session } = await requireSession();
  const methods = await db
    .select({ providerId: account.providerId })
    .from(account)
    .where(eq(account.userId, user.id));

  const signInMethods = [
    ...new Set(methods.map((m) => (m.providerId === "google" ? "Google" : m.providerId))),
    "Email code",
  ];

  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-black/10 p-6 dark:border-white/15">
      <div>
        <p className="text-sm text-black/60 dark:text-white/60">Signed in as</p>
        <p className="mt-1 text-lg font-medium break-all">{user.name || user.email}</p>
        {user.name && (
          <p className="text-sm text-black/60 break-all dark:text-white/60">{user.email}</p>
        )}
      </div>
      <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-black/60 dark:text-white/60">Sign-in methods</dt>
          <dd className="mt-1">{signInMethods.join(", ")}</dd>
        </div>
        <div>
          <dt className="text-black/60 dark:text-white/60">Session valid until</dt>
          <dd className="mt-1">{dateFormat.format(session.expiresAt)}</dd>
        </div>
      </dl>
      <div>
        <SignOutButton />
      </div>
    </section>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-10 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-black/5 dark:bg-white/5" />
        }
      >
        <UserPanel />
      </Suspense>
    </main>
  );
}
