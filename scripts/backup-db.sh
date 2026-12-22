#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-dev}"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="$PROJECT_ROOT/backups"
TIMESTAMP="$(date +'%Y%m%d_%H%M%S')"

umask 077
mkdir -p "$BACKUP_DIR"
# Keep incomplete streams out of the archive list, even on failed SSH or pg_dump.
PARTIAL="$(mktemp "$BACKUP_DIR/.partial.XXXXXXXX")"
trap 'rm -f "$PARTIAL"' EXIT

if [ "$TARGET" = "dev" ]; then
  CONTAINER="dtc-dev-postgres"
  DB_USER="postgres"
  DB_NAME="dtc_store_dev"
  BACKUP_FILE="$BACKUP_DIR/dtc_dev_${TIMESTAMP}.sql.gz"

  echo "==> Backing up local development database ($DB_NAME)..."
  docker exec "$CONTAINER" pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$PARTIAL"

elif [ "$TARGET" = "prod-remote" ]; then
  REMOTE_HOST="root@100.108.164.107"
  PROD_UUID="b11dh9g87394wdi4mgccf52r"
  DB_USER="postgres"
  DB_NAME="dtc_store_prod"
  BACKUP_FILE="$BACKUP_DIR/dtc_prod_${TIMESTAMP}.sql.gz"

  echo "==> Resolving production database container on Zhenghe..."
  CONTAINER="$(ssh "$REMOTE_HOST" "docker ps --format '{{.Names}}' | grep -m1 '^postgres-${PROD_UUID}-'" || true)"
  if [ -z "$CONTAINER" ]; then
    echo "Error: Could not find postgres container for resource $PROD_UUID on $REMOTE_HOST" >&2
    exit 1
  fi

  echo "==> Backing up production database on Zhenghe ($DB_NAME via Tailscale from container $CONTAINER)..."
  # No -t: a TTY would turn LF into CRLF and corrupt the dump.
  ssh "$REMOTE_HOST" "set -o pipefail; docker exec $CONTAINER pg_dump -U $DB_USER $DB_NAME | gzip" > "$PARTIAL"

else
  echo "Usage: $0 [dev|prod-remote]"
  exit 1
fi

gzip -t "$PARTIAL"
# Publish atomically without replacing another backup made in the same second.
ln "$PARTIAL" "$BACKUP_FILE"
echo "==> Backup created: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
