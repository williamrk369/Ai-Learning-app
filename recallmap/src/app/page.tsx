import Link from "next/link";

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 py-16 sm:px-10">
      {/* Soft background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 -z-10 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-400/20 blur-3xl dark:bg-indigo-500/15 sm:h-[40rem] sm:w-[40rem]"
      />

      <div className="flex w-full max-w-xl flex-col items-center text-center">
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-black/10 px-3 py-1 text-xs font-medium tracking-wide text-black/70 dark:border-white/15 dark:text-white/70">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
          Coming soon
        </span>

        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
          Recall<span className="text-indigo-500">Map</span>
        </h1>

        <p className="mt-5 text-base leading-relaxed text-black/70 dark:text-white/70 sm:text-lg">
          Turn what you learn into a map you actually remember.
          <br className="hidden sm:inline" /> We&apos;re putting the finishing
          touches on it.
        </p>
      </div>

      <footer className="absolute bottom-6 flex gap-4 text-xs text-black/50 dark:text-white/40">
        <span>© RecallMap</span>
        <Link href="/sign-in" className="underline-offset-4 hover:underline">
          Sign in
        </Link>
      </footer>
    </main>
  );
}
