#!/usr/bin/env bash
# Tests for scripts/coolify-logs.sh. Uses a fake curl on PATH, so no network
# access is needed. Requires bash and jq.
#
# Usage: bash scripts/tests/coolify-logs.test.sh
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT_UNDER_TEST="${REPO_ROOT}/scripts/coolify-logs.sh"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

FAKE_BIN="${WORK}/bin"
mkdir -p "$FAKE_BIN"

# Fake curl. It picks the response by the request URL:
#   .../deployments/<uuid>   the deployment JSON in $FAKE_DEPLOYMENT_FILE
#   .../applications/<uuid>/logs   a fixed container log line
#   .../applications/<uuid>  a fixed resource status
cat > "${FAKE_BIN}/curl" <<'FAKE_CURL'
#!/usr/bin/env bash
url=""
for arg in "$@"; do
  case "$arg" in
    https://*) url="$arg" ;;
  esac
done

case "$url" in
  */deployments/*) cat "$FAKE_DEPLOYMENT_FILE" ;;
  */applications/*/logs*) printf '%s\n' '{"logs":"container line"}' ;;
  */applications/*) printf '%s\n' '{"status":"exited:unhealthy"}' ;;
  *) echo "fake curl: unexpected URL ${url}" >&2; exit 7 ;;
esac
FAKE_CURL

chmod +x "${FAKE_BIN}/curl"

DISK_FULL_MARKER="no space left on device"
ANNOTATION_TEXT="The Coolify host's disk is full"

# Builds a deployment response body from a JSON array of log entries.
# The Coolify API returns .logs as a JSON-encoded string, so the array is
# passed in as text and stored as a string field, as the real API does.
make_body() {
  jq -n --arg logs "$1" '{logs: $logs}'
}

# Disk-full log: the disk error sits near the top, far above the last 150
# visible lines, so detection has to scan the whole log.
DISK_FULL_LOGS="$(jq -n --arg marker "$DISK_FULL_MARKER" '
  [range(0; 300) | {
    type: "stdout",
    hidden: false,
    output: (if . == 10
      then "failed to extract layer: write /var/lib/containerd/x: " + $marker
      else "build line \(.)" end)
  }]')"

# Other failure: a build error with no disk message.
OTHER_LOGS="$(jq -n '
  [range(0; 20) | {type: "stdout", hidden: false, output: "build line \(.)"}]
  + [{type: "stderr", hidden: false, output: "npm ERR! code ELIFECYCLE"}]')"

DISK_FULL_FILE="${WORK}/deployment-disk-full.json"
OTHER_FILE="${WORK}/deployment-other.json"
make_body "$DISK_FULL_LOGS" > "$DISK_FULL_FILE"
make_body "$OTHER_LOGS" > "$OTHER_FILE"

PASSED=0
FAILED=0

# run_logs <name> <deployment json file> <expect annotation: yes|no> <expected output substring>
run_logs() {
  local name="$1" deployment_file="$2" expect_annotation="$3" expected_text="$4"

  local output exit_code
  output="$(
    PATH="${FAKE_BIN}:${PATH}" \
    FAKE_DEPLOYMENT_FILE="$deployment_file" \
    COOLIFY_URL="https://coolify.test" \
    COOLIFY_TOKEN="test-token" \
    bash "$SCRIPT_UNDER_TEST" "dep_test" "resource-uuid" 2>&1
  )"
  exit_code=$?

  local ok=1 reason=""
  if [ "$exit_code" -ne 0 ]; then
    ok=0; reason="exit ${exit_code}, expected 0"
  fi
  if ! grep -qF -- "$expected_text" <<< "$output"; then
    ok=0; reason="${reason}; missing text: ${expected_text}"
  fi
  local has_annotation=no
  if grep -qF -- "$ANNOTATION_TEXT" <<< "$output"; then
    has_annotation=yes
  fi
  if [ "$has_annotation" != "$expect_annotation" ]; then
    ok=0; reason="${reason}; disk annotation present=${has_annotation}, expected ${expect_annotation}"
  fi
  if [ "$expect_annotation" = "yes" ]; then
    local error_count
    error_count=$(grep -c '^::error::' <<< "$output")
    if [ "$error_count" -ne 1 ]; then
      ok=0; reason="${reason}; expected exactly one ::error:: line, found ${error_count}"
    fi
    if ! grep -qF -- 'docker builder prune -af' <<< "$output"; then
      ok=0; reason="${reason}; annotation lacks the prune hint"
    fi
  fi

  if [ "$ok" -eq 1 ]; then
    PASSED=$((PASSED + 1))
    echo "PASS: ${name}"
  else
    FAILED=$((FAILED + 1))
    echo "FAIL: ${name} (${reason})"
    sed 's/^/    | /' <<< "$output"
  fi
}

run_logs "disk-full deployment log emits one disk annotation and exits 0" \
  "$DISK_FULL_FILE" yes "build line 299"

run_logs "other deployment failure emits no disk annotation and exits 0" \
  "$OTHER_FILE" no "npm ERR! code ELIFECYCLE"

echo
echo "Passed: ${PASSED}  Failed: ${FAILED}"
if [ "$FAILED" -gt 0 ]; then
  exit 1
fi
