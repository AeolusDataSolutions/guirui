#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-}"
TARGET="${2:-dev}"

if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "Usage: $0 <path-to-backup.sql.gz> [dev|prod-remote]"
  echo "Error: Backup file '$BACKUP_FILE' not found."
  exit 1
fi

echo "=================================================="
echo " CAUTION: Database Restore Operation"
echo " File:   $BACKUP_FILE"
echo " Target: $TARGET"
echo "=================================================="
read -p "Are you sure you want to restore? Use a trusted dump and an empty database. (y/N): " -r CONFIRM
if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
  echo "Restore aborted by user."
  exit 0
fi

# Check the entire gzip stream before psql can receive any SQL.
gzip -t < "$BACKUP_FILE"
if [ "$TARGET" = "dev" ]; then
  CONTAINER="dtc-dev-postgres"
  DB_USER="postgres"
  DB_NAME="dtc_store_dev"

  echo "==> Restoring to local container $CONTAINER ($DB_NAME)..."
  gunzip -c < "$BACKUP_FILE" | docker exec -i "$CONTAINER" psql -X --set=ON_ERROR_STOP=1 --single-transaction --file=- -U "$DB_USER" -d "$DB_NAME"
  echo "==> Local restore completed successfully!"

elif [ "$TARGET" = "prod-remote" ]; then
  REMOTE_HOST="root@100.108.164.107"
  PROD_UUID="b11dh9g87394wdi4mgccf52r"
  DB_USER="postgres"
  DB_NAME="dtc_store_prod"

  echo "==> Resolving production database container on Zhenghe..."
  CONTAINER="$(ssh "$REMOTE_HOST" "docker ps --format '{{.Names}}' | grep -m1 '^postgres-${PROD_UUID}-'" || true)"
  if [ -z "$CONTAINER" ]; then
    echo "Error: Could not find postgres container for resource $PROD_UUID on $REMOTE_HOST" >&2
    exit 1
  fi

  echo "==> Restoring to production container $CONTAINER on Zhenghe..."
  gunzip -c < "$BACKUP_FILE" | ssh "$REMOTE_HOST" "docker exec -i $CONTAINER psql -X --set=ON_ERROR_STOP=1 --single-transaction --file=- -U $DB_USER -d $DB_NAME"
  echo "==> Remote production restore completed successfully!"

else
  echo "Invalid target '$TARGET'. Choose 'dev' or 'prod-remote'."
  exit 1
fi
