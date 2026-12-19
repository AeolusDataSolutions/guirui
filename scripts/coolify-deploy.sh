#!/usr/bin/env bash
# Deploy a Coolify resource and wait until the build and rollout finish.
#
# Usage: COOLIFY_URL=... COOLIFY_TOKEN=... scripts/coolify-deploy.sh <resource-uuid> [label]
#
# Coolify builds the branch configured on the resource (main for production,
# staging for staging), runs the one-shot migrator (database migrations and
# catalog release scripts), then restarts backend, worker and storefront.
set -euo pipefail

UUID="${1:-}"
LABEL="${2:-deployment}"
: "${COOLIFY_URL:?COOLIFY_URL is not set}"
: "${COOLIFY_TOKEN:?COOLIFY_TOKEN is not set}"
if [ -z "$UUID" ]; then
  echo "::error::No Coolify resource UUID given for the ${LABEL}."
  exit 1
fi

API="${COOLIFY_URL%/}/api/v1"
AUTH=(-H "Authorization: Bearer ${COOLIFY_TOKEN}" -H "Accept: application/json")

echo "Triggering Coolify ${LABEL}..."
# Coolify v4 only accepts POST on /deploy (GET returns 405).
RESPONSE=$(curl -s -S --max-time 30 --retry 3 --retry-delay 5 -w "\n%{http_code}" \
  -X POST "${API}/deploy?uuid=${UUID}&force=false" "${AUTH[@]}")
HTTP_STATUS=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')
echo "Coolify response (${HTTP_STATUS}): ${BODY}"
if [ "$HTTP_STATUS" -lt 200 ] || [ "$HTTP_STATUS" -ge 300 ]; then
  echo "::error::Coolify ${LABEL} trigger failed with status ${HTTP_STATUS}"
  exit 1
fi

DEPLOYMENT_UUID=$(echo "$BODY" | jq -r '.deployments[0].deployment_uuid // empty')
if [ -z "$DEPLOYMENT_UUID" ]; then
  echo "Coolify did not return a deployment id; not waiting for the rollout."
  exit 0
fi

# A single status poll can fail on a timeout, a gateway error or a non-JSON body.
# Those are retried; only a run of consecutive failures ends the script.
MAX_POLL_FAILURES=3
POLL_RETRY_DELAY=5
POLL_FAILURES=0
POLL_STATUS=""
POLL_UPDATED_AT=""
POLL_DETAIL=""

# A healthy build keeps writing log lines, which moves updated_at. A deployment that
# died while still in_progress stops moving. STALL_POLLS is how many checks in a row
# may show in_progress with the same updated_at before the job gives up. The default
# of 60 is about 20 minutes at 20-second checks.
STALL_POLLS="${STALL_POLLS:-60}"
if ! [[ "$STALL_POLLS" =~ ^[1-9][0-9]*$ ]]; then
  echo "::error::STALL_POLLS must be a positive whole number (got: ${STALL_POLLS})"
  exit 1
fi
STALL_COUNT=0
LAST_UPDATED_AT=""

# Sets POLL_STATUS on success. Returns 1 (with POLL_DETAIL set) on any failed poll.
poll_once() {
  local raw http_code body
  raw=$(curl -s -S --max-time 45 --retry 3 --retry-delay 5 -w "\n%{http_code}" \
    "${API}/deployments/${DEPLOYMENT_UUID}" "${AUTH[@]}") || {
    POLL_DETAIL="request failed or timed out"
    return 1
  }
  http_code=$(printf '%s\n' "$raw" | tail -n1)
  body=$(printf '%s\n' "$raw" | sed '$d')
  if [ "$http_code" != "200" ]; then
    POLL_DETAIL="HTTP ${http_code}"
    return 1
  fi
  POLL_STATUS=$(printf '%s' "$body" | jq -r '.status // "unknown"') || {
    POLL_DETAIL="HTTP 200 with an unreadable body"
    return 1
  }
  # Empty if the API ever omits the field; the stall check is then skipped.
  POLL_UPDATED_AT=$(printf '%s' "$body" | jq -r '.updated_at // ""' 2> /dev/null) || POLL_UPDATED_AT=""
}

# Poll for up to 30 minutes so a failed build or migration turns the job red.
for i in $(seq 1 90); do
  if ! poll_once; then
    POLL_FAILURES=$((POLL_FAILURES + 1))
    echo "[$i] ${LABEL} ${DEPLOYMENT_UUID}: status check failed (${POLL_DETAIL}), failure ${POLL_FAILURES} of ${MAX_POLL_FAILURES} in a row"
    if [ "$POLL_FAILURES" -ge "$MAX_POLL_FAILURES" ]; then
      echo "::error::Coolify ${LABEL} ${DEPLOYMENT_UUID}: ${MAX_POLL_FAILURES} status checks in a row failed; giving up."
      exit 1
    fi
    sleep "$POLL_RETRY_DELAY"
    continue
  fi
  POLL_FAILURES=0
  STATUS="$POLL_STATUS"
  echo "[$i] ${LABEL} ${DEPLOYMENT_UUID}: ${STATUS}"
  if [ "$STATUS" = "in_progress" ] && [ -n "$POLL_UPDATED_AT" ]; then
    if [ "$POLL_UPDATED_AT" = "$LAST_UPDATED_AT" ]; then
      STALL_COUNT=$((STALL_COUNT + 1))
    else
      STALL_COUNT=0
    fi
    LAST_UPDATED_AT="$POLL_UPDATED_AT"
    if [ "$STALL_COUNT" -ge "$STALL_POLLS" ]; then
      echo "::error::Coolify ${LABEL} ${DEPLOYMENT_UUID} has shown in_progress for ${STALL_POLLS} checks with no change (updated_at ${LAST_UPDATED_AT}), so it is treated as stalled. Cancel it in Coolify before redeploying."
      "$(dirname "$0")/coolify-logs.sh" "$DEPLOYMENT_UUID" "$UUID" || true
      exit 1
    fi
  else
    STALL_COUNT=0
    LAST_UPDATED_AT=""
  fi
  case "$STATUS" in
    finished)
      echo "Coolify ${LABEL} finished."
      # Keep the id so a failing smoke test can print this deployment's logs.
      if [ -n "${GITHUB_OUTPUT:-}" ]; then
        echo "deployment_uuid=${DEPLOYMENT_UUID}" >> "$GITHUB_OUTPUT"
      fi
      exit 0
      ;;
    failed|cancelled*|error)
      echo "::error::Coolify ${LABEL} ${DEPLOYMENT_UUID} ended with status ${STATUS}."
      "$(dirname "$0")/coolify-logs.sh" "$DEPLOYMENT_UUID" "$UUID" || true
      exit 1
      ;;
  esac
  sleep 20
done

echo "::error::Timed out waiting for Coolify ${LABEL} ${DEPLOYMENT_UUID}."
exit 1
