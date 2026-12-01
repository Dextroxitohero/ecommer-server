# ecommerce-backend

REST API for a fashion and accessories catalog. It serves products, variants, prices, stock, images, categories and brands, with search, filters, sorting and pagination. A local-only admin can list and create categories and brands. The catalog data is loaded from a deterministic synthetic seed.

## Tech stack

- Node.js 22 LTS
- TypeScript (strict)
- Express 5
- PostgreSQL (local install) with `pg` (node-postgres), parameterized SQL, no ORM
- Zod for request and environment validation
- helmet, cors, dotenv
- ESLint and Prettier

## Getting started

### 1. Prerequisites

- Node.js 22 and npm
- PostgreSQL 15 or newer running locally on port 5432

### 2. Create the database

Run once as a PostgreSQL superuser:

```bash
psql -h 127.0.0.1 -U postgres -f scripts/sql/create-dev-database.sql
```

This creates the `catalog_dev` role and database.

### 3. Configure the environment

```bash
cp .env.example .env
```

Default values:

```dotenv
NODE_ENV=development
HOST=127.0.0.1
PORT=5000
DATABASE_URL=postgresql://catalog_dev:local_dev_only@127.0.0.1:5432/catalog_dev
CORS_ORIGIN=http://localhost:3001
ENABLE_DEMO_ADMIN=false
DB_CONNECT_TIMEOUT_MS=3000
DB_STATEMENT_TIMEOUT_MS=5000
```

Set `ENABLE_DEMO_ADMIN=true` to enable the `/api/v1/admin/*` routes (development only).

### 4. Install, migrate and seed

```bash
npm ci
npm run db:migrate
npm run db:seed
```

### 5. Run

```bash
npm run dev       # development with auto-reload
```

Or build and run the compiled output:

```bash
npm run build
npm start
```

The API listens on `http://127.0.0.1:5000`. Check it with `GET /health`.

Other scripts: `npm run lint`, `npm run typecheck`, `npm run format`.
