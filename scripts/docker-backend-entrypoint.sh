#!/bin/sh
set -e

# Support copying public/admin from .medusa/server to apps/backend/public/admin if not present
if [ -d "/app/apps/backend/.medusa/server/public/admin" ] && [ ! -d "/app/apps/backend/public/admin" ]; then
  mkdir -p /app/apps/backend/public
  cp -r /app/apps/backend/.medusa/server/public/admin /app/apps/backend/public/admin 2>/dev/null || true
fi

case "$1" in
  migrate)
    echo "==> Running database migrations..."
    cd /app/apps/backend
    exec ./node_modules/.bin/medusa db:migrate
    ;;
  seed)
    echo "==> Seeding initial store data..."
    cd /app/apps/backend
    exec ./node_modules/.bin/medusa exec ./src/migration-scripts/initial-data-seed.ts
    ;;
  worker)
    echo "==> Starting Medusa in worker mode..."
    export MEDUSA_WORKER_MODE=worker
    cd /app/apps/backend
    exec ./node_modules/.bin/medusa start
    ;;
  server|start)
    echo "==> Starting Medusa API server (mode: ${MEDUSA_WORKER_MODE:-server})..."
    export MEDUSA_WORKER_MODE=${MEDUSA_WORKER_MODE:-server}
    cd /app/apps/backend
    exec ./node_modules/.bin/medusa start
    ;;
  *)
    exec "$@"
    ;;
esac
