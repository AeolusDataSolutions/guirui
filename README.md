# DTC E-Commerce Platform

A production-ready, self-hosted direct-to-consumer (DTC) e-commerce monorepo built with **Medusa v2**, **Next.js 15 (Turbopack)**, **PostgreSQL 16**, **Redis 7**, and **Tailwind CSS**. Deployed via **Coolify** and fronted by **Cloudflare**.

---

## 1. Monorepo Architecture

```
dtc-store/
├── apps/
│   ├── backend/               # Medusa v2 API server, admin dashboard & worker
│   │   ├── Dockerfile         # Multi-stage production container
│   │   ├── medusa-config.ts   # Modules config (Redis, S3, Stripe, Worker)
│   │   └── src/               # Workflows, scripts, migration-scripts
│   └── storefront/            # Next.js 15 app router storefront
│       ├── Dockerfile         # Standalone production container
│       ├── next.config.js     # Next.js config with standalone output
│       └── src/               # Pages, checkout, cart, components
├── infra/
│   ├── docker-compose.dev.yml # Local PostgreSQL (5434) & Redis (6380)
│   ├── docker-compose.prod.yml# Production Compose stack for Coolify
│   └── docker-compose.staging.yml # Staging stack (staging names, domains, data)
├── docs/
│   ├── infrastructure.md      # VPS Zhenghe specs, ports, and discovery
│   ├── architecture.md        # System architecture, micro-services, CORS
│   ├── operations.md          # Operations, backups, disaster recovery
│   ├── cloudflare-ingress.md  # Cloudflare DNS, SSL, WAF, and caching
│   ├── faire-interoperability.md # Wholesale sync & SKU architecture
│   ├── brand-claims.md        # What the site may claim, and the organic switch
│   └── selling-playbook.md    # Catalog, bundles, promotions and Klaviyo flows
├── scripts/
│   ├── setup-local.sh         # Automated local environment bootstrap
│   ├── migrate.sh             # Database migration script
│   ├── seed.sh                # Store data and publishable key seeder
│   ├── backup-db.sh           # Gzip compressed database backup
│   ├── restore-db.sh          # Safe database restore with prompt confirmation
│   └── docker-backend-entrypoint.sh # Container runtime entrypoint
├── .github/workflows/
│   └── ci.yml                 # CI pipeline (lint, typecheck, build, compose)
├── .env.example               # Root environment reference
├── package.json               # Monorepo scripts & Turborepo pipeline
└── pnpm-workspace.yaml        # Workspace configuration
```

---

## 2. Prerequisites

- **Node.js**: 22.x, at least `22.22.0`. `.nvmrc` pins it (`nvm use`, or `brew install node@22`). CI and the Docker images run Node 22 too, so test on it: a newer Node can pass locally and still fail there.
- **pnpm**: `>= 9.0.0`
- **Docker & Docker Compose**: Installed and running locally
- **Tailscale**: Connected to tailnet for administrative access to `zhenghe`

---

## 3. Quickstart: Local Development

### Step 1: Automated Environment Bootstrap
Run the automated setup script to provision environment files, launch isolated Docker dependencies, apply database migrations, and seed demo products:

```bash
./scripts/setup-local.sh
```

### Step 2: Start the Development Applications
```bash
# Start both backend and storefront concurrently:
pnpm dev

# Or start individually:
pnpm backend:dev       # Starts Medusa API on http://localhost:9000
pnpm storefront:dev    # Starts Storefront on http://localhost:8000
```

---

## 4. Platform Endpoints & Default Credentials

| Service | Local URL | Notes & Credentials |
| :--- | :--- | :--- |
| **Storefront** | [http://localhost:8000](http://localhost:8000) | Region: `/us` or `/ca`, Cart, Products, Checkout |
| **Backend API**| [http://localhost:9000](http://localhost:9000) | Health endpoint: `GET /health` |
| **Medusa Admin**| [http://localhost:9000/app](http://localhost:9000/app) | User: `admin@dtc-store.local`<br>Pass: `supersecret123` |
| **PostgreSQL** | `localhost:5434` | DB: `dtc_store_dev` (isolated from host port 5432) |
| **Redis**      | `localhost:6380` | Port 6380 (isolated from host port 6379) |

---

## 5. Core Operational Commands

```bash
# --- Infrastructure ---
pnpm infra:up            # Start PostgreSQL and Redis Docker containers
pnpm infra:down          # Stop infrastructure containers
pnpm infra:logs          # Follow database and redis container logs

# --- Database & Admin ---
pnpm backend:migrate     # Execute Medusa migrations and schema updates
pnpm backend:create-admin# Create the default administrator account
pnpm backend:seed        # Re-seed the Guirui catalog (idempotent)

# --- Quality Assurance ---
pnpm lint                # Run ESLint across monorepo packages
pnpm typecheck           # Run TypeScript compiler typechecks
pnpm build               # Build production packages (backend + storefront)
```

---

## 6. Configuring Publishable API Keys

Medusa v2 requires a Publishable API Key to authorize Storefront API requests.

1. **Auto-Generated Key**: The initial migration creates a default publishable key:
   `pk_053f89104fab1f785b1caa6a851af037c90b685ea05f5ddf4eb1c27b846b23f2`
2. **Creating New Keys**:
   - Log into Medusa Admin at `http://localhost:9000/app`.
   - Go to **Settings** -> **Publishable API Keys** -> **Create API Key**.
   - Attach the key to your active Sales Channel (e.g. *Default Sales Channel*).
   - Copy the generated token (`pk_...`) into `apps/storefront/.env.local`:
     ```env
     NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_your_token_here
     ```

---

## 7. Production Deployment (Coolify on Zhenghe)

### 7.1 Architecture & Resource Allocation
The production stack runs on VPS `zhenghe` (`Ubuntu 24.04 LTS`, 6 vCPUs, 11 GB RAM, 5.2 GB available headroom) managed by Coolify v4.

- **Ingress**: Traefik v3.6 (`coolify-proxy`) routes public traffic matching host labels on ports 80/443.
- **Backend API & Admin**: Container running `MEDUSA_WORKER_MODE=server` on port 9000.
- **Worker**: Container running `MEDUSA_WORKER_MODE=worker` processing background workflows and queues.
- **Database**: PostgreSQL 16 container with dedicated persistent volume `dtc_prod_postgres_data`.
- **Cache/Queue**: Redis 7 container with dedicated persistent volume `dtc_prod_redis_data`.
- **Pre-Deploy Migrator**: Dedicated one-shot container executing `medusa db:migrate` prior to API startup.

### 7.2 Environments and automatic deploys
There are two fully separate stacks on the same server: production from `infra/docker-compose.prod.yml`, staging from `infra/docker-compose.staging.yml` (same services with staging names, domains and data):

| Environment | Branch | URLs | Database |
| :--- | :--- | :--- | :--- |
| **Staging** | `staging` | staging.guiruimatcha.com, staging-api.guiruimatcha.com | its own (`dtc-staging-*`) |
| **Production** | `main` | guiruimatcha.com, backend.guiruimatcha.com | its own (`dtc-prod-*`) |

Nothing is run by hand. Every push runs `.github/workflows/ci.yml`:

1. **Lint, Typecheck & Build:** both apps.
2. **Migrations, Catalog & Smoke Test:** a throwaway Postgres in CI runs `medusa db:migrate` exactly as a deploy does (schema migrations, initial seed, catalog release scripts), runs it again to prove it is a no-op, starts the backend and storefront, and runs `scripts/smoke-test.mjs`: catalog complete, prices set, third-tin promotion, free shipping, key pages render.
3. **Deploy** (only when 1 and 2 pass):
   - push to `staging` → staging stack, then the full smoke test against staging;
   - push to `main` → production stack, then a read-only smoke test against production.

   Coolify rebuilds the images, runs the one-shot **migrator** (database migrations and any new catalog release scripts), then restarts backend, worker and storefront. The job waits for Coolify and turns red if the build, a migration or the smoke test fails. Deploys never cancel each other.

Flow for a change: branch → PR into `staging` (tests run) → merge (deploys staging) → check staging → PR `staging` → `main` (deploys production).

GitHub secrets (Settings → Secrets and variables → Actions): `COOLIFY_URL`, `COOLIFY_TOKEN`, `COOLIFY_APP_UUID` (production), `STAGING_COOLIFY_APP_UUID`. Variables: `STAGING_PUBLISHABLE_KEY` and optionally `STAGING_BACKEND_URL` / `STAGING_STOREFRONT_URL`. One-time staging setup: [docs/staging.md](docs/staging.md).

### 7.3 Catalog changes ship as migrations
The product catalog is code: `apps/backend/src/scripts/guirui-catalog.ts`. It is loaded by release scripts in `apps/backend/src/migration-scripts/` (for example `release-2026-11-02-catalog-v2.ts`), which Medusa runs **once per database** during the deploy's migration step, on staging first and then production.

- Release scripts only add what is missing. Products that already exist are left as they are, so edits made in Medusa Admin survive. Products from older catalog versions are unpublished, never deleted, so past and open orders stay intact.
- To change the catalog in code, add a new script named `release-YYYY-MM-DD-<what>.ts`. Never edit one that has already run; it will not run again.
- Day-to-day changes (prices, stock, descriptions, photos) are best made in Medusa Admin.

---

## 8. Backup and Disaster Recovery

### Creating a Backup
```bash
# Local development backup:
./scripts/backup-db.sh dev

# Production backup over Tailscale:
./scripts/backup-db.sh prod-remote
```
Outputs compressed archive to `backups/dtc_[env]_[timestamp].sql.gz`.

### Restoring from Backup
```bash
./scripts/restore-db.sh backups/dtc_dev_20261021_164946.sql.gz dev
```

---

## 9. Further Documentation

- [Infrastructure & Discovery](docs/infrastructure.md): Empirical VPS specs, ports, and networks.
- [System Architecture](docs/architecture.md): Service interactions, CORS, and worker model.
- [Platform Operations](docs/operations.md): Health monitoring, rollout runbooks, and rollback guide.
- [Cloudflare Ingress & CDN](docs/cloudflare-ingress.md): DNS records, SSL Full (Strict), WAF, and caching rules.
- [Faire Interoperability](docs/faire-interoperability.md): Wholesale sync patterns and SKU mapping.
- [Brand Claims Policy](docs/brand-claims.md): Approved positioning, the organic switch and claims to avoid.
- [Selling Playbook](docs/selling-playbook.md): The 14-SKU catalog, bundles, promotions, Flight credit and Klaviyo events and flows.
