# RecallMap

The app lives in `recallmap/`; run all commands from there. Also read `recallmap/AGENTS.md`:
this Next.js version differs from training data, so check `node_modules/next/dist/docs/` before writing Next code.

## Stack
- **Next.js (App Router) + TypeScript `strict`** — server components by default; strict mode catches null/undefined bugs at compile time.
- **Tailwind CSS v4** — styles in class names, theme tokens in `src/app/globals.css`.
- **Postgres + Drizzle ORM + pgvector** — one database for relational data and embeddings, so we don't run a separate vector DB.
- **Docker on our own VPS** — `Dockerfile` (standalone output) + `docker-compose.yml` (Postgres, migrations, app, Caddy for HTTPS). See `recallmap/DEPLOY.md`.
- **Better Auth**: Google sign-in and email one-time codes, with sessions in Postgres. See `recallmap/AUTH.md`.

## Folder conventions (`recallmap/`)
- `src/app/` — routes, layouts and route handlers (`route.ts`). Keep them thin and put logic in `lib/`.
- `src/components/` — reusable UI. Mark a component `"use client"` only when it needs browser state or events.
- `src/lib/` — server logic: `env.ts` (validated env), `auth.ts` and `session.ts` (`requireSession()`), `email.ts`.
  `lib/external.ts` (planned) is the only file that calls outside APIs; `lib/ai/` holds AI features.
- `src/db/` — `schema.ts` (Drizzle tables, including `vector` columns) and `index.ts` (client). Migrations go in `drizzle/`.
  New user-owned tables reference `user.id` with `onDelete: "cascade"`, so deleting a user deletes their data.
- Protected pages, route handlers and server actions call `requireSession()`. `src/proxy.ts` only checks that the cookie exists.
- Server-only modules start with `import "server-only"`, so the build fails if client code imports them.

## Rules (and why)
1. **No secrets in code or git.** Put them in `.env` (git-ignored), read them through `lib/env.ts`, and document the names in `.env.example`.
   *Why:* the repo is public, and a leaked key can be abused within minutes.
2. **Validate all input with zod**: route handlers, server actions, search params, env vars, and responses from external APIs.
   *Why:* TypeScript types disappear at runtime. zod checks the real data and gives typed results.
3. **AI calls are server-only.** Never call a model from client components. Use `lib/ai/` from route handlers or server actions.
   *Why:* keeps API keys out of the browser and lets us apply auth, rate limits and budgets before spending money.
4. **Every external API call goes through `lib/external.ts`**, which handles caching, structured logging (no secrets or personal data), timeouts/retries and per-service budgets. Never call `fetch` on a third-party URL anywhere else.
   *Why:* one place to control cost, debug failures and swap providers. Caching avoids paying twice for the same answer.
5. **Prefer open-source, self-hostable tools** (Postgres, Caddy, self-hosted models and services) over managed SaaS.
   *Why:* we run our own VPS, so this keeps costs predictable, keeps data under our control and avoids lock-in.
6. **Schema changes only through Drizzle migrations**, committed to `drizzle/`, never edited by hand in production.
   *Why:* every environment can be rebuilt the same way from git.
7. **Don't add `ports:` to internal services** in `docker-compose.yml` (db, app). Only Caddy publishes 80/443.
   *Why:* Docker-published ports bypass the UFW firewall.

## Commands (in `recallmap/`)
```bash
npm run dev                 # dev server on http://localhost:3000
npm run build               # production build (also type-checks)
npm run lint                # ESLint
npx tsc --noEmit            # type-check only
docker compose up -d --build   # production stack: db → migrate → app → Caddy (needs .env)
docker compose -f docker-compose.dev.yml up -d   # local Postgres + Mailpit
npm run db:generate         # create a migration from src/db/schema.ts (commit it)
npm run db:migrate          # apply migrations (prod runs them on `docker compose up`)
```

## Before finishing a change
Run `npm run lint` and `npm run build`, and both must pass. Check that you didn't add any secrets or `NEXT_PUBLIC_` keys
(anything prefixed `NEXT_PUBLIC_` is sent to the browser).
