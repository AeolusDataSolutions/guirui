# System Architecture & Technical Specifications

## 1. Architectural Overview

The DTC platform is structured as an enterprise-grade, self-hosted headless e-commerce system optimized for high performance, zero vendor lock-in, and operational isolation.

```mermaid
flowchart TD
    subgraph Cloudflare["Edge Network (Cloudflare)"]
        CF_DNS["Cloudflare DNS (Proxied / SSL Full Strict)"]
        CF_CACHE["Cloudflare CDN (Static Asset Caching)"]
        CF_WAF["Cloudflare WAF & DDoS Protection"]
    end

    subgraph Host["Production VPS: Zhenghe (Ubuntu 24.04 LTS)"]
        subgraph Ingress["Ingress Layer"]
            Traefik["Traefik v3.6 (Coolify Proxy, Ports 80/443)"]
            TailnetCaddy["Caddy 2 (Tailscale Admin Proxy, Ports 9080/9443)"]
        end

        subgraph DockerNet["Isolated Network (dtc-prod-net)"]
            Storefront["Next.js 15 Storefront (:8000)\nNon-root (nextjs:1001)\nTurbopack / Standalone"]
            Backend["Medusa v2 API Server (:9000)\nWorker Mode: Server\nNon-root (medusa:1001)"]
            Worker["Medusa v2 Worker\nWorker Mode: Worker\nJob Queue & Workflows"]
            PostgreSQL[("PostgreSQL 16\nDedicated Volume: dtc_prod_postgres_data\nInternal Port 5432")]
            Redis[("Redis 7 (AOF enabled)\nDedicated Volume: dtc_prod_redis_data\nInternal Port 6379")]
            Migrator["One-Shot Migrator Container\nRuns on Deploy Before Server Starts"]
        end
    end

    subgraph External["External Services"]
        R2[("Cloudflare R2 / S3\nProduct Images & Uploads")]
        Stripe["Stripe API (Test/Live Mode)\nPayment Processing"]
    end

    CF_DNS --> Traefik
    Traefik --> Storefront
    Traefik --> Backend
    Storefront -- "Internal HTTP / SSR" --> Backend
    Backend --> PostgreSQL
    Backend --> Redis
    Worker --> PostgreSQL
    Worker --> Redis
    Backend --> R2
    Backend --> Stripe
    Migrator --> PostgreSQL
    TailnetCaddy -. "Tailscale Private Channel" .-> Backend
```

---

## 2. Component Design & Roles

### 2.1 Next.js 15 Storefront (`@dtc/storefront`)
- **Technology**: Next.js 15.5, React 19, TypeScript, Tailwind CSS, Medusa JS SDK.
- **Execution Mode**: `output: 'standalone'` in multi-stage Docker container.
- **Runtime User**: `nextjs:nodejs` (UID 1001).
- **Core Capabilities**:
  - Fully responsive, mobile-first product grid and faceted search.
  - Category, collection, and product detail pages (`/[countryCode]/products/[handle]`).
  - Cart drawer and dedicated cart page (`/[countryCode]/cart`).
  - Seamless guest and authenticated checkout flows (`/[countryCode]/checkout`).
  - Customer account management (`/[countryCode]/account`).
  - Multi-region and multi-currency support (e.g., EUR, USD, CAD).

### 2.2 Medusa v2 Backend (`@dtc/backend`)
- **Technology**: Medusa v2.21, TypeScript, Express, Awilix DI container.
- **Process Modes**:
  - **API Server** (`MEDUSA_WORKER_MODE=server`): Handles HTTP requests, GraphQL queries, Store API, and Medusa Admin dashboard on `:9000`.
  - **Background Worker** (`MEDUSA_WORKER_MODE=worker`): Listens on Redis queues to process background jobs, inventory adjustments, and order workflows asynchronously without blocking HTTP threads.
  - **One-Shot Migrator**: Pre-deployment container running `medusa db:migrate` before backend servers launch, eliminating database migration race conditions.
- **Runtime User**: `medusa:nodejs` (UID 1001).

### 2.3 Persistence & Workflow Layer
- **PostgreSQL 16**: Primary relational storage for products, orders, customers, regions, shipping options, and API keys. Bound strictly to internal Docker network `dtc-prod-net`.
- **Redis 7 (Alpine)**: Backs Medusa's Event Bus (`@medusajs/medusa/event-bus-redis`) and Workflow Engine (`@medusajs/medusa/workflow-engine-redis`). Configured with Append-Only File (`--appendonly yes`) for durability.

---

## 3. Storage Architecture

- **Development Fallback**: Local directory storage in `.medusa/server/public/uploads` for offline local prototyping.
- **Production Standard**: S3-compatible object storage via Cloudflare R2 or AWS S3 (`@medusajs/file-s3` provider).
- **Security & Durability**: Container filesystems are ephemeral. Product images, uploaded documents, and digital assets must never reside exclusively within container storage.

---

## 4. Ingress, Security, and Edge Strategy

### 4.1 Routing & Reverse Proxy
- Public traffic lands on Cloudflare and is proxied to Zhenghe's IPv4 (`51.81.203.43`).
- Traefik v3.6 (`coolify-proxy`) routes requests matching the configured storefront and backend domain labels.
- State-altering endpoints (`/store/carts/*`, `/store/orders/*`, `/auth/*`, `/admin/*`) must always bypass CDN cache.

### 4.2 Caching Matrix
| Asset Category | Cache-Control | Edge Strategy |
| :--- | :--- | :--- |
| **Next.js Static Chunks** (`/_next/static/*`) | `public, max-age=31536000, immutable` | Aggressive CDN cache |
| **Product Media** (`/uploads/*` or R2) | `public, max-age=2592000` | CDN cache |
| **Storefront HTML** (`/[countryCode]/*`) | `private, no-cache, no-store` | Dynamic SSR / ISR |
| **Store API Products** (`/store/products`) | `public, max-age=60, s-maxage=300` | Micro-cached with cache-tag invalidation |
| **Cart & Checkout** (`/store/carts/*`) | `private, no-store, no-cache` | **Never cached** |
| **Admin & Auth** (`/app`, `/auth/*`, `/admin/*`) | `private, no-store, no-cache` | **Never cached** |

### 4.3 Medusa Admin Protection
- For production, access to `/app` (Medusa Admin) can be restricted to Tailscale tailnet users (`100.108.164.107`) via Coolify proxy middleware or Cloudflare Access zero-trust policies.
