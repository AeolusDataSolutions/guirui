#!/usr/bin/env bash
#
# Verify the guirui security remediation from the public internet.
#
# Checks:
#   - Storefront, wholesale and backend security headers
#   - Basic auth on the backend admin (production)
#   - Cloudflare Access on staging: unauthenticated requests to the staging
#     storefront, wholesale portal and staging-api /app and /auth/user are
#     redirected to cloudflareaccess.com; /health, /hooks and /store/regions on
#     staging-api bypass Access; a service token reaches the storefront
#   - Origin check for Access: a direct request to the origin over Tailscale
#     with no JWT, or a bogus Cf-Access-Jwt-Assertion, gets 403 from the verifier
#   - Authenticated /app headers (CSP, frame, HSTS, no X-Powered-By)
#   - security.txt
#   - HTTP -> HTTPS redirect (storefront, wholesale and staging wholesale)
#   - Direct-origin access is blocked
#   - Stripe/Faire webhook path is not blocked by the IP allowlist, both
#     publicly and when the origin is hit directly
#   - Edge TLS (TLS 1.0/1.1, 3DES/SWEET32) with testssl.sh or openssl fallback
#   - One unrelated Coolify-hosted service still responds below 500
#
# Optional:
#   --rate-limit   send 6 authenticated requests to the admin auth endpoint
#                  and expect at least one HTTP 429. This consumes the auth
#                  rate-limit budget for your IP for the window.
#
# Basic-auth credentials are read from GUIRUI_ADMIN_USER/GUIRUI_ADMIN_PASSWORD
# when set, otherwise from $HOME/.guirui-security-credentials (mode 600).
# The Access service token is read from CF_ACCESS_CLIENT_ID/CF_ACCESS_CLIENT_SECRET
# when set, otherwise from $HOME/.guirui-staging-access-token (mode 600). Without
# it the authenticated staging check is reported as BLOCKED.
# Passwords and the token secret are never printed.
#
# Exit codes: 0 = all checks pass, 1 = at least one failure,
#             2 = no failures but known blockers remain.
#
# Usage:
#   ./verify-security.sh
#   ./verify-security.sh --rate-limit
#   ./verify-security.sh --help

set -euo pipefail

STORE_BASE="${STORE_BASE:-https://guiruimatcha.com}"
WHOLESALE_BASE="${WHOLESALE_BASE:-https://wholesale.guiruimatcha.com}"
BACKEND_BASE="${BACKEND_BASE:-https://backend.guiruimatcha.com}"
STAGING_BASE="${STAGING_BASE:-https://staging.guiruimatcha.com}"
STAGING_WHOLESALE_BASE="${STAGING_WHOLESALE_BASE:-https://staging-wholesale.guiruimatcha.com}"
STAGING_API_BASE="${STAGING_API_BASE:-https://staging-api.guiruimatcha.com}"
ORIGIN_IP="${ORIGIN_IP:-51.81.203.43}"
# Tailscale address of the origin. The IP allowlist admits Tailscale, so only
# requests from here reach the Access verifier instead of the allowlist 403.
TAILSCALE_ORIGIN_IP="${TAILSCALE_ORIGIN_IP:-100.108.164.107}"
OTHER_SERVICE="${OTHER_SERVICE:-https://coolify.easterlies.consulting}"

RUN_RATE_LIMIT=false
CREDENTIALS_FILE="${HOME}/.guirui-security-credentials"
ACCESS_TOKEN_FILE="${HOME}/.guirui-staging-access-token"

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/guirui-verify.XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT

PASS_COUNT=0
FAIL_COUNT=0
BLOCK_COUNT=0

usage() {
  sed -n '2,42p' "$0" | sed 's/^# \{0,1\}//'
}

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  printf 'PASS    %s\n' "$*"
}

fail_check() {
  FAIL_COUNT=$((FAIL_COUNT + 1))
  printf 'FAIL    %s\n' "$*"
}

known_blocker() {
  BLOCK_COUNT=$((BLOCK_COUNT + 1))
  printf 'BLOCKED %s\n' "$*"
}

fetch() {
  local url="$1" headers="$2" body="$3" code
  code="$(curl -sS --max-time 30 -D "$headers" -o "$body" -w '%{http_code}' "$url" 2>"$WORK_DIR/curl.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  printf '%s' "$code"
}

fetch_post() {
  local url="$1" headers="$2" body="$3" payload="$4" code
  code="$(curl -sS --max-time 30 -X POST -H 'Content-Type: application/json' \
    --data "$payload" -D "$headers" -o "$body" -w '%{http_code}' "$url" 2>"$WORK_DIR/curl.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  printf '%s' "$code"
}

fetch_auth() {
  local url="$1" headers="$2" body="$3" user="$4" pass="$5" code
  code="$(curl -sS --max-time 30 -u "${user}:${pass}" \
    -D "$headers" -o "$body" -w '%{http_code}' "$url" 2>"$WORK_DIR/curl.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  printf '%s' "$code"
}

header_value() {
  local file="$1" name="$2"
  awk -v wanted="$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]')" '
    {
      line = $0
      sub(/\r$/, "", line)
      pos = index(line, ":")
      if (pos == 0) next
      key = tolower(substr(line, 1, pos - 1))
      gsub(/^[ \t]+|[ \t]+$/, "", key)
      if (key == wanted) {
        value = substr(line, pos + 1)
        gsub(/^[ \t]+|[ \t]+$/, "", value)
        print value
        exit
      }
    }' "$file"
}

# require_header <headers-file> <header> <expected substring|empty> <label>
require_header() {
  local file="$1" name="$2" expected="${3:-}" label="$4"
  local value lower_value lower_expected
  value="$(header_value "$file" "$name")"
  if [ -z "$value" ]; then
    fail_check "$label: missing $name"
    return 0
  fi
  if [ -n "$expected" ]; then
    lower_value="$(printf '%s' "$value" | tr '[:upper:]' '[:lower:]')"
    lower_expected="$(printf '%s' "$expected" | tr '[:upper:]' '[:lower:]')"
    case "$lower_value" in
      *"$lower_expected"*)
        pass "$label: $name"
        ;;
      *)
        fail_check "$label: $name does not contain '$expected' (got '$value')"
        ;;
    esac
  else
    pass "$label: $name"
  fi
}

require_absent_header() {
  local file="$1" name="$2" label="$3" value
  value="$(header_value "$file" "$name")"
  if [ -z "$value" ]; then
    pass "$label: $name absent"
  else
    fail_check "$label: unexpected $name: $value"
  fi
}

require_security_headers() {
  local file="$1" label="$2"
  require_header "$file" "Strict-Transport-Security" "max-age=31536000" "$label"
  require_header "$file" "X-Content-Type-Options" "nosniff" "$label"
  require_header "$file" "X-Frame-Options" "DENY" "$label"
  require_header "$file" "Referrer-Policy" "strict-origin-when-cross-origin" "$label"
  require_header "$file" "Permissions-Policy" "camera=()" "$label"
  require_header "$file" "Permissions-Policy" "payment=(self" "$label"
}

check_storefront() {
  local headers="$WORK_DIR/store.hdr" body="$WORK_DIR/store.body" code
  code="$(fetch "$STORE_BASE/us" "$headers" "$body")"
  if [ "$code" = "200" ]; then
    pass "storefront /us returned 200"
    require_security_headers "$headers" "storefront /us"
    require_header "$headers" "Content-Security-Policy" "default-src" "storefront /us"
  else
    fail_check "storefront /us returned $code (expected 200)"
  fi
}

check_wholesale() {
  local headers="$WORK_DIR/wholesale.hdr" body="$WORK_DIR/wholesale.body" code
  code="$(fetch "$WHOLESALE_BASE/us" "$headers" "$body")"
  if [ "$code" = "200" ]; then
    pass "wholesale /us returned 200"
    require_security_headers "$headers" "wholesale /us"
    require_header "$headers" "Content-Security-Policy" "default-src" "wholesale /us"
  else
    fail_check "wholesale /us returned $code (expected 200)"
  fi
}

check_backend_health() {
  local headers="$WORK_DIR/backend-health.hdr" body="$WORK_DIR/backend-health.body" code
  code="$(fetch "$BACKEND_BASE/health" "$headers" "$body")"
  if [ "$code" = "200" ]; then
    pass "backend /health returned 200"
    require_security_headers "$headers" "backend /health"
    require_absent_header "$headers" "X-Powered-By" "backend /health"
  else
    fail_check "backend /health returned $code (expected 200)"
  fi
}

check_backend_admin() {
  local headers="$WORK_DIR/backend-app.hdr" body="$WORK_DIR/backend-app.body" code www
  code="$(fetch "$BACKEND_BASE/app" "$headers" "$body")"
  www="$(header_value "$headers" "WWW-Authenticate")"
  if [ "$code" = "401" ]; then
    case "$www" in
      [Bb][Aa][Ss][Ii][Cc]*)
        pass "backend /app returned 401 with Basic auth"
        ;;
      *)
        fail_check "backend /app returned 401 but WWW-Authenticate was '$www'"
        ;;
    esac
  else
    fail_check "backend /app returned $code (expected 401; Traefik basic auth not active)"
  fi
}

# Medusa mounts the /app admin SPA router before the API middleware stack, so
# the backend cannot set security headers on the /app HTML. This authenticated
# check proves the Traefik edge middlewares (common headers + admin CSP) cover
# it, including removal of X-Powered-By.
check_admin_app_authenticated() {
  local headers="$WORK_DIR/admin-app-auth.hdr" body="$WORK_DIR/admin-app-auth.body" code

  if ! load_admin_credentials; then
    fail_check "authenticated /app headers: no credentials in environment or $CREDENTIALS_FILE"
    return 0
  fi

  code="$(fetch_auth "$BACKEND_BASE/app" "$headers" "$body" "$GUIRUI_ADMIN_USER" "$GUIRUI_ADMIN_PASSWORD")"
  if [ "$code" = "200" ]; then
    pass "authenticated backend /app returned 200"
    require_header "$headers" "Content-Security-Policy" "default-src" "authenticated backend /app"
    require_header "$headers" "X-Frame-Options" "DENY" "authenticated backend /app"
    require_header "$headers" "Strict-Transport-Security" "max-age=31536000" "authenticated backend /app"
    require_absent_header "$headers" "X-Powered-By" "authenticated backend /app"
  else
    fail_check "authenticated backend /app returned $code (expected 200)"
  fi
}

# Unauthenticated requests to a Cloudflare Access protected URL must be
# redirected to the team's cloudflareaccess.com login, not served and not
# answered with basic auth. Usage: require_access_redirect <label> <url> [POST]
require_access_redirect() {
  local label="$1" url="$2" method="${3:-GET}"
  local headers="$WORK_DIR/access.hdr" body="$WORK_DIR/access.body" code location
  if [ "$method" = "POST" ]; then
    code="$(fetch_post "$url" "$headers" "$body" '{}')"
  else
    code="$(fetch "$url" "$headers" "$body")"
  fi
  location="$(header_value "$headers" "Location")"
  case "$code:$location" in
    30[1278]:*cloudflareaccess.com*)
      pass "$label redirects to Cloudflare Access ($code)"
      ;;
    *)
      fail_check "$label returned $code (expected a redirect to cloudflareaccess.com; Access not active for this path)"
      ;;
  esac
}

check_staging_access() {
  require_access_redirect "staging /" "$STAGING_BASE/"
  require_access_redirect "staging wholesale /" "$STAGING_WHOLESALE_BASE/"
  require_access_redirect "staging-api /app" "$STAGING_API_BASE/app"
  require_access_redirect "staging-api /auth/user/emailpass" "$STAGING_API_BASE/auth/user/emailpass" POST
}

# Paths that must NOT be behind Access: uptime checks, provider webhooks and
# the storefront's API calls. They must reach Medusa.
check_staging_access_bypass() {
  local headers="$WORK_DIR/bypass.hdr" body="$WORK_DIR/bypass.body" code location

  code="$(fetch "$STAGING_API_BASE/health" "$headers" "$body")"
  if [ "$code" = "200" ]; then
    pass "staging-api /health returned 200 (bypasses Access)"
  else
    fail_check "staging-api /health returned $code (expected 200)"
  fi

  code="$(fetch_post "$STAGING_API_BASE/hooks/payment/stripe_stripe" "$headers" "$body" '{}')"
  location="$(header_value "$headers" "Location")"
  case "$location" in
    *cloudflareaccess.com*)
      fail_check "staging-api Stripe webhook is behind Cloudflare Access (HTTP $code); payments would fail"
      ;;
    *)
      case "$code" in
        000|403|404)
          fail_check "staging-api Stripe webhook returned $code (expected a Medusa response such as 400/401)"
          ;;
        *)
          pass "staging-api Stripe webhook bypasses Access (HTTP $code; signature error expected)"
          ;;
      esac
      ;;
  esac

  code="$(fetch "$STAGING_API_BASE/store/regions" "$headers" "$body")"
  location="$(header_value "$headers" "Location")"
  case "$location" in
    *cloudflareaccess.com*)
      fail_check "staging-api /store/regions is behind Cloudflare Access (HTTP $code); the storefront would break"
      ;;
    *)
      case "$code" in
        400|401)
          pass "staging-api /store/regions bypasses Access (HTTP $code from Medusa without a publishable key)"
          ;;
        *)
          fail_check "staging-api /store/regions returned $code (expected 400 or 401 from Medusa)"
          ;;
      esac
      ;;
  esac
}

# Load the Access service token from the environment or the local file.
load_access_token() {
  if [ -n "${CF_ACCESS_CLIENT_ID:-}" ] && [ -n "${CF_ACCESS_CLIENT_SECRET:-}" ]; then
    return 0
  fi
  [ -f "$ACCESS_TOKEN_FILE" ] || return 1

  local mode
  if stat -f '%Lp' "$ACCESS_TOKEN_FILE" >/dev/null 2>&1; then
    mode="$(stat -f '%Lp' "$ACCESS_TOKEN_FILE")"
  else
    mode="$(stat -c '%a' "$ACCESS_TOKEN_FILE")"
  fi
  if [ "$mode" != "600" ]; then
    printf 'WARN    %s has mode %s (expected 600); fix with: chmod 600 %s\n' \
      "$ACCESS_TOKEN_FILE" "$mode" "$ACCESS_TOKEN_FILE"
  fi

  # shellcheck disable=SC1090
  . "$ACCESS_TOKEN_FILE"
  [ -n "${CF_ACCESS_CLIENT_ID:-}" ] && [ -n "${CF_ACCESS_CLIENT_SECRET:-}" ]
}

# With the CI service token, staging is reachable and carries the security
# headers. The token goes to curl on stdin (-K -) so it is not in the process
# list, and is never printed.
check_staging_authenticated() {
  local headers="$WORK_DIR/staging-auth.hdr" body="$WORK_DIR/staging-auth.body" code

  if ! load_access_token; then
    known_blocker "authenticated staging /us: no CF_ACCESS_CLIENT_ID/CF_ACCESS_CLIENT_SECRET in environment or $ACCESS_TOKEN_FILE"
    return 0
  fi

  code="$(printf 'header = "CF-Access-Client-Id: %s"\nheader = "CF-Access-Client-Secret: %s"\n' \
    "$CF_ACCESS_CLIENT_ID" "$CF_ACCESS_CLIENT_SECRET" \
    | curl -sS --max-time 30 -K - -D "$headers" -o "$body" -w '%{http_code}' \
      "$STAGING_BASE/us" 2>"$WORK_DIR/curl.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  if [ "$code" = "200" ]; then
    pass "staging /us with the Access service token returned 200"
    require_security_headers "$headers" "staging /us"
  else
    fail_check "staging /us with the Access service token returned $code (expected 200)"
  fi
}

check_security_txt() {
  local headers="$WORK_DIR/security-txt.hdr" body="$WORK_DIR/security-txt.body" code content_type
  code="$(fetch "$STORE_BASE/.well-known/security.txt" "$headers" "$body")"
  content_type="$(header_value "$headers" "Content-Type")"
  if [ "$code" != "200" ]; then
    fail_check "security.txt returned $code (expected 200)"
    return 0
  fi
  case "$(printf '%s' "$content_type" | tr '[:upper:]' '[:lower:]')" in
    text/plain*)
      pass "security.txt returned 200 text/plain"
      ;;
    *)
      fail_check "security.txt returned 200 but Content-Type was '$content_type'"
      ;;
  esac
}

check_http_redirect() {
  local base host headers body code location idx=0
  for base in "$STORE_BASE" "$WHOLESALE_BASE" "$STAGING_WHOLESALE_BASE"; do
    idx=$((idx + 1))
    host="${base#https://}"
    headers="$WORK_DIR/http-${idx}.hdr"
    body="$WORK_DIR/http-${idx}.body"
    code="$(fetch "http://${host}/" "$headers" "$body")"
    location="$(header_value "$headers" "Location")"
    if [ "$code" = "301" ] || [ "$code" = "308" ]; then
      case "$(printf '%s' "$location" | tr '[:upper:]' '[:lower:]')" in
        https://*)
          pass "HTTP redirect for $host returned $code to $location"
          ;;
        *)
          fail_check "HTTP redirect for $host returned $code but Location was '$location'"
          ;;
      esac
    else
      fail_check "HTTP request for $host returned $code (expected 301 or 308)"
    fi
  done
}

check_direct_origin() {
  local body="$WORK_DIR/origin.body" err="$WORK_DIR/origin.err" code
  # -k is intentional: this checks whether the origin serves the app
  # directly, not whether its certificate chain is trusted. Without it, a
  # certificate error would look like a blocked origin and produce a false pass.
  code="$(curl -k -sS --connect-timeout 8 --max-time 20 \
    --resolve "${STORE_BASE#https://}:443:$ORIGIN_IP" \
    -o "$body" -w '%{http_code}' "$STORE_BASE/us" 2>"$err" || true)"
  if [ -z "$code" ] || [ "$code" = "000" ]; then
    pass "direct origin blocked (connection failed or timed out)"
  elif [ "$code" = "403" ]; then
    pass "direct origin returned 403"
  else
    fail_check "direct origin returned $code (expected 403 or a blocked connection)"
  fi
}

# Origin-bypass defence: someone who points their own Cloudflare zone at this
# origin has no valid Access JWT, so the Traefik forwardAuth verifier must
# refuse them. Run over Tailscale so the request passes the IP allowlist and is
# actually judged by the verifier. Off Tailscale the connection fails and the
# check is reported as BLOCKED. -k: the assertion is about the verifier, not
# about certificate trust.
check_staging_origin_jwt() {
  local host="${STAGING_BASE#https://}" label code
  local -a extra
  for label in "no JWT" "bogus JWT"; do
    extra=()
    if [ "$label" = "bogus JWT" ]; then
      extra=(-H 'Cf-Access-Jwt-Assertion: x.y.z')
    fi
    code="$(curl -k -sS --connect-timeout 8 --max-time 20 \
      --resolve "${host}:443:${TAILSCALE_ORIGIN_IP}" \
      ${extra[@]+"${extra[@]}"} \
      -o "$WORK_DIR/origin-jwt.body" -w '%{http_code}' \
      "$STAGING_BASE/us" 2>"$WORK_DIR/origin-jwt.err" || true)"
    case "$code" in
      ''|000)
        known_blocker "staging origin with $label: $TAILSCALE_ORIGIN_IP unreachable (is Tailscale up?)"
        ;;
      403)
        pass "staging origin with $label returned 403"
        ;;
      *)
        fail_check "staging origin with $label returned $code (expected 403 from the Access verifier)"
        ;;
    esac
  done
}

check_webhook_exception_public() {
  local headers="$WORK_DIR/webhook-public.hdr" body="$WORK_DIR/webhook-public.body" code
  code="$(fetch_post "$BACKEND_BASE/hooks/payment/stripe_stripe" "$headers" "$body" '{}')"
  case "$code" in
    000)
      fail_check "public Stripe webhook endpoint could not be reached"
      ;;
    403)
      fail_check "public Stripe webhook endpoint returned 403; the IP allowlist is blocking /hooks"
      ;;
    404)
      fail_check "public Stripe webhook endpoint returned 404; check the Medusa route path"
      ;;
    *)
      pass "public Stripe webhook path is not IP-blocked (HTTP $code; provider signature error expected)"
      ;;
  esac
}

# The webhook exception must also work when Stripe/Faire connect directly to
# the origin instead of through Cloudflare. -k avoids treating a certificate
# trust problem as an unreachable origin; the assertion is about the Traefik
# IP allowlist, not certificate validation.
check_webhook_exception_direct() {
  local headers="$WORK_DIR/webhook-direct.hdr" body="$WORK_DIR/webhook-direct.body" code
  local host="${BACKEND_BASE#https://}"
  code="$(curl -k -sS --connect-timeout 8 --max-time 20 -X POST \
    -H 'Content-Type: application/json' --data '{}' \
    --resolve "${host}:443:${ORIGIN_IP}" \
    -D "$headers" -o "$body" -w '%{http_code}' \
    "$BACKEND_BASE/hooks/payment/stripe_stripe" 2>"$WORK_DIR/webhook-direct.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  case "$code" in
    000)
      fail_check "direct-origin Stripe webhook could not be reached"
      ;;
    403)
      fail_check "direct-origin Stripe webhook returned 403; the IP allowlist is blocking /hooks at the origin"
      ;;
    404)
      fail_check "direct-origin Stripe webhook returned 404; check the Medusa route path"
      ;;
    *)
      pass "direct-origin Stripe webhook path is not IP-blocked (HTTP $code; provider signature error expected)"
      ;;
  esac
}

tls_line() {
  local file="$1" pattern="$2"
  grep -m 1 -E "$pattern" "$file" 2>/dev/null || true
}

check_tls_with_testssl() {
  local output="$WORK_DIR/testssl.txt"
  local testssl_bin args=()

  testssl_bin="$(command -v testssl.sh || command -v testssl || true)"
  [ -n "$testssl_bin" ] || return 1

  local help_output
  help_output="$("$testssl_bin" --help 2>&1 || true)"
  if [[ "$help_output" == *"--fast"* ]]; then
    args=(--fast --quiet --color 0)
  else
    # 3.x removed --fast. Protocols + standard cipher categories + SWEET32
    # cover TLS 1.0/1.1, 3DES, and SWEET32 without a full scan.
    args=(-p -s -W --quiet --color 0)
  fi

  if ! "$testssl_bin" "${args[@]}" "$STORE_BASE" > "$output" 2>&1; then
    # testssl exits non-zero when it finds issues; the output is still usable.
    :
  fi

  local tls10 tls11 des sweet32 blockers=0
  tls10="$(tls_line "$output" '^[[:space:]]*TLS 1[[:space:]]')"
  tls11="$(tls_line "$output" '^[[:space:]]*TLS 1\.1[[:space:]]')"
  des="$(tls_line "$output" '3DES|Triple DES|DES-CBC3')"
  sweet32="$(tls_line "$output" 'SWEET32 \(CVE')"

  if [ -z "$tls10" ] || [ -z "$tls11" ] || [ -z "$des" ] || [ -z "$sweet32" ]; then
    known_blocker "edge TLS: testssl output incomplete; cannot confirm all of TLS 1.0/1.1, 3DES, SWEET32"
    return 0
  fi

  case "$tls10" in
    *"not offered"*) pass "edge TLS: TLS 1.0 not offered" ;;
    *offered*) known_blocker "edge TLS: TLS 1.0 still offered (apply Cloudflare min TLS 1.2)"; blockers=$((blockers + 1)) ;;
    *) known_blocker "edge TLS: TLS 1.0 result unclear ('$tls10')"; blockers=$((blockers + 1)) ;;
  esac

  case "$tls11" in
    *"not offered"*) pass "edge TLS: TLS 1.1 not offered" ;;
    *offered*) known_blocker "edge TLS: TLS 1.1 still offered (apply Cloudflare min TLS 1.2)"; blockers=$((blockers + 1)) ;;
    *) known_blocker "edge TLS: TLS 1.1 result unclear ('$tls11')"; blockers=$((blockers + 1)) ;;
  esac

  case "$des" in
    *"not vulnerable"*|*"not offered"*) pass "edge TLS: 3DES not offered/vulnerable" ;;
    *VULNERABLE*|*vulnerable*|*offered*) known_blocker "edge TLS: 3DES is offered ($des)"; blockers=$((blockers + 1)) ;;
    *) known_blocker "edge TLS: 3DES result unclear ('$des')"; blockers=$((blockers + 1)) ;;
  esac

  case "$sweet32" in
    *"not vulnerable"*) pass "edge TLS: SWEET32 not vulnerable" ;;
    *VULNERABLE*|*vulnerable*) known_blocker "edge TLS: SWEET32 vulnerable ($sweet32)"; blockers=$((blockers + 1)) ;;
    *) known_blocker "edge TLS: SWEET32 result unclear ('$sweet32')"; blockers=$((blockers + 1)) ;;
  esac

  if [ "$blockers" -ne 0 ]; then
    printf '        Edge TLS remediation requires the Cloudflare zone settings: infra/cloudflare/secure-zone.sh --apply\n'
  fi
  return 0
}

openssl_probe() {
  local flag="$1" out lower
  out="$(openssl s_client -connect "${STORE_BASE#https://}:443" \
    -servername "${STORE_BASE#https://}" "$flag" </dev/null 2>&1 || true)"
  lower="$(printf '%s' "$out" | tr '[:upper:]' '[:lower:]')"

  if [[ "$out" =~ Protocol[[:space:]]*:[[:space:]]*TLSv1 ]]; then
    printf 'offered'
  elif [[ "$lower" == *"alert protocol version"* ]] \
    || [[ "$lower" == *"handshake failure"* ]] \
    || [[ "$lower" == *"wrong version number"* ]]; then
    printf 'not-offered'
  else
    # "no protocols available" / "unsupported protocol" usually means this
    # client build refuses the legacy protocol, not that the server accepted
    # it. Never treat that as a pass.
    printf 'unknown'
  fi
}

check_tls_with_openssl() {
  local tls10 tls11 blockers=0
  command -v openssl >/dev/null 2>&1 || die "neither testssl.sh nor openssl is available"

  tls10="$(openssl_probe -tls1)"
  tls11="$(openssl_probe -tls1_1)"

  case "$tls10" in
    not-offered) pass "edge TLS: TLS 1.0 not offered (openssl fallback)" ;;
    offered) known_blocker "edge TLS: TLS 1.0 still offered (openssl fallback)"; blockers=$((blockers + 1)) ;;
    *) known_blocker "edge TLS: could not determine TLS 1.0 with this openssl build"; blockers=$((blockers + 1)) ;;
  esac

  case "$tls11" in
    not-offered) pass "edge TLS: TLS 1.1 not offered (openssl fallback)" ;;
    offered) known_blocker "edge TLS: TLS 1.1 still offered (openssl fallback)"; blockers=$((blockers + 1)) ;;
    *) known_blocker "edge TLS: could not determine TLS 1.1 with this openssl build"; blockers=$((blockers + 1)) ;;
  esac

  known_blocker "edge TLS: testssl.sh unavailable; 3DES/SWEET32 were not measured"
  blockers=$((blockers + 1))

  if [ "$blockers" -ne 0 ]; then
    printf '        Edge TLS remediation requires the Cloudflare zone settings: infra/cloudflare/secure-zone.sh --apply\n'
  fi
  return 0
}

check_tls() {
  if ! check_tls_with_testssl; then
    check_tls_with_openssl
  fi
}

check_other_service() {
  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$OTHER_SERVICE" 2>"$WORK_DIR/other.err" || true)"
  if [ -z "$code" ]; then
    code="000"
  fi
  if [ "$code" != "000" ] && [ "$code" -lt 500 ]; then
    pass "unrelated service $OTHER_SERVICE returned $code (<500)"
  else
    fail_check "unrelated service $OTHER_SERVICE returned $code (expected <500)"
  fi
}

load_admin_credentials() {
  if [ -n "${GUIRUI_ADMIN_USER:-}" ] && [ -n "${GUIRUI_ADMIN_PASSWORD:-}" ]; then
    return 0
  fi
  [ -f "$CREDENTIALS_FILE" ] || return 1

  local mode
  if stat -f '%Lp' "$CREDENTIALS_FILE" >/dev/null 2>&1; then
    mode="$(stat -f '%Lp' "$CREDENTIALS_FILE")"
  else
    mode="$(stat -c '%a' "$CREDENTIALS_FILE")"
  fi
  if [ "$mode" != "600" ]; then
    printf 'WARN    %s has mode %s (expected 600); fix with: chmod 600 %s\n' \
      "$CREDENTIALS_FILE" "$mode" "$CREDENTIALS_FILE"
  fi

  # shellcheck disable=SC1090
  . "$CREDENTIALS_FILE"
  [ -n "${GUIRUI_ADMIN_USER:-}" ] && [ -n "${GUIRUI_ADMIN_PASSWORD:-}" ]
}

check_rate_limit() {
  if ! load_admin_credentials; then
    fail_check "--rate-limit requested but no credentials found in environment or $CREDENTIALS_FILE"
    return 0
  fi
  if ! command -v openssl >/dev/null 2>&1; then
    fail_check "--rate-limit requires openssl for random email generation"
    return 0
  fi

  local hit=false attempt email code body
  printf '        Sending 6 authenticated requests to %s/auth/user/emailpass\n' "$BACKEND_BASE"
  for attempt in 1 2 3 4 5 6; do
    email="ratelimit-$(openssl rand -hex 8)@example.com"
    code="$(curl -sS --max-time 20 -u "${GUIRUI_ADMIN_USER}:${GUIRUI_ADMIN_PASSWORD}" \
      -H 'Content-Type: application/json' \
      --data "{\"email\":\"$email\",\"password\":\"invalid\"}" \
      -o "$WORK_DIR/ratelimit.body" -w '%{http_code}' \
      "$BACKEND_BASE/auth/user/emailpass" 2>"$WORK_DIR/ratelimit.err" || true)"
    if [ -z "$code" ]; then
      code="000"
    fi
    printf '        request %d: HTTP %s\n' "$attempt" "$code"
    if [ "$code" = "429" ]; then
      hit=true
    fi
  done

  if [ "$hit" = "true" ]; then
    pass "rate limit returned at least one 429"
  else
    fail_check "rate limit did not return 429 in 6 requests (check Traefik/backend limits)"
  fi
}

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

main() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --rate-limit)
        RUN_RATE_LIMIT=true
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

  printf 'Guirui security verification\n'
  printf 'Storefront:        %s\n' "$STORE_BASE"
  printf 'Wholesale:         %s\n' "$WHOLESALE_BASE"
  printf 'Backend:           %s\n' "$BACKEND_BASE"
  printf 'Staging:           %s\n' "$STAGING_BASE"
  printf 'Staging wholesale: %s\n' "$STAGING_WHOLESALE_BASE"
  printf 'Staging API:       %s\n\n' "$STAGING_API_BASE"

  check_storefront
  printf '\n'
  check_wholesale
  printf '\n'
  check_backend_health
  printf '\n'
  check_backend_admin
  printf '\n'
  check_admin_app_authenticated
  printf '\n'
  check_staging_access
  printf '\n'
  check_staging_access_bypass
  printf '\n'
  check_staging_authenticated
  printf '\n'
  check_security_txt
  printf '\n'
  check_http_redirect
  printf '\n'
  check_direct_origin
  printf '\n'
  check_staging_origin_jwt
  printf '\n'
  check_webhook_exception_public
  printf '\n'
  check_webhook_exception_direct
  printf '\n'
  check_tls
  printf '\n'
  check_other_service

  if [ "$RUN_RATE_LIMIT" = "true" ]; then
    printf '\n'
    check_rate_limit
  fi

  printf '\nSummary: %d passed, %d failed, %d known blockers\n' \
    "$PASS_COUNT" "$FAIL_COUNT" "$BLOCK_COUNT"

  if [ "$FAIL_COUNT" -gt 0 ]; then
    exit 1
  fi
  if [ "$BLOCK_COUNT" -gt 0 ]; then
    exit 2
  fi
  exit 0
}

main "$@"
