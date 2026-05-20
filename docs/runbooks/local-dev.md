# Local Development Runbook

## Prerequisites

- Node.js 20 LTS
- Docker + Docker Compose
- Git

## Quick Start

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Start infrastructure
docker compose up -d

# 3. Install dependencies (when ready)
npm install

# 4. Push Drizzle schema to local Postgres
npm run db:push

# 5. Seed plans table
npx tsx server/db/postgres/schema/seed.ts

# 6. Create MongoDB indexes
npx tsx scripts/ops/mongo-create-indexes.ts

# 7. Run the app
npm run dev
```

## Services

| Service     | Host      | Port | Notes                          |
|-------------|-----------|------|--------------------------------|
| Postgres    | localhost | 5432 | `dorx` / `dorx_dev`            |
| PgBouncer   | localhost | 6432 | Transaction pooling            |
| MongoDB     | localhost | 27017| `dorx` / `dorx_dev`            |
| Redis       | localhost | 6379 | AOF enabled                    |
| Lavalink    | localhost | 2333 | Voice node                     |

## Health Checks

- `GET http://localhost:1096/health/live` — process alive
- `GET http://localhost:1096/health/ready` — DB + Redis + Mongo OK
- `GET http://localhost:1096/health/startup` — bootstrap complete
- `GET http://localhost:1096/metrics` — Prometheus metrics

## Testing

```bash
# Unit tests
npx vitest run

# Integration tests (spin up testcontainers)
npx vitest run --config vitest.config.integration.ts
```

## Reset Local Data

```bash
docker compose down -v
docker compose up -d
```
