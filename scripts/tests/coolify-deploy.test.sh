#!/usr/bin/env bash
# Tests for scripts/coolify-deploy.sh. Uses a fake curl and a no-op sleep on PATH,
# so no network access or waiting is needed. Requires bash and jq.
#
# Usage: bash scripts/tests/coolify-deploy.test.sh
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT_UNDER_TEST="${REPO_ROOT}/scripts/coolify-deploy.sh"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

FAKE_BIN="${WORK}/bin"
mkdir -p "$FAKE_BIN"

# Fake curl. A POST is the trigger and always succeeds with a deployment id.
# A GET is a status poll and pops the next scripted response from $FAKE_CURL_QUEUE:
#   timeout            curl exits 28, as on --max-time expiry (-w still prints 000)
#   http:<code>:<body> a response with that HTTP status and body
#   status:<value>     HTTP 200 with {"status": "<value>"}
cat > "${FAKE_BIN}/curl" <<'FAKE_CURL'
#!/usr/bin/env bash
method=GET
wfmt=""
args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do
  case "${args[$i]}" in
    -X) method="${args[$((i + 1))]}" ;;
    -w) wfmt="${args[$((i + 1))]}" ;;
  esac
done

rc=0
if [ "$method" = "POST" ]; then
  body='{"deployments":[{"deployment_uuid":"dep_test"}]}'
  code=200
else
  line="$(head -n 1 "$FAKE_CURL_QUEUE")"
  tail -n +2 "$FAKE_CURL_QUEUE" > "$FAKE_CURL_QUEUE.tmp" && mv "$FAKE_CURL_QUEUE.tmp" "$FAKE_CURL_QUEUE"
  case "$line" in
    timeout)
      body=""
      code=000
      rc=28
      ;;
    http:*)
      rest="${line#http:}"
      code="${rest%%:*}"
      body="${rest#*:}"
      ;;
    status:*)
      body="{\"status\":\"${line#status:}\"}"
      code=200
      ;;
    progress:*)
      rest="${line#progress:}"
      body="{\"status\":\"${rest%%:*}\",\"updated_at\":\"${rest#*:}\"}"
      code=200
      ;;
    *)
      echo "fake curl: no scripted response left" >&2
      body=""
      code=000
      rc=7
      ;;
  esac
fi

printf '%s' "$body"
if [ -n "$wfmt" ]; then
  fmt="${wfmt//\\n/$'\n'}"
  printf '%s' "${fmt//%\{http_code\}/$code}"
fi
exit "$rc"
FAKE_CURL

# No-op sleep so the retry pauses cost nothing.
cat > "${FAKE_BIN}/sleep" <<'FAKE_SLEEP'
#!/usr/bin/env bash
exit 0
FAKE_SLEEP

chmod +x "${FAKE_BIN}/curl" "${FAKE_BIN}/sleep"

# The script calls coolify-logs.sh next to itself on failure. Run a copy in a
# temp directory with a stub logs script, so the real one never touches the fake curl.
RUN_DIR="${WORK}/run"
mkdir -p "${RUN_DIR}/scripts"
cp "$SCRIPT_UNDER_TEST" "${RUN_DIR}/scripts/coolify-deploy.sh"
cat > "${RUN_DIR}/scripts/coolify-logs.sh" <<'STUB_LOGS'
#!/usr/bin/env bash
echo "stub logs for $1"
STUB_LOGS
chmod +x "${RUN_DIR}/scripts/coolify-deploy.sh" "${RUN_DIR}/scripts/coolify-logs.sh"

PASSED=0
FAILED=0

# run_case <name> <expected exit code> <expected output substring or -> <queue lines...>
run_case() {
  local name="$1" expected_exit="$2" expected_text="$3"
  shift 3

  local queue="${WORK}/queue-${PASSED}-${FAILED}.txt"
  printf '%s\n' "$@" > "$queue"

  local output exit_code
  output="$(
    PATH="${FAKE_BIN}:${PATH}" \
    FAKE_CURL_QUEUE="$queue" \
    COOLIFY_URL="https://coolify.test" \
    COOLIFY_TOKEN="test-token" \
    GITHUB_OUTPUT="" \
    bash "${RUN_DIR}/scripts/coolify-deploy.sh" "resource-uuid" "test deployment" 2>&1
  )"
  exit_code=$?

  local ok=1
  if [ "$exit_code" -ne "$expected_exit" ]; then
    ok=0
  fi
  if [ "$expected_text" != "-" ] && ! grep -qF -- "$expected_text" <<< "$output"; then
    ok=0
  fi

  if [ "$ok" -eq 1 ]; then
    PASSED=$((PASSED + 1))
    echo "PASS: ${name}"
  else
    FAILED=$((FAILED + 1))
    echo "FAIL: ${name} (exit ${exit_code}, expected ${expected_exit}; expected text: ${expected_text})"
    sed 's/^/    | /' <<< "$output"
  fi
}

# Stall cases use a short STALL_POLLS. The status-only cases above carry no updated_at,
# so the stall check never applies to them.
export STALL_POLLS=3

run_case "one timeout then finished exits 0" 0 "finished." \
  "timeout" \
  "status:finished"

run_case "one 502 then finished exits 0" 0 "finished." \
  "http:502:<html>bad gateway</html>" \
  "status:finished"

run_case "three consecutive timeouts exit 1 with an error line" 1 "::error::" \
  "timeout" \
  "timeout" \
  "timeout" \
  "status:finished"

run_case "failure, success, failure, success, finished resets the counter and exits 0" 0 "finished." \
  "timeout" \
  "status:in_progress" \
  "http:503:unavailable" \
  "status:in_progress" \
  "status:finished"

run_case "failed deployment status exits 1 and prints the failure" 1 "ended with status failed" \
  "status:in_progress" \
  "status:failed"

run_case "in_progress with an unchanged updated_at exits 1 as stalled" 1 "treated as stalled" \
  "progress:in_progress:T1" \
  "progress:in_progress:T1" \
  "progress:in_progress:T1" \
  "progress:in_progress:T1" \
  "status:finished"

run_case "in_progress whose updated_at keeps moving does not count as stalled" 0 "finished." \
  "progress:in_progress:T1" \
  "progress:in_progress:T2" \
  "progress:in_progress:T3" \
  "progress:in_progress:T4" \
  "status:finished"

run_case "stall counter resets when updated_at moves again" 0 "finished." \
  "progress:in_progress:T1" \
  "progress:in_progress:T1" \
  "progress:in_progress:T2" \
  "progress:in_progress:T2" \
  "progress:in_progress:T2" \
  "status:finished"

run_case "a queued deployment with an unchanged updated_at is not treated as stalled" 0 "finished." \
  "progress:queued:T1" \
  "progress:queued:T1" \
  "progress:queued:T1" \
  "progress:queued:T1" \
  "status:finished"

echo
echo "Passed: ${PASSED}  Failed: ${FAILED}"
if [ "$FAILED" -gt 0 ]; then
  exit 1
fi
