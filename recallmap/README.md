# RecallMap

Next.js (App Router) + TypeScript + Tailwind CSS. Currently a "Coming soon" page.

## Develop locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Run with Docker (production-like)

```bash
cp .env.example .env   # set DOMAIN and ACME_EMAIL
docker compose up -d --build
```

- `Dockerfile` — multi-stage build using Next.js `output: "standalone"`, runs as a non-root user.
- `docker-compose.yml` — the app plus Caddy, which terminates HTTPS with automatic Let's Encrypt certificates.
- `Caddyfile` — reverse proxy to the app, `www` → bare-domain redirect.

See **[DEPLOY.md](./DEPLOY.md)** for the full step-by-step VPS setup (SSH keys, firewall, DNS, Docker, deploy).
