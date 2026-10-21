#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo " DTC Store - Local Development Setup"
echo "=================================================="

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

# 1. Environment files
if [ ! -f .env ]; then
  echo "==> Creating root .env from .env.example..."
  cp .env.example .env
fi

if [ ! -f apps/backend/.env ]; then
  echo "==> Creating apps/backend/.env from .env.example..."
  cp apps/backend/.env.example apps/backend/.env
fi

if [ ! -f apps/storefront/.env.local ]; then
  echo "==> Creating apps/storefront/.env.local from .env.example..."
  cp apps/storefront/.env.example apps/storefront/.env.local
fi

# 2. Check Docker
if ! docker info >/dev/null 2>&1; then
  echo "ERROR: Docker daemon is not running. Please start Docker and re-run."
  exit 1
fi

# 3. Start PostgreSQL and Redis
echo "==> Starting PostgreSQL and Redis containers..."
docker compose -f infra/docker-compose.dev.yml up -d

# 4. Wait for database readiness
echo "==> Waiting for PostgreSQL to become healthy..."
until docker exec dtc-dev-postgres pg_isready -U postgres -d dtc_store_dev >/dev/null 2>&1; do
  sleep 1
done
echo "==> PostgreSQL is ready!"

# 5. Run Migrations
echo "==> Running Medusa database migrations and initial seed..."
pnpm backend:migrate

# 6. Extract Publishable API Key
echo "==> Extracting Publishable API Key..."
API_KEY=$(docker exec dtc-dev-postgres psql -U postgres -d dtc_store_dev -t -A -c "SELECT token FROM api_key WHERE type='publishable' LIMIT 1;" || true)

if [ -n "$API_KEY" ]; then
  echo "==> Found Publishable API Key: $API_KEY"
  if grep -q "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=" apps/storefront/.env.local; then
    sed -i '' "s|^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*|NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$API_KEY|" apps/storefront/.env.local
    echo "==> Configured NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY in apps/storefront/.env.local"
  fi
fi

# 7. Create default admin if not existing
echo "==> Creating default admin account (admin@dtc-store.local / supersecret123)..."
pnpm backend:create-admin 2>/dev/null || echo "==> Admin user already exists or created."

echo "=================================================="
echo " Setup complete!"
echo " Start the stack:"
echo "   pnpm dev               # Starts both backend and storefront"
echo "   pnpm backend:dev       # Starts backend on http://localhost:9000 (Admin on /app)"
echo "   pnpm storefront:dev    # Starts storefront on http://localhost:8000"
echo "=================================================="
