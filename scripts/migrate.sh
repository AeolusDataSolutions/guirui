#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

TARGET="${1:-dev}"

echo "==> Running migrations for environment: $TARGET"

if [ "$TARGET" = "dev" ]; then
  pnpm --filter @dtc/backend exec medusa db:migrate
elif [ "$TARGET" = "prod" ]; then
  docker compose -f infra/docker-compose.prod.yml run --rm migrator
else
  echo "Usage: $0 [dev|prod]"
  exit 1
fi

echo "==> Migrations finished successfully."
