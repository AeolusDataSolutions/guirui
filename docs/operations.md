# Platform Operations, Maintenance & Disaster Recovery

## 1. Local Development Operations

### 1.1 First-Time Setup
```bash
# 1. Run the automated bootstrap script
./scripts/setup-local.sh

# 2. Start the development environment (backend + storefront)
pnpm dev
```

### 1.2 Accessing Local Services
- **Storefront**: [http://localhost:8000](http://localhost:8000)
- **Backend API**: [http://localhost:9000](http://localhost:9000)
- **Medusa Admin**: [http://localhost:9000/app](http://localhost:9000/app)
  - Default User: `admin@dtc-store.local`
  - Default Password: `supersecret123`
- **PostgreSQL**: `127.0.0.1:5434` (User: `postgres`, Password: `postgres`, DB: `dtc_store_dev`)
- **Redis**: `127.0.0.1:6380`

### 1.3 Stopping & Cleaning Development Stack
```bash
# Stop backend and storefront: Ctrl+C in terminal
# Stop PostgreSQL and Redis containers:
pnpm infra:down

# Reset development database completely:
docker volume rm dtc_dev_pg_data dtc_dev_redis_data
pnpm infra:up
pnpm backend:migrate
pnpm backend:create-admin
```

---

## 2. Production Deployment via Coolify

### 2.1 Deployment Model
- The application stack is deployed as a Docker Compose application managed by the existing Coolify instance on VPS `zhenghe`.
- **Target Host**: `100.108.164.107` (Tailscale) / `51.81.203.43` (Public).
- **Deployment Definition**: `infra/docker-compose.prod.yml`.

### 2.2 Prerequisites for Deployment
1. **Git Remote**: Push this repository to the remote Git hosting provider (e.g. GitHub/GitLab).
2. **Coolify Project**: Create an isolated project (e.g., `dtc-store-production`) inside Coolify at `http://100.108.164.107:8000`.
3. **Environment Secrets**: Configure the required production environment variables in Coolify's Environment settings.

### 2.3 Required Production Environment Variables
| Variable | Description | Example / Production Standard |
| :--- | :--- | :--- |
| `POSTGRES_PASSWORD` | Strong random password for PostgreSQL | `openssl rand -hex 24` |
| `JWT_SECRET` | Secret key for signing admin & customer JWTs | `openssl rand -hex 32` |
| `COOKIE_SECRET` | Secret key for HTTP cookie sessions | `openssl rand -hex 32` |
| `STOREFRONT_HOST` | Production storefront FQDN | `store.yourbrand.com` |
| `MEDUSA_BACKEND_HOST` | Production API FQDN | `api.yourbrand.com` |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | Storefront API endpoint | `https://api.yourbrand.com` |
| `NEXT_PUBLIC_BASE_URL` | Storefront canonical URL | `https://store.yourbrand.com` |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`| Store publishable key | `pk_...` |
| `STORE_CORS` | Allowed browser origins for Store API | `https://store.yourbrand.com` |
| `ADMIN_CORS` | Allowed browser origins for Admin Dashboard | `https://api.yourbrand.com,http://100.108.164.107:9000` |
| `AUTH_CORS` | Allowed browser origins for Authentication | `https://store.yourbrand.com,https://api.yourbrand.com` |
| `ORDER_LINK_SECRET` | Signs review and order-help links in post-purchase emails. Set separately for staging and production. Rotating it invalidates every link already emailed | `openssl rand -hex 32` (at least 32 characters) |
| `SHIPPING_CARRIER` | Optional. Builds tracking links when a shipping label has no tracking URL. One of `usps`, `ups`, `canada_post` | `usps` |

`ORDER_LINK_SECRET` must be set in each environment with its own value. If it
is missing, the review and help links are left out of emails and a warning is
logged. Links expire after 180 days.

### 2.4 Private photo storage (order help)

Customer photos from help requests are private. Where they are stored depends on
the `S3_*` variables:

- **With R2 (the `S3_*` variables set):** photos go to the bucket. Set
  `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FILE_URL`,
  `S3_ENDPOINT` and `S3_REGION` in staging and production.
- **Without R2:** photos are written to `apps/backend/private-uploads/` on the
  backend container's disk. They are lost on redeploy unless a volume is mounted
  at `apps/backend/private-uploads`. Set the R2 variables instead of relying on
  a volume.

Staff view photos only through the admin order widget.

### 2.5 Medusa config file

The CLI used to load `medusa-config.js` instead of `medusa-config.ts`. The stale
`medusa-config.js` has been removed, so the CLI now loads `medusa-config.ts`.
As a result Stripe capture and automatic payment methods now take effect. If
you see an old `medusa-config.js` in a container image or a local checkout,
delete it.

---

## 3. Database Backup & Disaster Recovery

### 3.1 Creating a Backup
Automated scripts are located in `scripts/`:

```bash
# Create local development database backup
./scripts/backup-db.sh dev

# Create remote production database backup over Tailscale
./scripts/backup-db.sh prod-remote
```
Backups are saved to `backups/dtc_[env]_[timestamp].sql.gz`.

### 3.2 Restoring from a Backup
The restore script requires explicit user confirmation before touching the database:

```bash
# Restore local development database
./scripts/restore-db.sh backups/dtc_dev_20261021_164946.sql.gz dev

# Restore remote production database on Zhenghe
./scripts/restore-db.sh backups/dtc_prod_20261021_120000.sql.gz prod-remote
```

---

## 4. Rollback Runbook

If a faulty release is deployed to production:

1. **Identify the previous working commit/image**:
   ```bash
   git log --oneline -n 5
   ```
2. **Revert in Coolify**:
   - In Coolify Dashboard (`http://100.108.164.107:8000`), navigate to the application deployment history.
   - Click **Redeploy** on the last known good deployment.
   - Alternatively, check out the target Git commit on the release branch and push to trigger Coolify's build.
3. **Database Schema Rollbacks**:
   - If migrations were destructive or incompatible with the previous code version, restore the pre-deployment database snapshot:
   ```bash
   ./scripts/restore-db.sh backups/dtc_prod_pre_deploy.sql.gz prod-remote
   ```
4. **Flush Cache**:
   - Clear Redis cache if stale workflow state persists:
   ```bash
   ssh root@100.108.164.107 "docker exec \$(docker ps --format '{{.Names}}' | grep -m1 '^redis-b11dh9g87394wdi4mgccf52r-') redis-cli FLUSHDB"
   ```

---

## 5. Health Monitoring & Verification

### 5.1 Service Health Endpoints
- **Storefront Health**: `GET /` (HTTP 200)
- **Backend API Health**: `GET /health` (HTTP 200)
- **Database Status**: `docker exec $(docker ps --format '{{.Names}}' | grep -m1 '^postgres-b11dh9g87394wdi4mgccf52r-') pg_isready -U postgres`
- **Redis Status**: `docker exec $(docker ps --format '{{.Names}}' | grep -m1 '^redis-b11dh9g87394wdi4mgccf52r-') redis-cli ping`

### 5.2 Container Resource Monitoring
To inspect real-time CPU and memory usage on Zhenghe without third-party agent overhead:
```bash
ssh root@100.108.164.107 "docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}'"
```
