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

# Poll for up to 30 minutes so a failed build or migration turns the job red.
for i in $(seq 1 90); do
  STATUS=$(curl -s -S --max-time 45 --retry 3 --retry-delay 5 "${API}/deployments/${DEPLOYMENT_UUID}" "${AUTH[@]}" 2>/dev/null \
    | jq -r '.status // "unknown"' || echo "in_progress")
  echo "[$i] ${LABEL} ${DEPLOYMENT_UUID}: ${STATUS}"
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
