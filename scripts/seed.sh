#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

echo "==> Seeding initial data..."
pnpm --filter @dtc/backend exec medusa exec ./src/migration-scripts/initial-data-seed.ts

echo "==> Seeding completed successfully."
