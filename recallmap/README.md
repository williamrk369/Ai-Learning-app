# RecallMap

Next.js (App Router) + TypeScript + Tailwind CSS, Postgres (pgvector) with Drizzle ORM, and
Better Auth (Google + email one-time code). Pages: `/` (coming soon), `/sign-in`, `/dashboard`
(protected).

## Develop locally

```bash
docker compose -f docker-compose.dev.yml up -d   # Postgres :5432 + Mailpit (inbox at http://localhost:8025)
cp .env.example .env    # replace its contents with the "Local development" block at the bottom
npm install
npm run db:migrate                                # create tables
npm run dev                                       # http://localhost:3000
```

Sign-in codes show up in Mailpit (or in the terminal if `SMTP_URL` is unset).
For Google sign-in locally, add `http://localhost:3000/api/auth/callback/google` as a redirect URI.

## Database changes

Edit `src/db/schema.ts`, then:

```bash
npm run db:generate   # writes a migration to drizzle/; commit it
npm run db:migrate    # applies it locally (production applies it automatically on deploy)
```

## Production

`docker compose up -d --build` runs Postgres → migrations → app → Caddy (HTTPS).
See **[DEPLOY.md](./DEPLOY.md)** for the step-by-step VPS setup and **[AUTH.md](./AUTH.md)**
for how sign-in and sessions work and where user data lives.
