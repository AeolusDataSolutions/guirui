#!/usr/bin/env bash
#
# Harden the guiruimatcha.com Cloudflare zone:
#   - Minimum TLS version 1.2
#   - HSTS: 1 year, include subdomains, preload off, nosniff on
#   - Always Use HTTPS on
#
# Default is a dry run: it reads and saves the current settings, prints the
# planned changes, and exits without modifying anything. Pass --apply to
# change the zone.
#
# Authentication (values are never printed):
#   CF_API_TOKEN                              -> Authorization: Bearer
#   CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL     -> X-Auth-Key + X-Auth-Email
#
# Required permission: Zone -> Zone Settings -> Read and Edit for this zone.
# If the API returns 403 the script fails closed with instructions; it does
# not attempt to bypass permissions.
#
# Usage:
#   ./secure-zone.sh                 # dry run
#   ./secure-zone.sh --apply         # apply and verify
#   ./secure-zone.sh --zone <id>     # override the zone id
#   ./secure-zone.sh --help

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="$SCRIPT_DIR/backups"
ZONE_ID="${CF_ZONE_ID:-28443bd9f7f30893136817ba3214bf30}"
APPLY=false

MIN_TLS_BODY='{"value":"1.2"}'
SECURITY_HEADER_BODY='{"value":{"strict_transport_security":{"enabled":true,"max_age":31536000,"include_subdomains":true,"preload":false,"nosniff":true}}}'
ALWAYS_HTTPS_BODY='{"value":"on"}'

TMP_DIR=""
BACKUP_FILE=""

usage() {
  sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'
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

print_403_help() {
  cat >&2 <<'EOF'

Cloudflare returned 403 (permission denied). Nothing was changed.

This script does not attempt to bypass permissions. It requires an API token
with this permission, scoped to the guiruimatcha.com zone:
  Zone -> Zone Settings -> Read and Edit

The local `cf` OAuth token and the server `CF_DNS_API_TOKEN` are DNS-scoped and
lack Zone Settings:Read/Edit. Use a scoped token with the permission above, or
apply the settings manually in the Cloudflare dashboard. The exact dashboard
steps are in infra/traefik/README.md.
EOF
}

detect_auth() {
  AUTH_HEADERS=()
  if [ -n "${CF_API_TOKEN:-}" ]; then
    AUTH_HEADERS=(-H "Authorization: Bearer ${CF_API_TOKEN}")
    AUTH_METHOD="CF_API_TOKEN (bearer token)"
  elif [ -n "${CLOUDFLARE_API_KEY:-}" ] && [ -n "${CLOUDFLARE_EMAIL:-}" ]; then
    AUTH_HEADERS=(
      -H "X-Auth-Email: ${CLOUDFLARE_EMAIL}"
      -H "X-Auth-Key: ${CLOUDFLARE_API_KEY}"
    )
    AUTH_METHOD="CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL (global key)"
  else
    cat >&2 <<'EOF'
ERROR: No Cloudflare credentials found.

Set either:
  CF_API_TOKEN
or:
  CLOUDFLARE_API_KEY and CLOUDFLARE_EMAIL

The token needs Zone -> Zone Settings -> Read and Edit for the guiruimatcha.com
zone. Do not paste credentials into this script or commit them.
EOF
    exit 1
  fi
}

api_call() {
  local method="$1" path="$2" body="$3" out="$4"
  local args=(
    -sS
    -X "$method"
    "${AUTH_HEADERS[@]}"
    -H "Content-Type: application/json"
    -o "$out"
    -w '%{http_code}'
    --max-time 30
    "https://api.cloudflare.com/client/v4${path}"
  )
  if [ -n "$body" ]; then
    args+=(-d "$body")
  fi

  local code
  code="$(curl "${args[@]}" 2>"$TMP_DIR/curl.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  printf '%s' "$code"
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
  fi
  if [ -n "${BACKUP_FILE:-}" ]; then
    printf 'Previous settings backup: %s\n' "$BACKUP_FILE" >&2
  fi
  exit 1
}

fetch_setting() {
  local setting="$1" out="$2" code
  code="$(api_call GET "/zones/$ZONE_ID/settings/$setting" "" "$out")"
  if [ "$code" != "200" ]; then
    api_error "reading $setting" "$code" "$out"
  fi
}

patch_setting() {
  local setting="$1" body="$2" out="$3" code
  code="$(api_call PATCH "/zones/$ZONE_ID/settings/$setting" "$body" "$out")"
  if [ "$code" != "200" ]; then
    printf 'NOTE: earlier settings in this run may already be applied.\n' >&2
    api_error "updating $setting" "$code" "$out"
  fi
}

# --- JSON helpers. jq is preferred; python3 is a fallback. -----------------

json_setting_value() {
  local file="$1"
  if command -v jq >/dev/null 2>&1; then
    jq -r '
      .result.value
      | if . == null then empty
        elif type == "boolean" then tostring
        elif type == "object" then tojson
        else . end
    ' "$file"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
data = json.load(open(sys.argv[1]))
value = data.get("result", {}).get("value", "")
if isinstance(value, dict):
    print(json.dumps(value, sort_keys=True))
elif isinstance(value, bool):
    print("true" if value else "false")
else:
    print(value)
' "$file"
  else
    return 1
  fi
}

json_hsts_compact() {
  local file="$1"
  if command -v jq >/dev/null 2>&1; then
    jq -c '.result.value.strict_transport_security // {}' "$file"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
data = json.load(open(sys.argv[1]))
value = data.get("result", {}).get("value", {})
print(json.dumps(value.get("strict_transport_security", {}), sort_keys=True))
' "$file"
  else
    return 1
  fi
}

json_hsts_field() {
  local file="$1" field="$2"
  if command -v jq >/dev/null 2>&1; then
    jq -r --arg field "$field" '
      .result.value.strict_transport_security[$field]
      | if . == null then empty else tostring end
    ' "$file"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
data = json.load(open(sys.argv[1]))
value = data.get("result", {}).get("value", {})
field = sys.argv[2]
result = value.get("strict_transport_security", {}).get(field, "")
if isinstance(result, bool):
    print("true" if result else "false")
else:
    print(result)
' "$file" "$field"
  else
    return 1
  fi
}

show_setting() {
  local setting="$1" file="$2"
  case "$setting" in
    security_header)
      json_hsts_compact "$file" 2>/dev/null || tr -d '\n' < "$file"
      ;;
    *)
      json_setting_value "$file" 2>/dev/null || tr -d '\n' < "$file"
      ;;
  esac
}

check_result() {
  local description="$1" actual="$2" expected="$3" failed=0
  if [ "$actual" = "$expected" ]; then
    printf 'PASS  %s = %s\n' "$description" "$actual"
  else
    printf 'FAIL  %s = %s (expected %s)\n' "$description" "$actual" "$expected" >&2
    failed=1
  fi
  return "$failed"
}

main() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --apply)
        APPLY=true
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

  command -v curl >/dev/null 2>&1 || die "curl is required"
  detect_auth

  TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/guirui-cloudflare.XXXXXX")"
  mkdir -p "$BACKUP_DIR"

  local ts
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  BACKUP_FILE="$BACKUP_DIR/guirui-zone-${ts}.json"

  printf 'Zone: %s\n' "$ZONE_ID"
  printf 'Authentication: %s\n' "$AUTH_METHOD"
  printf 'Mode: %s\n\n' "$([ "$APPLY" = "true" ] && printf apply || printf 'dry run')"

  local min_before="$TMP_DIR/min-before.json"
  local hsts_before="$TMP_DIR/hsts-before.json"
  local https_before="$TMP_DIR/https-before.json"

  fetch_setting min_tls_version "$min_before"
  fetch_setting security_header "$hsts_before"
  fetch_setting always_use_https "$https_before"

  (
    umask 077
    {
      printf '{\n'
      printf '  "zone_id": "%s",\n' "$ZONE_ID"
      printf '  "fetched_at": "%s",\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
      printf '  "min_tls_version": '
      cat "$min_before"
      printf ',\n  "security_header": '
      cat "$hsts_before"
      printf ',\n  "always_use_https": '
      cat "$https_before"
      printf '\n}\n'
    } > "$BACKUP_FILE"
  )
  chmod 600 "$BACKUP_FILE"

  printf 'Current settings (backup: %s):\n' "$BACKUP_FILE"
  printf '  min_tls_version:  %s\n' "$(show_setting min_tls_version "$min_before")"
  printf '  security_header:  %s\n' "$(show_setting security_header "$hsts_before")"
  printf '  always_use_https: %s\n\n' "$(show_setting always_use_https "$https_before")"

  printf 'Planned changes:\n'
  printf '  min_tls_version  -> 1.2\n'
  printf '  security_header  -> HSTS enabled, max_age=31536000, include_subdomains=true, preload=false, nosniff=true\n'
  printf '  always_use_https -> on\n\n'

  if [ "$APPLY" != "true" ]; then
    printf 'Dry run complete. Nothing was changed.\n'
    printf 'Re-run with --apply to update the zone.\n'
    return 0
  fi

  local patch_min="$TMP_DIR/min-patch.json"
  local patch_hsts="$TMP_DIR/hsts-patch.json"
  local patch_https="$TMP_DIR/https-patch.json"

  patch_setting min_tls_version "$MIN_TLS_BODY" "$patch_min"
  patch_setting security_header "$SECURITY_HEADER_BODY" "$patch_hsts"
  patch_setting always_use_https "$ALWAYS_HTTPS_BODY" "$patch_https"

  local min_after="$TMP_DIR/min-after.json"
  local hsts_after="$TMP_DIR/hsts-after.json"
  local https_after="$TMP_DIR/https-after.json"

  fetch_setting min_tls_version "$min_after"
  fetch_setting security_header "$hsts_after"
  fetch_setting always_use_https "$https_after"

  printf '\nResulting settings (read back from the API):\n'
  printf '  min_tls_version:  %s\n' "$(show_setting min_tls_version "$min_after")"
  printf '  security_header:  %s\n' "$(show_setting security_header "$hsts_after")"
  printf '  always_use_https: %s\n\n' "$(show_setting always_use_https "$https_after")"

  local min_value https_value verification_ran=false
  if min_value="$(json_setting_value "$min_after")" && https_value="$(json_setting_value "$https_after")"; then
    local failures=0
    check_result "min_tls_version" "$min_value" "1.2" || failures=$((failures + 1))
    check_result "always_use_https" "$https_value" "on" || failures=$((failures + 1))

    local hsts_enabled hsts_max_age hsts_include hsts_preload hsts_nosniff
    hsts_enabled="$(json_hsts_field "$hsts_after" enabled)"
    hsts_max_age="$(json_hsts_field "$hsts_after" max_age)"
    hsts_include="$(json_hsts_field "$hsts_after" include_subdomains)"
    hsts_preload="$(json_hsts_field "$hsts_after" preload)"
    hsts_nosniff="$(json_hsts_field "$hsts_after" nosniff)"

    check_result "HSTS enabled" "$hsts_enabled" "true" || failures=$((failures + 1))
    check_result "HSTS max_age" "$hsts_max_age" "31536000" || failures=$((failures + 1))
    check_result "HSTS include_subdomains" "$hsts_include" "true" || failures=$((failures + 1))
    check_result "HSTS preload" "$hsts_preload" "false" || failures=$((failures + 1))
    check_result "HSTS nosniff" "$hsts_nosniff" "true" || failures=$((failures + 1))

    if [ "$failures" -ne 0 ]; then
      printf '\nERROR: %s settings did not verify. Restore from %s if needed.\n' "$failures" "$BACKUP_FILE" >&2
      exit 1
    fi
    verification_ran=true
  fi

  if [ "$verification_ran" != "true" ]; then
    if command -v jq >/dev/null 2>&1 || command -v python3 >/dev/null 2>&1; then
      printf 'Cloudflare zone hardening applied; read-back comparison could not run (invalid API response).\n' >&2
    else
      printf 'Cloudflare zone hardening applied; verification skipped (no jq/python3).\n' >&2
      printf 'Install jq or python3, then re-run the dry run to compare the values.\n' >&2
    fi
    printf 'Backup of previous settings: %s\n' "$BACKUP_FILE" >&2
    exit 2
  fi

  printf '\nCloudflare zone hardening applied and verified.\n'
  printf 'Backup of previous settings: %s\n' "$BACKUP_FILE"
}

main "$@"
