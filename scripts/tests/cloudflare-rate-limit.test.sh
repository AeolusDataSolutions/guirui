#!/usr/bin/env bash
# Tests for infra/cloudflare/rate-limit-cart-api.sh. Uses a fake curl on PATH that
# serves scripted responses and records every request, so no network access and
# no real credentials are needed. Requires bash and jq.
#
# The script passes the auth headers to curl through a config on stdin
# (`curl -K -`), not on the command line. The fake curl captures that stdin and
# the full argv separately, so the tests can assert the token reaches curl but
# is never on its command line, in the script output or in a backup file.
#
# Usage: bash scripts/tests/cloudflare-rate-limit.test.sh
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT="${REPO_ROOT}/infra/cloudflare/rate-limit-cart-api.sh"

FAKE_TOKEN="test-token-NOT-A-SECRET"
FAKE_KEY="test-global-key-NOT-A-SECRET"
FAKE_EMAIL="ops@example.test"
DEFAULT_URL="https://api.cloudflare.com/client/v4/zones/28443bd9f7f30893136817ba3214bf30/rulesets/phases/http_ratelimit/entrypoint"

if ! command -v jq >/dev/null 2>&1; then
  echo "jq is required to run these tests" >&2
  exit 2
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

FAKE_BIN="${WORK}/bin"
mkdir -p "$FAKE_BIN"

# Fake curl. Parses -X, -w, -o, -d/--data/--data-binary, -K and the URL. Every
# call appends to three logs:
#   $FAKE_CURL_LOG       METHOD<TAB>URL<TAB>BODY
#   $FAKE_CURL_ARGV_LOG  the full argument list, one argument per line
#   $FAKE_CURL_AUTH_LOG  whatever was read from stdin for `-K -`
# Each call pops the next scripted response from $FAKE_CURL_QUEUE:
#   timeout            curl exits 28 and -w prints 000 (network failure)
#   http:<code>:<body> a response with that HTTP status and body (single line)
cat > "${FAKE_BIN}/curl" <<'FAKE_CURL'
#!/usr/bin/env bash
method=GET
wfmt=""
outfile=""
data=""
conf=""
url=""
args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do
  case "${args[$i]}" in
    -X) method="${args[$((i + 1))]}" ;;
    -w) wfmt="${args[$((i + 1))]}" ;;
    -o) outfile="${args[$((i + 1))]}" ;;
    -d|--data|--data-binary) data="${args[$((i + 1))]}" ;;
    -K|--config) conf="${args[$((i + 1))]}" ;;
    https://*) url="${args[$i]}" ;;
  esac
done

printf '%s\n' "$@" >> "$FAKE_CURL_ARGV_LOG"
printf '%s\n' "--- end of call ---" >> "$FAKE_CURL_ARGV_LOG"
if [ "$conf" = "-" ]; then
  cat >> "$FAKE_CURL_AUTH_LOG"
fi
printf '%s\t%s\t%s\n' "$method" "$url" "$data" >> "$FAKE_CURL_LOG"

line="$(head -n 1 "$FAKE_CURL_QUEUE")"
tail -n +2 "$FAKE_CURL_QUEUE" > "$FAKE_CURL_QUEUE.tmp" && mv "$FAKE_CURL_QUEUE.tmp" "$FAKE_CURL_QUEUE"

rc=0
case "$line" in
  timeout)
    body=""
    code=000
    rc=28
    echo "curl: (28) Operation timed out" >&2
    ;;
  http:*)
    rest="${line#http:}"
    code="${rest%%:*}"
    body="${rest#*:}"
    ;;
  *)
    echo "fake curl: no scripted response left" >&2
    body=""
    code=000
    rc=7
    ;;
esac

if [ -n "$outfile" ]; then
  printf '%s' "$body" > "$outfile"
else
  printf '%s' "$body"
fi
case "$wfmt" in
  *'%{http_code}'*) printf '%s' "$code" ;;
esac
exit "$rc"
FAKE_CURL
chmod +x "${FAKE_BIN}/curl"

PASSED=0
FAILED=0
CASE_NO=0

CASE_DIR=""
QUEUE=""
REQ_LOG=""
ARGV_LOG=""
AUTH_LOG=""
BACKUP_DIR=""
CASE_ERRORS=""
OUT=""
STDOUT=""
STDERR=""
RC=0

# --- Scripted responses ------------------------------------------------------

entry_body() {
  jq -cn --argjson rules "$1" '{
    result: {id: "ruleset-id", name: "default", kind: "zone", phase: "http_ratelimit", version: "2", rules: $rules},
    success: true, errors: [], messages: []
  }'
}

# Queue line: 200 with the given rules array.
q_ok() { printf 'http:200:%s' "$(entry_body "$1")"; }
q_404() {
  printf 'http:404:%s' '{"success":false,"errors":[{"code":10003,"message":"could not find entrypoint ruleset"}],"messages":[],"result":null}'
}

OUR_BODY="$(bash "$SCRIPT" --print | jq -c .)"
OUR_RULE="$(jq -c '.rules[0]' <<< "$OUR_BODY")"
# The rule as Cloudflare returns it: ours plus server-side fields.
OUR_RULE_CF="$(jq -c '. + {id: "a1b2c3", version: "1", last_updated: "2026-11-25T00:00:00.000000Z"}' <<< "$OUR_RULE")"
OUR_RULES_CF="[${OUR_RULE_CF}]"
DIFFERENT_RULES_CF="$(jq -c '[.[0] | .ratelimit.requests_per_period = 99]' <<< "$OUR_RULES_CF")"
FOREIGN_RULE='{"id":"f00","ref":"someone-else","description":"Somebody else rule","expression":"true","action":"block","enabled":true}'
NOREF_RULE='{"id":"f01","description":"Manual rule without ref","expression":"true","action":"log","enabled":true}'

# --- Case helpers ------------------------------------------------------------

# new_case [queue lines...]
new_case() {
  CASE_NO=$((CASE_NO + 1))
  CASE_DIR="${WORK}/case-${CASE_NO}"
  mkdir -p "$CASE_DIR"
  QUEUE="${CASE_DIR}/queue"
  REQ_LOG="${CASE_DIR}/requests.log"
  ARGV_LOG="${CASE_DIR}/argv.log"
  AUTH_LOG="${CASE_DIR}/auth.log"
  BACKUP_DIR="${CASE_DIR}/backups"
  : > "$QUEUE"
  : > "$REQ_LOG"
  : > "$ARGV_LOG"
  : > "$AUTH_LOG"
  CASE_ERRORS=""
  OUT=""
  STDOUT=""
  STDERR=""
  RC=0
  if [ "$#" -gt 0 ]; then
    printf '%s\n' "$@" > "$QUEUE"
  fi
}

# run_script [VAR=value ...] [script args ...]
# Runs with a clean credential/config environment; leading VAR=value arguments
# are added to it. Backups go to the case directory, never into the repo.
run_script() {
  local envs=()
  while [ "$#" -gt 0 ]; do
    case "$1" in
      [A-Z]*=*)
        envs+=("$1")
        shift
        ;;
      *) break ;;
    esac
  done

  env -u CF_API_TOKEN -u CLOUDFLARE_API_KEY -u CLOUDFLARE_EMAIL -u CF_ZONE_ID \
    -u RL_PERIOD -u RL_REQUESTS -u RL_TIMEOUT \
    PATH="${FAKE_BIN}:${PATH}" \
    FAKE_CURL_QUEUE="$QUEUE" \
    FAKE_CURL_LOG="$REQ_LOG" \
    FAKE_CURL_ARGV_LOG="$ARGV_LOG" \
    FAKE_CURL_AUTH_LOG="$AUTH_LOG" \
    CF_BACKUP_DIR="$BACKUP_DIR" \
    ${envs[@]+"${envs[@]}"} \
    bash "$SCRIPT" "$@" > "${CASE_DIR}/stdout" 2> "${CASE_DIR}/stderr"
  RC=$?
  STDOUT="$(cat "${CASE_DIR}/stdout")"
  STDERR="$(cat "${CASE_DIR}/stderr")"
  OUT="${STDOUT}"$'\n'"${STDERR}"
}

# Same as run_script, authenticated with the fake bearer token.
run_authed() {
  run_script CF_API_TOKEN="$FAKE_TOKEN" "$@"
}

fail() {
  CASE_ERRORS="${CASE_ERRORS}${1}"$'\n'
}

req_count() {
  wc -l < "$REQ_LOG" | tr -d ' '
}

method_count() {
  awk -F'\t' -v m="$1" '$1 == m { n++ } END { print n + 0 }' "$REQ_LOG"
}

put_body() {
  awk -F'\t' '$1 == "PUT" { print $3 }' "$REQ_LOG" | head -n 1
}

request_sequence() {
  awk -F'\t' '{ printf "%s%s", sep, $1; sep = " " } END { printf "\n" }' "$REQ_LOG"
}

# --- Assertions (each records a failure; none aborts the case) ---------------

expect_rc() {
  [ "$RC" -eq "$1" ] || fail "exit code ${RC}, expected ${1}"
}

expect_rc_nonzero() {
  [ "$RC" -ne 0 ] || fail "exit code 0, expected non-zero"
}

expect_out() {
  grep -qF -- "$1" <<< "$OUT" || fail "output does not contain: $1"
}

expect_not_out() {
  if grep -qF -- "$1" <<< "$OUT"; then fail "output unexpectedly contains: $1"; fi
}

expect_reqs() {
  local n
  n="$(req_count)"
  [ "$n" -eq "$1" ] || fail "${n} curl call(s), expected ${1} (sequence: $(request_sequence))"
}

expect_method_count() {
  local n
  n="$(method_count "$1")"
  [ "$n" -eq "$2" ] || fail "${n} ${1} request(s), expected ${2}"
}

expect_sequence() {
  local got
  got="$(request_sequence)"
  [ "$got" = "$1" ] || fail "request sequence '${got}', expected '${1}'"
}

# expect_jq <description> <json> <jq filter that must be true>
expect_jq() {
  jq -e "$3" <<< "$2" > /dev/null 2>&1 || fail "$1"
}

expect_eq() {
  [ "$2" = "$3" ] || fail "$1: got '$2', expected '$3'"
}

expect_one_backup() {
  local n
  n="$(find "$BACKUP_DIR" -type f 2> /dev/null | wc -l | tr -d ' ')"
  [ "$n" -eq 1 ] || fail "${n} backup file(s), expected 1"
}

# Invariants that hold for every case: credentials never leak, backups are 0600.
check_invariants() {
  local secret f mode
  for secret in "$FAKE_TOKEN" "$FAKE_KEY"; do
    if grep -qF -- "$secret" <<< "$OUT"; then fail "credential leaked into script output"; fi
    if grep -qF -- "$secret" "$ARGV_LOG"; then fail "credential found on the curl command line"; fi
    if [ -d "$BACKUP_DIR" ] && grep -rqF -- "$secret" "$BACKUP_DIR"; then fail "credential found in a backup file"; fi
  done
  if [ -d "$BACKUP_DIR" ]; then
    for f in "$BACKUP_DIR"/*; do
      [ -e "$f" ] || continue
      mode="$(ls -l "$f" | cut -c1-10)"
      [ "$mode" = "-rw-------" ] || fail "backup $(basename "$f") has mode ${mode}, expected -rw-------"
    done
  fi
}

end_case() {
  local name="$1"
  check_invariants
  if [ -z "$CASE_ERRORS" ]; then
    PASSED=$((PASSED + 1))
    echo "PASS: ${name}"
  else
    FAILED=$((FAILED + 1))
    echo "FAIL: ${name}"
    printf '%s' "$CASE_ERRORS" | sed 's/^/    - /'
    echo "    output:"
    sed 's/^/    | /' <<< "$OUT"
  fi
}

# --- 1. --print ---------------------------------------------------------------

new_case
run_script --print
expect_rc 0
expect_reqs 0
expect_jq "stdout is not a JSON document" "$STDOUT" '.'
expect_jq "not exactly one rule" "$STDOUT" '(.rules | length) == 1'
expect_jq "ref" "$STDOUT" '.rules[0].ref == "guirui-cart-api-ratelimit"'
expect_jq "action" "$STDOUT" '.rules[0].action == "block"'
expect_jq "enabled" "$STDOUT" '.rules[0].enabled == true'
expect_jq "characteristics" "$STDOUT" '.rules[0].ratelimit.characteristics == ["cf.colo.id","ip.src"]'
expect_jq "period" "$STDOUT" '.rules[0].ratelimit.period == 10'
expect_jq "requests_per_period" "$STDOUT" '.rules[0].ratelimit.requests_per_period == 20'
expect_jq "mitigation_timeout" "$STDOUT" '.rules[0].ratelimit.mitigation_timeout == 10'
expect_jq "expression" "$STDOUT" '.rules[0].expression == "starts_with(http.request.uri.path, \"/store/carts\") or starts_with(http.request.uri.path, \"/store/payment-collections\")"'
expect_jq "expression lacks /store/carts or /store/payment-collections" "$STDOUT" \
  '.rules[0].expression | contains("/store/carts") and contains("/store/payment-collections")'
expect_jq "expression matches /hooks, /admin, /app or /auth" "$STDOUT" \
  '.rules[0].expression | (contains("/hooks") or contains("/admin") or contains("/app") or contains("/auth")) | not'
expect_jq "action_parameters / requests_to_origin present" "$STDOUT" \
  '(.rules[0] | has("action_parameters") | not) and (.rules[0].ratelimit | has("requests_to_origin") | not)'
[ ! -e "$BACKUP_DIR" ] || fail "--print created a backup directory"
end_case "1. --print emits the exact rule, needs no credentials, makes no curl calls"

# --- 2. --print with RL_* overrides and rejects ---------------------------------

new_case
run_script RL_REQUESTS=50 RL_PERIOD=60 RL_TIMEOUT=600 --print
expect_rc 0
expect_jq "requests_per_period not 50" "$STDOUT" '.rules[0].ratelimit.requests_per_period == 50'
expect_jq "period not 60" "$STDOUT" '.rules[0].ratelimit.period == 60'
expect_jq "mitigation_timeout not 600" "$STDOUT" '.rules[0].ratelimit.mitigation_timeout == 600'
run_script RL_REQUESTS=007 --print
expect_rc 0
expect_jq "leading zeros not normalized to 7" "$STDOUT" '.rules[0].ratelimit.requests_per_period == 7'
for bad in abc 0 -5 1.5; do
  run_script RL_REQUESTS="$bad" --print
  expect_rc_nonzero
  expect_out "RL_REQUESTS"
  [ -z "$STDOUT" ] || fail "RL_REQUESTS=${bad} still printed output"
done
run_script RL_PERIOD=abc --print
expect_rc_nonzero
expect_out "RL_PERIOD"
run_script RL_TIMEOUT=0 --print
expect_rc_nonzero
expect_out "RL_TIMEOUT"
expect_reqs 0
end_case "2. --print honors RL_* overrides and rejects abc, 0, -5 (and other non-positive-integers)"

# --- 3. No credentials ----------------------------------------------------------

new_case
run_script
expect_rc 1
expect_out "No Cloudflare credentials"
expect_reqs 0
run_script CLOUDFLARE_API_KEY="$FAKE_KEY"
expect_rc 1
expect_out "No Cloudflare credentials"
expect_reqs 0
end_case "3. default mode without credentials exits 1 with a clear message and no curl calls"

# --- 4. Dry run, no entrypoint yet ------------------------------------------------

new_case "$(q_404)"
run_authed
expect_rc 0
expect_out "would create"
expect_out "guirui-cart-api-ratelimit"
expect_out "Nothing was changed"
expect_sequence "GET"
expect_method_count PUT 0
expect_eq "GET url" "$(awk -F'\t' '{ print $2 }' "$REQ_LOG")" "$DEFAULT_URL"
expect_one_backup
expect_jq "backup is not the expected JSON" "$(cat "$BACKUP_DIR"/*.json)" '.http_status == 404 and .phase == "http_ratelimit"'
grep -qF "Authorization: Bearer ${FAKE_TOKEN}" "$AUTH_LOG" || fail "bearer header did not reach curl via the stdin config"
end_case "4. dry run with GET 404: would create, no PUT, backup saved with mode 600, token only via stdin config"

# --- 5. Dry run, rule already in place --------------------------------------------

new_case "$(q_ok "$OUR_RULES_CF")"
run_authed
expect_rc 0
expect_out "already in place"
expect_out "--apply would change nothing"
expect_method_count PUT 0
expect_one_backup
end_case "5. dry run with an identical rule: already in place, exit 0, no PUT"

# --- 5b. Dry run, rule differs ----------------------------------------------------

new_case "$(q_ok "$DIFFERENT_RULES_CF")"
run_authed
expect_rc 0
expect_out "would update"
expect_out "requests_per_period = 99"
expect_method_count PUT 0
end_case "5b. dry run with a differing rule: would update, shows the difference, no PUT"

# --- 6. --apply, create ------------------------------------------------------------

new_case "$(q_404)" "$(q_ok "$OUR_RULES_CF")" "$(q_ok "$OUR_RULES_CF")"
run_authed --apply
expect_rc 0
expect_sequence "GET PUT GET"
expect_method_count PUT 1
expect_eq "PUT url" "$(awk -F'\t' '$1 == "PUT" { print $2 }' "$REQ_LOG")" "$DEFAULT_URL"
expect_eq "PUT body differs from --print" "$(put_body | jq -S -c .)" "$(jq -S -c . <<< "$OUR_BODY")"
expect_jq "PUT body is not {rules:[rule]}" "$(put_body)" '(.rules | length) == 1 and (keys == ["rules"])'
for field in "rule ref guirui-cart-api-ratelimit present" expression action enabled characteristics period requests_per_period mitigation_timeout; do
  expect_out "PASS  ${field}"
done
expect_not_out "FAIL"
expect_one_backup
end_case "6. --apply on GET 404: one PUT with {rules:[rule]} identical to --print, verify PASS lines"

# --- 6b. --apply, update ----------------------------------------------------------

new_case "$(q_ok "$DIFFERENT_RULES_CF")" "$(q_ok "$OUR_RULES_CF")" "$(q_ok "$OUR_RULES_CF")"
run_authed --apply
expect_rc 0
expect_sequence "GET PUT GET"
expect_eq "PUT body differs from --print" "$(put_body | jq -S -c .)" "$(jq -S -c . <<< "$OUR_BODY")"
expect_not_out "FAIL"
end_case "6b. --apply on a differing rule updates it and verifies"

# --- 6c. --apply, already identical -------------------------------------------------

new_case "$(q_ok "$OUR_RULES_CF")"
run_authed --apply
expect_rc 0
expect_sequence "GET"
expect_out "already in place"
expect_out "PASS  period"
end_case "6c. --apply on an identical rule makes no PUT and reports already in place"

# --- 6d. --apply with RL_* overrides ------------------------------------------------

OVERRIDE_RULES_CF="$(jq -c '[.[0] | .ratelimit.requests_per_period = 50 | .ratelimit.period = 60 | .ratelimit.mitigation_timeout = 600]' <<< "$OUR_RULES_CF")"
new_case "$(q_404)" "$(q_ok "$OVERRIDE_RULES_CF")" "$(q_ok "$OVERRIDE_RULES_CF")"
run_authed RL_REQUESTS=50 RL_PERIOD=60 RL_TIMEOUT=600 --apply
expect_rc 0
expect_sequence "GET PUT GET"
expect_jq "PUT body ignored RL_* overrides" "$(put_body)" \
  '.rules[0].ratelimit.requests_per_period == 50 and .rules[0].ratelimit.period == 60 and .rules[0].ratelimit.mitigation_timeout == 600'
expect_out "PASS  requests_per_period = 50"
expect_not_out "FAIL"
end_case "6d. --apply sends the RL_* overrides and verifies against them"

# --- 7. --apply, verification fails -----------------------------------------------

new_case "$(q_404)" "$(q_ok "$OUR_RULES_CF")" "$(q_ok "$DIFFERENT_RULES_CF")"
run_authed --apply
expect_rc 1
expect_out "FAIL  requests_per_period = 99 (expected 20)"
expect_out "PASS  period"
expect_method_count PUT 1
end_case "7. --apply where the read-back differs exits 1 with a FAIL line"

# --- 7b. --apply, rule missing on read-back ----------------------------------------

new_case "$(q_404)" "$(q_ok "$OUR_RULES_CF")" "$(q_ok '[]')"
run_authed --apply
expect_rc 1
expect_out "FAIL  rule ref guirui-cart-api-ratelimit present"
end_case "7b. --apply where the rule is missing on read-back exits 1"

# --- 8. Foreign rules --------------------------------------------------------------

new_case "$(q_ok "[${FOREIGN_RULE}]")"
run_authed
expect_rc 1
expect_out "someone-else"
expect_out "Somebody else rule"
expect_out "Nothing was changed"
expect_method_count PUT 0
end_case "8a. foreign rule, dry run: refuses with exit 1 and names the rule"

new_case "$(q_ok "[${FOREIGN_RULE}]")"
run_authed --apply
expect_rc 1
expect_out "someone-else"
expect_out "will not overwrite"
expect_sequence "GET"
end_case "8b. foreign rule, --apply: refuses, no PUT"

new_case "$(q_ok "[${OUR_RULE_CF},${FOREIGN_RULE}]")"
run_authed --apply
expect_rc 1
expect_out "someone-else"
expect_sequence "GET"
end_case "8c. our rule plus a foreign rule, --apply: refuses, no PUT"

new_case "$(q_ok "[${NOREF_RULE}]")"
run_authed --apply
expect_rc 1
expect_out "Manual rule without ref"
expect_out "(none)"
expect_sequence "GET"
end_case "8d. a foreign rule with no ref is also refused"

new_case "$(q_ok "[${OUR_RULE_CF},${FOREIGN_RULE}]")"
run_authed --remove --apply
expect_rc 1
expect_out "someone-else"
expect_sequence "GET"
end_case "8e. --remove --apply with a foreign rule present: refuses, no PUT"

# --- 9. 403 ------------------------------------------------------------------------

new_case 'http:403:{"success":false,"errors":[{"code":9109,"message":"Unauthorized to access requested resource"}]}'
run_authed --apply
expect_rc 1
expect_out "403"
expect_out "WAF"
expect_out "does not attempt to bypass permissions"
expect_out "Nothing was changed"
expect_method_count PUT 0
end_case "9. 403 on GET exits 1 with WAF permission help and no PUT"

# --- 10. --remove ------------------------------------------------------------------

new_case "$(q_ok "$OUR_RULES_CF")"
run_authed --remove
expect_rc 0
expect_out "would remove"
expect_out "Nothing was changed"
expect_sequence "GET"
end_case "10a. --remove dry run shows intent, no PUT"

new_case "$(q_ok "$OUR_RULES_CF")" "$(q_ok '[]')" "$(q_ok '[]')"
run_authed --remove --apply
expect_rc 0
expect_sequence "GET PUT GET"
expect_eq "PUT body" "$(put_body)" '{"rules":[]}'
expect_out "PASS  rule ref guirui-cart-api-ratelimit removed"
end_case "10b. --remove --apply PUTs {rules:[]} and verifies the rule is gone"

new_case "$(q_ok "$OUR_RULES_CF")" "$(q_ok '[]')" "$(q_ok "$OUR_RULES_CF")"
run_authed --remove --apply
expect_rc 1
expect_out "FAIL  rule ref guirui-cart-api-ratelimit still present"
end_case "10c. --remove --apply exits 1 if the rule is still there on read-back"

new_case "$(q_404)"
run_authed --remove --apply
expect_rc 0
expect_out "nothing to remove"
expect_sequence "GET"
end_case "10d. --remove with no entrypoint (404): nothing to remove, exit 0, no PUT"

new_case "$(q_ok "[${FOREIGN_RULE}]")"
run_authed --remove --apply
expect_rc 0
expect_out "nothing to remove"
expect_sequence "GET"
end_case "10e. --remove when only foreign rules exist: nothing to remove, exit 0, no PUT"

# --- 11. Bad arguments --------------------------------------------------------------

new_case
run_authed --bogus
expect_rc_nonzero
expect_out "unknown argument"
expect_reqs 0
run_authed --zone
expect_rc_nonzero
expect_out "--zone requires a value"
run_authed --print --apply
expect_rc_nonzero
run_authed --print --remove
expect_rc_nonzero
run_authed --zone "a/b"
expect_rc_nonzero
expect_out "invalid zone id"
expect_reqs 0
end_case "11. unknown flag, missing --zone value, conflicting modes and bad zone id exit non-zero without curl calls"

# --- 12. PUT rejected ---------------------------------------------------------------

new_case "$(q_404)" 'http:400:{"success":false,"errors":[{"code":20217,"message":"ratelimit rule not allowed on this plan"}]}'
run_authed --apply
expect_rc 1
expect_out "HTTP 400"
expect_out "ratelimit rule not allowed on this plan"
expect_sequence "GET PUT"
end_case "12. --apply with PUT 400 exits 1 and shows the Cloudflare error body"

# --- 13. Other failures --------------------------------------------------------------

new_case 'http:500:{"success":false,"errors":[{"code":1000,"message":"internal glitch"}]}'
run_authed
expect_rc 1
expect_out "HTTP 500"
expect_out "internal glitch"
end_case "13a. non-200/404 on GET exits 1 and shows the body"

new_case "timeout"
run_authed
expect_rc 1
expect_out "could not reach the Cloudflare API"
expect_method_count PUT 0
end_case "13b. network failure (curl exit 28, code 000) exits 1"

new_case "$(q_404)" "timeout"
run_authed --apply
expect_rc 1
expect_out "could not reach the Cloudflare API"
expect_out "may or may not have been applied"
end_case "13c. network failure on the PUT warns that the change may or may not have applied"

new_case 'http:200:<html>not json</html>'
run_authed
expect_rc 1
expect_out "unexpected response"
end_case "13d. a 200 with a non-JSON body exits 1"

# --- 14. Zone and credential handling ----------------------------------------------

new_case "$(q_404)"
run_authed --zone abcdef0123456789
expect_rc 0
expect_eq "GET url" "$(awk -F'\t' '{ print $2 }' "$REQ_LOG")" "https://api.cloudflare.com/client/v4/zones/abcdef0123456789/rulesets/phases/http_ratelimit/entrypoint"
end_case "14a. --zone overrides the zone id"

new_case "$(q_404)"
run_authed CF_ZONE_ID=fedcba9876543210
expect_eq "GET url" "$(awk -F'\t' '{ print $2 }' "$REQ_LOG")" "https://api.cloudflare.com/client/v4/zones/fedcba9876543210/rulesets/phases/http_ratelimit/entrypoint"
end_case "14b. CF_ZONE_ID overrides the default zone id"

new_case "$(q_404)"
run_script CLOUDFLARE_API_KEY="$FAKE_KEY" CLOUDFLARE_EMAIL="$FAKE_EMAIL"
expect_rc 0
expect_out "global key"
grep -qF "X-Auth-Key: ${FAKE_KEY}" "$AUTH_LOG" || fail "X-Auth-Key header did not reach curl via the stdin config"
grep -qF "X-Auth-Email: ${FAKE_EMAIL}" "$AUTH_LOG" || fail "X-Auth-Email header did not reach curl via the stdin config"
end_case "14c. global key auth works and the key stays off the command line and out of the output"

new_case
run_script CF_API_TOKEN='bad"token'
expect_rc 1
expect_out "CF_API_TOKEN contains"
expect_reqs 0
end_case "14d. a token with a quote or backslash is rejected before any request"

new_case
run_script --help
expect_rc 0
expect_out "Usage:"
expect_out "Cloudflare Free plan limits"
expect_reqs 0
end_case "14e. --help prints the header and makes no curl calls"

echo
echo "Passed: ${PASSED}  Failed: ${FAILED}"
if [ "$FAILED" -gt 0 ]; then
  exit 1
fi
