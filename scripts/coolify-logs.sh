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

DEPLOYMENT_JSON=$(curl -s -S --max-time 30 "${API}/deployments/${DEPLOYMENT_UUID}" "${AUTH[@]}")

echo "::group::Coolify deployment log (${DEPLOYMENT_UUID}, last 150 visible lines)"
printf '%s' "$DEPLOYMENT_JSON" \
  | jq -r '(.logs // "[]") | fromjson? // [] | map(select(.hidden != true)) | .[-150:][] | "[\(.type // "")] \(.output // "")"'
echo "::endgroup::"

# A full build log can push the disk error far above the last 150 lines, so
# search every visible line. Only a yes/no is printed, never the log text.
VISIBLE_OUTPUT=$(printf '%s' "$DEPLOYMENT_JSON" \
  | jq -r '(.logs // "[]") | fromjson? // [] | map(select(.hidden != true)) | .[] | .output // ""')
if grep -qF "no space left on device" <<< "$VISIBLE_OUTPUT"; then
  echo "::error::The Coolify host's disk is full (no space left on device). This is not a code problem. Free space on the host (for example, run \`docker builder prune -af\` on the host to remove inactive build cache), then re-run only the failed job."
fi

if [ -n "$RESOURCE_UUID" ]; then
  echo "::group::Recent container logs"
  curl -s -S --max-time 30 "${API}/applications/${RESOURCE_UUID}/logs?lines=150" "${AUTH[@]}" \
    | jq -r '.logs // .message // .' | tail -n 150
  echo "::endgroup::"
fi
