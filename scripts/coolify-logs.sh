#!/usr/bin/env bash
# Print what Coolify knows about a deployment: the resource's container
# status, the deployment log (lines Coolify marks hidden are skipped, as they
# can carry secrets) and recent container logs.
#
# Usage: COOLIFY_URL=... COOLIFY_TOKEN=... scripts/coolify-logs.sh <deployment-uuid> [resource-uuid]
set -uo pipefail

DEPLOYMENT_UUID="${1:?deployment uuid required}"
RESOURCE_UUID="${2:-}"
API="${COOLIFY_URL%/}/api/v1"
AUTH=(-H "Authorization: Bearer ${COOLIFY_TOKEN}" -H "Accept: application/json")

if [ -n "$RESOURCE_UUID" ]; then
  echo "::group::Coolify resource status"
  curl -s -S --max-time 30 "${API}/applications/${RESOURCE_UUID}" "${AUTH[@]}" \
    | jq -r '"status: \(.status // "unknown")"'
  echo "::endgroup::"
fi

echo "::group::Coolify deployment log (${DEPLOYMENT_UUID}, last 150 visible lines)"
curl -s -S --max-time 30 "${API}/deployments/${DEPLOYMENT_UUID}" "${AUTH[@]}" \
  | jq -r '(.logs // "[]") | fromjson? // [] | map(select(.hidden != true)) | .[-150:][] | "[\(.type // "")] \(.output // "")"'
echo "::endgroup::"

if [ -n "$RESOURCE_UUID" ]; then
  echo "::group::Recent container logs"
  curl -s -S --max-time 30 "${API}/applications/${RESOURCE_UUID}/logs?lines=150" "${AUTH[@]}" \
    | jq -r '.logs // .message // .' | tail -n 150
  echo "::endgroup::"
fi
