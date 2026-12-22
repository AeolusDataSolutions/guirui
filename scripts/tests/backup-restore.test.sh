#!/usr/bin/env bash
# Offline regression checks. Never contact Docker or the production host.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/scripts" "$work/bin"
cp "$root"/scripts/{backup,restore}-db.sh "$work/scripts/"
cd "$work"
export PATH="$work/bin:$PATH"
export CALLS="$work/calls"
cat > bin/docker <<'FAKE'
#!/usr/bin/env bash
set -eu
echo "$*" >> "$CALLS"
case "$*" in
  *pg_dump*) echo 'SELECT 1;' ; exit "${DUMP_STATUS:-0}" ;;
  *psql*) cat >/dev/null ; exit "${SQL_STATUS:-0}" ;;
  *) exit 99 ;;
esac
FAKE
cat > bin/ssh <<'FAKE'
#!/usr/bin/env bash
set -eu
echo "$*" >> "$CALLS"
case "$*" in
  *'docker ps'*) echo postgres-test ;;
  *pg_dump*) echo 'SELECT 1;' | gzip ; exit "${DUMP_STATUS:-0}" ;;
  *psql*) cat >/dev/null ; exit "${SQL_STATUS:-0}" ;;
  *) exit 99 ;;
esac
FAKE
chmod +x bin/{docker,ssh}

for target in dev prod-remote; do
  if DUMP_STATUS=2 scripts/backup-db.sh "$target" >output; then exit 1; fi
  test -z "$(ls -A backups)"
  scripts/backup-db.sh "$target" >output
  archive="$(echo backups/*.sql.gz)"
  test "$(gzip -dc "$archive")" = "SELECT 1;"
  head -c 12 "$archive" > broken.gz
  : > "$CALLS"
  if scripts/restore-db.sh broken.gz "$target" <<<y >output 2>&1; then exit 1; fi
  test ! -s "$CALLS"
  if SQL_STATUS=3 scripts/restore-db.sh "$archive" "$target" <<<y >output; then exit 1; fi
  if grep -q 'completed successfully' output; then exit 1; fi
  grep -q 'psql -X --set=ON_ERROR_STOP=1 --single-transaction --file=-' "$CALLS"
  scripts/restore-db.sh "$archive" "$target" <<<y >output
  grep -q 'completed successfully' output
  rm "$archive"
  echo "$target passed"
done
