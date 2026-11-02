#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

echo "==> Re-seeding the Guirui catalog (products, bundle kits, promotions)..."
pnpm --filter @dtc/backend run seed

echo "==> Seeding completed successfully."
