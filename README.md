# Chikmagalur Tourism Marketplace

Monorepo: `server/` (Express + Prisma + PostgreSQL) and `web/` (Next.js + MUI).

## Run locally
```bash
cp .env.example .env            # edit SESSION_SECRET
cp .env server/.env             # server reads its own .env
npm install
npm run db:up                   # Postgres via Docker
npm run db:migrate              # applies prisma/migrations
npm run db:seed
npm run dev:server              # http://localhost:4000/api/v1/health
npm run dev:web                 # http://localhost:3000
```
Checks: `npm run lint && npm run typecheck && npm test && npm run build`.

## Status (Phase 1 + first Phase 2 slice)
See `docs/ARCHITECTURE.md`. Marketplace, planner, enquiries and admin are not built yet.

## First-time database setup
The `init` migration is not committed yet. Create it once:
```bash
cd server && npx prisma migrate dev --name init   # also generates the client
```
Then commit `server/prisma/migrations/`. CI runs `prisma migrate deploy`.
