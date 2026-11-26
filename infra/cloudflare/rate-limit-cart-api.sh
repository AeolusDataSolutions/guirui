#!/usr/bin/env bash
#
# Add ONE Cloudflare rate-limiting rule to the guiruimatcha.com zone:
#
#   Block an IP address for 10 s once it sends more than 20 requests in 10 s to
#   /store/carts* or /store/payment-collections* (ruleset phase http_ratelimit).
#
# Why this rule exists
#   The public Medusa API (backend.guiruimatcha.com) is reachable by anyone who
#   has the publishable key, and that key is inlined in the storefront JS. Every
#   POST /store/carts/:id with a US address can trigger a Stripe Tax API call,
#   and Stripe's API rate limit is shared with payments, so a request flood on
#   the cart endpoints can degrade checkout.
#   The storefront server calls the backend over the internal Docker network
#   (never through Cloudflare), and browsers only call GET /store/product-options
#   on the public host. So at the Cloudflare edge, /store/carts* and
#   /store/payment-collections* are only ever hit by direct API callers, plus our
#   CI smoke test (about 8 matching requests within a few seconds, well under the
#   limit). A per-IP limit here has no false-positive risk for shoppers.
#   /hooks (Stripe webhooks), /admin, /app and /auth are deliberately NOT matched.
#
# Cloudflare Free plan limits (this zone is on Free)
#   - 1 rate-limiting rule per zone, so this script manages the whole phase.
#   - The expression can only use the request path: a rule cannot match on host,
#     method or headers.
#   - The counting characteristic is the client IP only (the rule counts per IP
#     and per Cloudflare data center: characteristics cf.colo.id + ip.src).
#   - Period: 10 s only. Mitigation timeout: 10 s only.
#   A Pro plan allows 2 rules and 1-minute windows; other plans allow other
#   periods and timeouts. On such a plan, override the numbers with the RL_*
#   variables below.
#
# Rule (built with jq; see --print for the exact JSON)
#   ref          guirui-cart-api-ratelimit
#   expression   starts_with(http.request.uri.path, "/store/carts")
#                or starts_with(http.request.uri.path, "/store/payment-collections")
#   action       block (Cloudflare default response; no custom response)
#   limit        RL_REQUESTS requests per RL_PERIOD s per IP, then blocked for
#                RL_TIMEOUT s
#
# Modes
#   (default)   Dry run. Reads the phase's current rules, saves them to a backup
#               file, prints the planned change, changes nothing.
#   --apply     PUT the rule (replaces the phase's rules with just this one),
#               read the phase back and verify every field (PASS/FAIL lines).
#   --remove    Rollback. Dry run by default; with --apply it PUTs an empty rule
#               list, reads back and verifies the rule is gone.
#   --print     Print the PUT body ({"rules":[<rule>]}) and exit. Needs only jq:
#               no credentials, no network.
#
# Safety
#   - The PUT replaces every rule in the phase. If the phase contains any rule
#     this script did not create (a different ref, or no ref), the script refuses
#     to write in every mode (dry run included, exit 1) so it can never silently
#     delete someone else's rule.
#   - A GET 404 (no entrypoint ruleset yet) is not an error: it means no rules.
#   - Credentials are never printed, and are passed to curl through a config on
#     stdin (curl -K -), so they do not appear on the process command line.
#
# Environment
#   RL_REQUESTS   requests allowed per period (positive integer, default 20)
#   RL_PERIOD     period in seconds          (positive integer, default 10)
#   RL_TIMEOUT    mitigation timeout in s    (positive integer, default 10)
#   CF_ZONE_ID    zone id (default: guiruimatcha.com); same as --zone
#   CF_BACKUP_DIR directory for backups (default: ./backups next to this script)
#
# Authentication (values are never printed):
#   CF_API_TOKEN                              -> Authorization: Bearer
#   CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL     -> X-Auth-Key + X-Auth-Email
#
# Required permission: the WAF / rulesets edit permission for this zone (shown
# as Zone WAF: Edit in the token UI). If the API returns 403 the script fails
# closed with instructions; it does not attempt to bypass permissions.
# Requires bash, curl and jq.
#
# Usage:
#   ./rate-limit-cart-api.sh                    # dry run
#   ./rate-limit-cart-api.sh --apply            # create or update, then verify
#   ./rate-limit-cart-api.sh --remove           # dry run of the rollback
#   ./rate-limit-cart-api.sh --remove --apply   # roll back (delete the rule)
#   ./rate-limit-cart-api.sh --print            # show the rule JSON, no network
#   ./rate-limit-cart-api.sh --zone <id>        # override the zone id
#   ./rate-limit-cart-api.sh --help

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${CF_BACKUP_DIR:-$SCRIPT_DIR/backups}"
ZONE_ID="${CF_ZONE_ID:-28443bd9f7f30893136817ba3214bf30}"
API_BASE="https://api.cloudflare.com/client/v4"
PHASE="http_ratelimit"

RULE_REF="guirui-cart-api-ratelimit"
RULE_DESCRIPTION="Guirui: per-IP rate limit on cart and payment API"
RULE_EXPRESSION='starts_with(http.request.uri.path, "/store/carts") or starts_with(http.request.uri.path, "/store/payment-collections")'
RULE_ACTION="block"
RULE_CHARACTERISTICS='["cf.colo.id","ip.src"]'

MODE="rule" # rule | remove | print
APPLY=false

RULE_JSON=""
RULES_BODY=""
AUTH_CONFIG=""
AUTH_METHOD=""
SECRET_VALUES=()
TMP_DIR=""
BACKUP_FILE=""
HTTP_CODE=""
WRITE_DONE=false
CHECK_FAILURES=0
CHECK_LINES=""

usage() {
  awk 'NR == 1 { next } /^#/ { sub(/^# ?/, ""); print; next } { exit }' "${BASH_SOURCE[0]}"
}

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

cleanup() {
  if [ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
  fi
}
trap cleanup EXIT

# --- Argument and input validation ------------------------------------------

set_mode() {
  if [ "$MODE" != "rule" ] && [ "$MODE" != "$1" ]; then
    die "--print and --remove cannot be combined"
  fi
  MODE="$1"
}

parse_args() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --apply)
        APPLY=true
        ;;
      --remove)
        set_mode remove
        ;;
      --print)
        set_mode print
        ;;
      --zone)
        [ "$#" -ge 2 ] || die "--zone requires a value"
        ZONE_ID="$2"
        shift
        ;;
      -h|--help)
        usage
        exit 0
        ;;
      *)
        die "unknown argument: $1 (use --help)"
        ;;
    esac
    shift
  done
}

validate_zone_id() {
  case "$ZONE_ID" in
    ''|*[!A-Za-z0-9_-]*)
      die "invalid zone id (letters, digits, '-' and '_' only)"
      ;;
  esac
}

# Prints the value as a plain decimal (leading zeros stripped) or dies.
positive_int() {
  local name="$1" value="$2"
  case "$value" in
    ''|*[!0-9]*)
      die "$name must be a positive integer (got: $value)"
      ;;
  esac
  if [ "${#value}" -gt 9 ]; then
    die "$name is too large (got: $value)"
  fi
  if [ "$((10#$value))" -le 0 ]; then
    die "$name must be a positive integer (got: $value)"
  fi
  printf '%s' "$((10#$value))"
}

build_rule() {
  local period requests timeout
  period="$(positive_int RL_PERIOD "${RL_PERIOD:-10}")"
  requests="$(positive_int RL_REQUESTS "${RL_REQUESTS:-20}")"
  timeout="$(positive_int RL_TIMEOUT "${RL_TIMEOUT:-10}")"

  RULE_JSON="$(jq -cn \
    --arg ref "$RULE_REF" \
    --arg description "$RULE_DESCRIPTION" \
    --arg expression "$RULE_EXPRESSION" \
    --arg action "$RULE_ACTION" \
    --argjson characteristics "$RULE_CHARACTERISTICS" \
    --argjson period "$period" \
    --argjson requests "$requests" \
    --argjson timeout "$timeout" \
    '{
      ref: $ref,
      description: $description,
      expression: $expression,
      action: $action,
      enabled: true,
      ratelimit: {
        characteristics: $characteristics,
        period: $period,
        requests_per_period: $requests,
        mitigation_timeout: $timeout
      }
    }')"
  RULES_BODY="$(jq -cn --argjson rule "$RULE_JSON" '{rules: [$rule]}')"
}

# --- Authentication ----------------------------------------------------------

reject_unsafe_secret() {
  local name="$1" value="$2"
  case "$value" in
    *'"'*|*'\'*|*$'\n'*|*$'\r'*)
      die "$name contains a quote, backslash or line break and cannot be passed safely"
      ;;
  esac
}

# Credentials go to curl as a config on stdin (curl -K -), built here as a
# shell variable and fed through a here-string. They never appear in argv.
detect_auth() {
  if [ -n "${CF_API_TOKEN:-}" ]; then
    reject_unsafe_secret CF_API_TOKEN "$CF_API_TOKEN"
    AUTH_CONFIG="header = \"Authorization: Bearer ${CF_API_TOKEN}\""
    AUTH_METHOD="CF_API_TOKEN (bearer token)"
    SECRET_VALUES=("$CF_API_TOKEN")
  elif [ -n "${CLOUDFLARE_API_KEY:-}" ] && [ -n "${CLOUDFLARE_EMAIL:-}" ]; then
    reject_unsafe_secret CLOUDFLARE_API_KEY "$CLOUDFLARE_API_KEY"
    reject_unsafe_secret CLOUDFLARE_EMAIL "$CLOUDFLARE_EMAIL"
    AUTH_CONFIG="header = \"X-Auth-Email: ${CLOUDFLARE_EMAIL}\""$'\n'"header = \"X-Auth-Key: ${CLOUDFLARE_API_KEY}\""
    AUTH_METHOD="CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL (global key)"
    SECRET_VALUES=("$CLOUDFLARE_API_KEY" "$CLOUDFLARE_EMAIL")
  else
    cat >&2 <<'EOF'
ERROR: No Cloudflare credentials found.

Set either:
  CF_API_TOKEN
or:
  CLOUDFLARE_API_KEY and CLOUDFLARE_EMAIL

The token needs the WAF / rulesets edit permission (shown as Zone WAF: Edit in
the token UI) for the guiruimatcha.com zone. Do not paste credentials into this
script or commit them. To see the rule without credentials, run with --print.
EOF
    exit 1
  fi
}

redact() {
  local text="$1" secret
  for secret in ${SECRET_VALUES[@]+"${SECRET_VALUES[@]}"}; do
    if [ -n "$secret" ]; then
      text="${text//"$secret"/[redacted]}"
    fi
  done
  printf '%s' "$text"
}

# --- Cloudflare API ----------------------------------------------------------

print_403_help() {
  cat >&2 <<'EOF'

Cloudflare returned 403 (permission denied).

This script does not attempt to bypass permissions. It needs an API token scoped
to the guiruimatcha.com zone with the WAF / rulesets edit permission (shown as
Zone WAF: Edit in the token UI). A DNS-only or Zone Settings token will not work.
Create a token with that permission, or add the rule by hand in the Cloudflare
dashboard (WAF > Rate limiting rules) using the values from --print.
EOF
  if [ "$WRITE_DONE" = "true" ]; then
    printf 'NOTE: the update itself was accepted; only the read-back was denied.\n' >&2
  else
    printf 'Nothing was changed.\n' >&2
  fi
}

# Sets HTTP_CODE. Exits 1 if curl itself fails (DNS, timeout, TLS, ...).
api_call() {
  local method="$1" path="$2" body="$3" out="$4" code="" rc=0
  local args=(
    -sS
    -X "$method"
    -K -
    -H "Content-Type: application/json"
    -o "$out"
    -w '%{http_code}'
    --connect-timeout 10
    --max-time 30
    "${API_BASE}${path}"
  )
  if [ -n "$body" ]; then
    args+=(-d "$body")
  fi

  : > "$out"
  code="$(curl "${args[@]}" 2>"$TMP_DIR/curl.err" <<< "$AUTH_CONFIG")" || rc=$?

  if [ "$rc" -ne 0 ] || [ -z "$code" ] || [ "$code" = "000" ]; then
    printf 'ERROR: could not reach the Cloudflare API (curl exit %s).\n' "$rc" >&2
    if [ -s "$TMP_DIR/curl.err" ]; then
      printf '%s\n' "$(redact "$(cat "$TMP_DIR/curl.err")")" >&2
    fi
    if [ "$method" != "GET" ]; then
      printf 'The %s may or may not have been applied. Re-run the dry run to check the current rules.\n' "$method" >&2
    fi
    if [ -n "$BACKUP_FILE" ]; then
      printf 'Previous rules backup: %s\n' "$BACKUP_FILE" >&2
    fi
    exit 1
  fi
  HTTP_CODE="$code"
}

api_error() {
  local action="$1" code="$2" file="$3"
  if [ "$code" = "403" ]; then
    print_403_help
  else
    printf 'ERROR: %s failed with HTTP %s\n' "$action" "$code" >&2
    if [ -s "$file" ]; then
      cat "$file" >&2
      printf '\n' >&2
    fi
    if [ "$WRITE_DONE" = "true" ]; then
      printf 'NOTE: the update itself was accepted; re-run the dry run to see the current rules.\n' >&2
    fi
  fi
  if [ -n "$BACKUP_FILE" ]; then
    printf 'Previous rules backup: %s\n' "$BACKUP_FILE" >&2
  fi
  exit 1
}

entrypoint_path() {
  printf '/zones/%s/rulesets/phases/%s/entrypoint' "$ZONE_ID" "$PHASE"
}

# GET the phase entrypoint into $1. 404 is not an error: no ruleset yet.
fetch_entrypoint() {
  local out="$1"
  api_call GET "$(entrypoint_path)" "" "$out"
  case "$HTTP_CODE" in
    200|404) ;;
    *) api_error "reading the $PHASE rules" "$HTTP_CODE" "$out" ;;
  esac
}

put_rules() {
  local body="$1" out="$2"
  api_call PUT "$(entrypoint_path)" "$body" "$out"
  if [ "$HTTP_CODE" != "200" ]; then
    api_error "updating the $PHASE rules" "$HTTP_CODE" "$out"
  fi
  WRITE_DONE=true
}

# Prints the rules array (compact JSON) of a fetch result. 404 means no rules.
entry_rules() {
  local file="$1" code="$2"
  if [ "$code" = "404" ]; then
    printf '[]'
    return 0
  fi
  jq -c '
    (.result.rules // [])
    | if type == "array" then . else error("rules is not an array") end
  ' "$file" 2>/dev/null || die "unexpected response from Cloudflare (not the expected JSON): $(head -c 300 "$file")"
}

write_backup() {
  local file="$1" code="$2" ts
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  (
    umask 077
    mkdir -p "$BACKUP_DIR"
  )
  BACKUP_FILE="$BACKUP_DIR/guirui-ratelimit-${ts}.json"
  if [ -e "$BACKUP_FILE" ]; then
    BACKUP_FILE="$BACKUP_DIR/guirui-ratelimit-${ts}-$$.json"
  fi
  (
    umask 077
    jq -n \
      --arg zone_id "$ZONE_ID" \
      --arg phase "$PHASE" \
      --arg fetched_at "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
      --argjson http_status "$code" \
      --rawfile response "$file" \
      '{
        zone_id: $zone_id,
        phase: $phase,
        fetched_at: $fetched_at,
        http_status: $http_status,
        response: ($response | fromjson? // $response)
      }' > "$BACKUP_FILE"
  )
  chmod 600 "$BACKUP_FILE"
}

# --- Rule inspection ---------------------------------------------------------

# Control characters in rule text from the API are replaced before printing.
describe_rules() {
  jq -r '
    def clean: tostring | gsub("[[:cntrl:]]"; "?");
    .[] | "  - ref: \(.ref // "(none)" | clean)  description: \(.description // "(none)" | clean)"
  ' <<< "$1"
}

has_our_rule() {
  jq -e --arg ref "$RULE_REF" '[.[] | select(.ref == $ref)] | length > 0' <<< "$1" > /dev/null
}

# Refuses (exit 1) if the phase holds any rule that is not ours: PUT would
# replace the whole list and silently delete it.
refuse_if_foreign() {
  local rules="$1" foreign count
  foreign="$(jq -c --arg ref "$RULE_REF" '[.[] | select(.ref != $ref)]' <<< "$rules")"
  count="$(jq 'length' <<< "$foreign")"
  if [ "$count" -eq 0 ]; then
    return 0
  fi
  {
    printf 'ERROR: the %s phase of zone %s contains %s rule(s) this script did not create:\n' "$PHASE" "$ZONE_ID" "$count"
    describe_rules "$foreign"
    printf '\nThis script manages the whole phase, and a PUT replaces every rule in it, so\n'
    printf 'applying would silently delete those rules. It will not overwrite them.\n'
    printf 'Nothing was changed. (The Free plan allows 1 rule per zone.)\n'
    printf 'Remove or migrate the rules above in the Cloudflare dashboard, then re-run.\n'
    if [ -n "$BACKUP_FILE" ]; then
      printf 'Current rules backup: %s\n' "$BACKUP_FILE"
    fi
  } >&2
  exit 1
}

# Compares our rule in the given rules array against RULE_JSON. Sets
# CHECK_LINES (PASS/FAIL lines) and CHECK_FAILURES. Expressions are compared
# with whitespace collapsed; characteristics are compared sorted.
compute_checks() {
  local rules="$1"
  CHECK_LINES="$(jq -nr \
    --arg ref "$RULE_REF" \
    --argjson want "$RULE_JSON" \
    --argjson rules "$rules" '
    def norm: if type == "string" then gsub("\\s+"; " ") | sub("^ "; "") | sub(" $"; "") else . end;
    ([$rules[] | select(.ref == $ref)] | .[0]) as $got
    | if $got == null then
        "FAIL  rule ref \($ref) present = false (expected true)"
      else
        "PASS  rule ref \($ref) present = true",
        ( [ ["expression", $got.expression, $want.expression],
            ["action", $got.action, $want.action],
            ["enabled", $got.enabled, $want.enabled],
            ["characteristics",
              ($got.ratelimit.characteristics | if type == "array" then sort else . end),
              ($want.ratelimit.characteristics | sort)],
            ["period", $got.ratelimit.period, $want.ratelimit.period],
            ["requests_per_period", $got.ratelimit.requests_per_period, $want.ratelimit.requests_per_period],
            ["mitigation_timeout", $got.ratelimit.mitigation_timeout, $want.ratelimit.mitigation_timeout]
          ][]
          | if (.[1] | norm) == (.[2] | norm)
            then "PASS  \(.[0]) = \(.[1] | tojson)"
            else "FAIL  \(.[0]) = \(.[1] | tojson) (expected \(.[2] | tojson))"
            end )
      end
  ')" || die "could not compare the rule (unexpected JSON)"
  CHECK_FAILURES="$(grep -c '^FAIL' <<< "$CHECK_LINES" || true)"
}

print_checks() {
  local line
  while IFS= read -r line; do
    case "$line" in
      PASS*) printf '%s\n' "$line" ;;
      FAIL*) printf '%s\n' "$line" >&2 ;;
    esac
  done <<< "$CHECK_LINES"
}

print_differences() {
  local line
  while IFS= read -r line; do
    case "$line" in
      FAIL*) printf '  - %s\n' "${line#FAIL  }" ;;
    esac
  done <<< "$CHECK_LINES"
}

print_rule_summary() {
  local period requests timeout
  period="$(jq -r '.ratelimit.period' <<< "$RULE_JSON")"
  requests="$(jq -r '.ratelimit.requests_per_period' <<< "$RULE_JSON")"
  timeout="$(jq -r '.ratelimit.mitigation_timeout' <<< "$RULE_JSON")"
  printf '  ref:        %s\n' "$RULE_REF"
  printf '  match:      %s\n' "$RULE_EXPRESSION"
  printf '  limit:      more than %s requests per %s s per IP -> %s for %s s\n' "$requests" "$period" "$RULE_ACTION" "$timeout"
}

print_current_rules() {
  local rules="$1" count
  count="$(jq 'length' <<< "$rules")"
  if [ "$HTTP_CODE" = "404" ]; then
    printf 'Current rules in phase %s: none (no entrypoint ruleset exists yet).\n\n' "$PHASE"
  elif [ "$count" -eq 0 ]; then
    printf 'Current rules in phase %s: none.\n\n' "$PHASE"
  else
    printf 'Current rules in phase %s (%s):\n' "$PHASE" "$count"
    describe_rules "$rules"
    printf '\n'
  fi
}

# --- Modes -------------------------------------------------------------------

run_rule_mode() {
  local rules="$1" state

  refuse_if_foreign "$rules"

  if has_our_rule "$rules"; then
    compute_checks "$rules"
    if [ "$CHECK_FAILURES" -eq 0 ]; then
      state="identical"
    else
      state="update"
    fi
  else
    state="create"
  fi

  printf 'Planned change:\n'
  case "$state" in
    identical)
      printf '  Rule %s is already in place with the planned values.\n' "$RULE_REF"
      print_rule_summary
      printf '\n'
      if [ "$APPLY" = "true" ]; then
        printf 'Nothing to apply: the rule is already in place.\n'
        print_checks
      else
        printf 'Dry run complete. Nothing was changed; --apply would change nothing.\n'
      fi
      return 0
      ;;
    update)
      if [ "$APPLY" = "true" ]; then
        printf '  Update rule %s (it exists but differs):\n' "$RULE_REF"
      else
        printf '  Dry run: would update rule %s (it exists but differs):\n' "$RULE_REF"
      fi
      print_differences
      print_rule_summary
      ;;
    create)
      if [ "$APPLY" = "true" ]; then
        printf '  Create rule %s (PUT {"rules":[<rule>]}):\n' "$RULE_REF"
      else
        printf '  Dry run: would create rule %s (PUT {"rules":[<rule>]}):\n' "$RULE_REF"
      fi
      print_rule_summary
      ;;
  esac
  printf '\n'

  if [ "$APPLY" != "true" ]; then
    printf 'Dry run complete. Nothing was changed.\n'
    printf 'Re-run with --apply to %s the rule.\n' "$state"
    return 0
  fi

  local put_out="$TMP_DIR/put.json" after="$TMP_DIR/after.json" after_rules
  printf 'Applying: PUT 1 rule to phase %s ...\n' "$PHASE"
  put_rules "$RULES_BODY" "$put_out"

  fetch_entrypoint "$after"
  after_rules="$(entry_rules "$after" "$HTTP_CODE")"
  printf '\nResulting rule (read back from the API):\n'
  compute_checks "$after_rules"
  print_checks

  if [ "$CHECK_FAILURES" -ne 0 ]; then
    printf '\nERROR: %s check(s) did not verify. Previous rules backup: %s\n' "$CHECK_FAILURES" "$BACKUP_FILE" >&2
    exit 1
  fi
  printf '\nCloudflare rate limit rule applied and verified.\n'
  printf 'Backup of previous rules: %s\n' "$BACKUP_FILE"
  printf 'Roll back with: %s --remove --apply\n' "$0"
}

run_remove_mode() {
  local rules="$1"

  if ! has_our_rule "$rules"; then
    if [ "$HTTP_CODE" = "404" ]; then
      printf 'No entrypoint ruleset exists for phase %s: nothing to remove.\n' "$PHASE"
    else
      printf 'Rule %s is not present in phase %s: nothing to remove.\n' "$RULE_REF" "$PHASE"
    fi
    return 0
  fi

  refuse_if_foreign "$rules"

  printf 'Planned change:\n'
  if [ "$APPLY" = "true" ]; then
    printf '  Remove rule %s (PUT {"rules":[]}).\n\n' "$RULE_REF"
  else
    printf '  Dry run: would remove rule %s (PUT {"rules":[]}).\n\n' "$RULE_REF"
  fi

  if [ "$APPLY" != "true" ]; then
    printf 'Dry run complete. Nothing was changed.\n'
    printf 'Re-run with --remove --apply to remove the rule.\n'
    return 0
  fi

  local put_out="$TMP_DIR/put.json" after="$TMP_DIR/after.json" after_rules
  printf 'Applying: PUT 0 rules to phase %s ...\n' "$PHASE"
  put_rules '{"rules":[]}' "$put_out"

  fetch_entrypoint "$after"
  after_rules="$(entry_rules "$after" "$HTTP_CODE")"
  printf '\nResulting rules (read back from the API):\n'
  if has_our_rule "$after_rules"; then
    printf 'FAIL  rule ref %s still present (expected removed)\n' "$RULE_REF" >&2
    printf '\nERROR: the rule was not removed. Previous rules backup: %s\n' "$BACKUP_FILE" >&2
    exit 1
  fi
  printf 'PASS  rule ref %s removed\n' "$RULE_REF"
  printf '\nCloudflare rate limit rule removed and verified.\n'
  printf 'Backup of previous rules: %s\n' "$BACKUP_FILE"
}

main() {
  parse_args "$@"

  command -v jq >/dev/null 2>&1 || die "jq is required"

  if [ "$MODE" = "print" ]; then
    [ "$APPLY" = "false" ] || die "--print only prints the rule; it cannot be combined with --apply"
    build_rule
    jq . <<< "$RULES_BODY"
    return 0
  fi

  command -v curl >/dev/null 2>&1 || die "curl is required"
  validate_zone_id
  if [ "$MODE" != "remove" ]; then
    build_rule
  fi
  detect_auth

  TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/guirui-cloudflare.XXXXXX")"

  local run_label="dry run"
  if [ "$APPLY" = "true" ]; then
    run_label="apply"
  fi
  if [ "$MODE" = "remove" ]; then
    run_label="remove, $run_label"
  fi
  printf 'Zone: %s\n' "$ZONE_ID"
  printf 'Authentication: %s\n' "$AUTH_METHOD"
  printf 'Mode: %s\n\n' "$run_label"

  local before="$TMP_DIR/before.json" rules
  fetch_entrypoint "$before"
  write_backup "$before" "$HTTP_CODE"
  rules="$(entry_rules "$before" "$HTTP_CODE")"

  printf 'Backup of current rules: %s\n\n' "$BACKUP_FILE"
  print_current_rules "$rules"

  if [ "$MODE" = "remove" ]; then
    run_remove_mode "$rules"
  else
    run_rule_mode "$rules"
  fi
}

main "$@"
