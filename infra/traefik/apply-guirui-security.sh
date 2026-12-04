#!/usr/bin/env bash
#
# Apply or roll back the guirui Traefik security configuration.
#
# What it does:
#   1. Generates a basic-auth user file once (credentials stay local, mode 600).
#   2. Installs or refreshes the staging Cloudflare Access verifier container
#      (guirui-access-verifier) so the forwardAuth target exists before Traefik
#      routes to it. Reads infra/traefik/staging-access.env, copies it and
#      access-verifier/server.mjs to the host, recreates the container only
#      when their checksum changed, and waits for /healthz. If the verifier is
#      not healthy, the YAML is NOT installed.
#   3. Copies guirui-security.yaml to a temporary path on the host, backs up any
#      existing file, then atomically moves the new file into the dynamic dir.
#   4. Relies on the Traefik file watcher (no Coolify/proxy restart).
#   5. Checks coolify-proxy logs for parse errors and automatically restores the
#      previous file if guirui-security.yaml is rejected.
#
# Usage:
#   ./apply-guirui-security.sh              # apply or idempotently update
#   ./apply-guirui-security.sh --rollback   # remove the YAML, keep the users
#                                           # file and the verifier container
#   ./apply-guirui-security.sh --help
#
# Environment overrides:
#   REMOTE          default root@100.108.164.107
#   DYNAMIC_DIR     default /data/coolify/proxy/dynamic
#   AUTH_FILE       default guirui-admin-users
#   VERIFIER_DIR    default /data/guirui/access-verifier (host dir for the
#                   verifier files; also --verifier-dir)
#   GUIRUI_ADMIN_USER       default guirui-admin (only used on first generation)
#   GUIRUI_ADMIN_PASSWORD   optional; otherwise a random 24-character password
#                           is generated and saved to ~/.guirui-security-credentials
#
# Prerequisite: run infra/cloudflare/staging-access.mjs --apply first. It
# writes infra/traefik/staging-access.env (CF_ACCESS_TEAM_DOMAIN, CF_ACCESS_AUD).
#
# Only guirui hostnames are affected. Existing Docker routers remain the
# fallback, so deleting the YAML restores the previous behavior. --rollback
# leaves the verifier container running; it is harmless when unused.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
YAML_SRC="$SCRIPT_DIR/guirui-security.yaml"
VERIFIER_SRC="$SCRIPT_DIR/access-verifier/server.mjs"
ACCESS_ENV_SRC="$SCRIPT_DIR/staging-access.env"

REMOTE="${REMOTE:-root@100.108.164.107}"
DYNAMIC_DIR="${DYNAMIC_DIR:-/data/coolify/proxy/dynamic}"
AUTH_FILE="${AUTH_FILE:-guirui-admin-users}"
VERIFIER_DIR="${VERIFIER_DIR:-/data/guirui/access-verifier}"
VERIFIER_NAME="guirui-access-verifier"
VERIFIER_IMAGE="node:22-alpine"
VERIFIER_NETWORK="coolify"

TARGET_REMOTE="$DYNAMIC_DIR/guirui-security.yaml"
AUTH_FILE_REMOTE="$DYNAMIC_DIR/$AUTH_FILE"
CREDENTIALS_FILE="${HOME}/.guirui-security-credentials"

SSH_OPTS=(-o ConnectTimeout=15 -o LogLevel=ERROR)
SCP_OPTS=(-q -o ConnectTimeout=15 -o LogLevel=ERROR)

LOCAL_TMP=""
REMOTE_TMP=""
REMOTE_TMP_PENDING=false

usage() {
  sed -n '2,41p' "$0" | sed 's/^# \{0,1\}//'
}

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

cleanup() {
  if [ -n "${LOCAL_TMP:-}" ] && [ -f "$LOCAL_TMP" ]; then
    rm -f "$LOCAL_TMP"
  fi
  if [ "${REMOTE_TMP_PENDING:-false}" = "true" ] && [ -n "${REMOTE_TMP:-}" ]; then
    ssh -o ConnectTimeout=5 -o LogLevel=ERROR "$REMOTE" "rm -f '$REMOTE_TMP'" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

remote() {
  ssh "${SSH_OPTS[@]}" "$REMOTE" "$@"
}

copy_to_remote() {
  scp "${SCP_OPTS[@]}" "$1" "$REMOTE:$2"
}

preflight_remote() {
  local cmd
  for cmd in ssh curl; do
    command -v "$cmd" >/dev/null 2>&1 || die "required command not found: $cmd"
  done
  remote true || die "cannot SSH to $REMOTE (is Tailscale up and the key loaded?)"
  remote "test -d '$DYNAMIC_DIR'" || die "dynamic directory not found on $REMOTE: $DYNAMIC_DIR"
}

require_apply_tools() {
  local cmd
  for cmd in scp openssl; do
    command -v "$cmd" >/dev/null 2>&1 || die "required command not found: $cmd"
  done
  [ -f "$YAML_SRC" ] || die "configuration file not found: $YAML_SRC"
  [ -f "$VERIFIER_SRC" ] || die "verifier source not found: $VERIFIER_SRC"
  [ -f "$ACCESS_ENV_SRC" ] || die "$ACCESS_ENV_SRC not found; run infra/cloudflare/staging-access.mjs --apply first"
}

# 24 hex characters. Deliberately avoids
# `openssl rand -base64 32 | tr -dc ... | head -c 24`, whose `head` can
# SIGPIPE the upstream commands and fail the script under `set -o pipefail`.
generate_password() {
  openssl rand -hex 12
}

hash_password() {
  # -stdin keeps the password out of the process list. openssl consumes all
  # input, so this pipeline cannot SIGPIPE the writer.
  printf '%s' "$1" | openssl passwd -apr1 -stdin
}

write_credentials() {
  local user="$1" pass="$2"
  (
    umask 077
    {
      printf 'GUIRUI_ADMIN_USER=%q\n' "$user"
      printf 'GUIRUI_ADMIN_PASSWORD=%q\n' "$pass"
    } > "$CREDENTIALS_FILE"
  )
  chmod 600 "$CREDENTIALS_FILE"
}

# Source the local credentials file if present. Returns non-zero when absent.
load_credentials() {
  [ -f "$CREDENTIALS_FILE" ] || return 1
  chmod 600 "$CREDENTIALS_FILE" 2>/dev/null || true
  # shellcheck disable=SC1090
  . "$CREDENTIALS_FILE"
  : "${GUIRUI_ADMIN_USER:?credentials file is missing GUIRUI_ADMIN_USER}"
  : "${GUIRUI_ADMIN_PASSWORD:?credentials file is missing GUIRUI_ADMIN_PASSWORD}"
}

install_auth_file() {
  local user="$1" pass="$2"
  local hash tmp_remote

  if ! hash="$(hash_password "$pass")"; then
    die "openssl passwd -apr1 -stdin failed; OpenSSL with stdin support is required"
  fi
  [ -n "$hash" ] || die "failed to generate the basic-auth password hash"

  LOCAL_TMP="$(mktemp "${TMPDIR:-/tmp}/guirui-admin-users.XXXXXX")"
  chmod 600 "$LOCAL_TMP"
  printf '%s:%s\n' "$user" "$hash" > "$LOCAL_TMP"

  tmp_remote="$DYNAMIC_DIR/.$AUTH_FILE.tmp.$$"
  copy_to_remote "$LOCAL_TMP" "$tmp_remote" || die "failed to copy the users file to $REMOTE"
  remote "chmod 0644 '$tmp_remote' && mv -f '$tmp_remote' '$AUTH_FILE_REMOTE'" \
    || die "failed to install $AUTH_FILE_REMOTE"

  rm -f "$LOCAL_TMP"
  LOCAL_TMP=""
}

ensure_auth_file() {
  if remote "test -f '$AUTH_FILE_REMOTE'"; then
    remote "chmod 0644 '$AUTH_FILE_REMOTE'" || die "failed to set mode 644 on $AUTH_FILE_REMOTE"
    printf 'Basic-auth user file already present at %s; credentials left unchanged.\n' "$AUTH_FILE_REMOTE"
    if [ ! -f "$CREDENTIALS_FILE" ]; then
      printf 'WARNING: %s was not found. Keep the existing password or verification will fail.\n' \
        "$CREDENTIALS_FILE" >&2
    fi
    return 0
  fi

  local admin_user password

  if load_credentials; then
    admin_user="$GUIRUI_ADMIN_USER"
    password="$GUIRUI_ADMIN_PASSWORD"
    printf 'Using existing credentials from %s.\n' "$CREDENTIALS_FILE"
  else
    admin_user="${GUIRUI_ADMIN_USER:-guirui-admin}"
    password="${GUIRUI_ADMIN_PASSWORD:-}"
    if [ -z "$password" ]; then
      password="$(generate_password)"
    fi
    write_credentials "$admin_user" "$password"
    printf 'Wrote basic-auth credentials to %s (mode 600).\n' "$CREDENTIALS_FILE"
  fi

  install_auth_file "$admin_user" "$password"
  printf 'Installed basic-auth user %s at %s (mode 644).\n' "$admin_user" "$AUTH_FILE_REMOTE"
}

# Return 0 when a log line both mentions guirui-security.yaml and an error.
is_parse_error() {
  printf '%s\n' "$1" | awk '
    /guirui-security\.yaml/ &&
    /([Ee]rror|[Ff]ailed|[Ii]nvalid|[Cc]annot|[Uu]nable|[Pp]arse)/ {
      found = 1
    }
    END { exit(found ? 0 : 1) }
  '
}

verify_public_routes() {
  local url code attempt failed=0
  for url in "https://guiruimatcha.com/us" "https://backend.guiruimatcha.com/health"; do
    local ok=false
    for attempt in 1 2 3 4 5; do
      code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "$url" 2>/dev/null || true)"
      if [ "$code" = "200" ]; then
        ok=true
        break
      fi
      sleep 2
    done
    if [ "$ok" = "true" ]; then
      printf 'OK    %s returned 200 after rollback\n' "$url"
    else
      printf 'FAIL  %s did not return 200 after rollback (last status: %s)\n' "$url" "${code:-none}" >&2
      failed=1
    fi
  done
  return "$failed"
}

# Print the value of KEY from a KEY=value env file (last occurrence wins).
# The file is parsed, never sourced. Surrounding whitespace and CR are removed.
env_file_value() {
  local key="$1" file="$2"
  grep -E "^${key}=" "$file" | tail -n 1 | cut -d= -f2- | tr -d '\r' \
    | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' || true
}

# Fail before touching the host if the Access settings are missing or malformed.
# docker --env-file does not strip quotes, so quoted values are rejected too.
validate_access_env() {
  local team aud
  team="$(env_file_value CF_ACCESS_TEAM_DOMAIN "$ACCESS_ENV_SRC")"
  aud="$(env_file_value CF_ACCESS_AUD "$ACCESS_ENV_SRC")"
  [ -n "$team" ] || die "CF_ACCESS_TEAM_DOMAIN is empty in $ACCESS_ENV_SRC; run infra/cloudflare/staging-access.mjs --apply first"
  [ -n "$aud" ] || die "CF_ACCESS_AUD is empty in $ACCESS_ENV_SRC; run infra/cloudflare/staging-access.mjs --apply first"
  printf '%s' "$team" | grep -Eq '^[A-Za-z0-9][A-Za-z0-9-]*\.cloudflareaccess\.com$' \
    || die "CF_ACCESS_TEAM_DOMAIN must look like <team>.cloudflareaccess.com (got '$team')"
  printf '%s' "$aud" | grep -Eq '^[A-Za-z0-9]+(,[A-Za-z0-9]+)*$' \
    || die "CF_ACCESS_AUD must be one or more alphanumeric AUD tags separated by commas"
}

# sha256 of server.mjs followed by the env file. Stored as a container label so
# a re-run can tell whether the running verifier is current.
verifier_checksum() {
  if command -v sha256sum >/dev/null 2>&1; then
    cat "$VERIFIER_SRC" "$ACCESS_ENV_SRC" | sha256sum | cut -d' ' -f1
  else
    cat "$VERIFIER_SRC" "$ACCESS_ENV_SRC" | shasum -a 256 | cut -d' ' -f1
  fi
}

# Copy a local file to $VERIFIER_DIR/<name> on the host: tmp file, mode 644, mv.
install_verifier_file() {
  local src="$1" name="$2" tmp
  tmp="$VERIFIER_DIR/.$name.tmp.$$"
  if ! copy_to_remote "$src" "$tmp"; then
    remote "rm -f '$tmp'" >/dev/null 2>&1 || true
    die "failed to copy $name to $REMOTE:$tmp"
  fi
  remote "chmod 0644 '$tmp' && mv -f '$tmp' '$VERIFIER_DIR/$name'" \
    || die "failed to install $VERIFIER_DIR/$name"
}

verifier_healthy() {
  remote "docker exec $VERIFIER_NAME wget -qO- http://127.0.0.1:8080/healthz" 2>/dev/null \
    | grep -qi 'ok'
}

# Install or refresh the Access verifier. It must be healthy before the YAML
# goes in, because the staging routers fail closed (500) if it is unreachable.
#
# Refresh policy: if the container is running and its checksum label matches,
# leave it alone. Otherwise docker rm -f and docker run. That leaves a window of
# a few seconds in which staging requests fail closed. Staging only, and only
# when server.mjs or the Access settings change, so a start-then-swap scheme
# (temp name plus a network alias) is not worth the extra moving parts.
ensure_access_verifier() {
  local sum current running attempt healthy=false
  sum="$(verifier_checksum)"
  [ -n "$sum" ] || die "failed to compute the verifier checksum"

  remote "command -v docker >/dev/null" || die "docker not found on $REMOTE"
  remote "mkdir -p '$VERIFIER_DIR' && chmod 0755 '$VERIFIER_DIR'" \
    || die "failed to create $VERIFIER_DIR on $REMOTE"

  install_verifier_file "$VERIFIER_SRC" "server.mjs"
  install_verifier_file "$ACCESS_ENV_SRC" "staging-access.env"

  current="$(remote "docker inspect -f '{{index .Config.Labels \"guirui.verifier.sha\"}}' $VERIFIER_NAME 2>/dev/null || true")"
  running="$(remote "docker inspect -f '{{.State.Running}}' $VERIFIER_NAME 2>/dev/null || true")"

  if [ "$current" = "$sum" ] && [ "$running" = "true" ]; then
    printf 'Access verifier %s is running and up to date (%s).\n' "$VERIFIER_NAME" "${sum:0:12}"
  else
    if [ -n "$running" ]; then
      printf 'Recreating %s (checksum or state changed). Staging fails closed for a few seconds.\n' "$VERIFIER_NAME"
      remote "docker rm -f $VERIFIER_NAME >/dev/null" || die "failed to remove the old $VERIFIER_NAME container"
    else
      printf 'Creating %s.\n' "$VERIFIER_NAME"
    fi
    remote "docker run -d --name $VERIFIER_NAME --restart unless-stopped \
      --network $VERIFIER_NETWORK --read-only --cap-drop ALL \
      --security-opt no-new-privileges --memory 64m --user node \
      --label guirui.verifier.sha=$sum \
      --env-file '$VERIFIER_DIR/staging-access.env' \
      -v '$VERIFIER_DIR/server.mjs:/app/server.mjs:ro' \
      $VERIFIER_IMAGE node /app/server.mjs >/dev/null" \
      || die "failed to start $VERIFIER_NAME (is the '$VERIFIER_NETWORK' docker network present?)"
  fi

  for attempt in $(seq 1 15); do
    if verifier_healthy; then
      healthy=true
      break
    fi
    sleep 2
  done
  if [ "$healthy" != "true" ]; then
    printf 'ERROR: %s did not report healthy within 30s. Last log lines:\n' "$VERIFIER_NAME" >&2
    remote "docker logs --tail 50 $VERIFIER_NAME 2>&1" >&2 || true
    die "access verifier is not healthy; guirui-security.yaml was NOT installed"
  fi
  printf 'Access verifier is healthy.\n'
}

apply_config() {
  preflight_remote
  require_apply_tools
  validate_access_env
  ensure_auth_file
  ensure_access_verifier

  local ts has_backup logs start_epoch
  ts="$(date -u +%Y%m%dT%H%M%SZ)"
  REMOTE_TMP="$DYNAMIC_DIR/.guirui-security.yaml.tmp.${ts}.$$"
  local backup_remote="$DYNAMIC_DIR/guirui-security.yaml.bak.${ts}.$$"

  printf 'Copying %s to %s:%s\n' "$YAML_SRC" "$REMOTE" "$REMOTE_TMP"
  copy_to_remote "$YAML_SRC" "$REMOTE_TMP" || die "scp failed; nothing was changed"
  REMOTE_TMP_PENDING=true

  has_backup="$(remote "if [ -f '$TARGET_REMOTE' ]; then cp -p '$TARGET_REMOTE' '$backup_remote' && printf yes; else printf no; fi")" \
    || die "failed to back up $TARGET_REMOTE; nothing was changed"

  # Capture the remote install start time immediately before the atomic move.
  # Log reads use this epoch so errors from an earlier run cannot trigger a
  # false rollback.
  start_epoch="$(remote 'date +%s')" || die "failed to capture the install start time on $REMOTE"
  case "$start_epoch" in
    ''|*[!0-9]*) die "invalid install start time from $REMOTE: $start_epoch" ;;
  esac

  remote "chmod 0644 '$REMOTE_TMP' && mv -f '$REMOTE_TMP' '$TARGET_REMOTE'" \
    || die "failed to move the new config into $TARGET_REMOTE"
  REMOTE_TMP_PENDING=false

  if [ "$has_backup" = "yes" ]; then
    printf 'Backed up existing config to %s\n' "$backup_remote"
  else
    printf 'No existing %s to back up.\n' "$TARGET_REMOTE"
  fi
  printf 'Applied %s. Waiting for the Traefik file watcher...\n' "$TARGET_REMOTE"
  sleep 2

  if ! logs="$(remote "docker logs --since $start_epoch coolify-proxy 2>&1")"; then
    printf 'Applied, but proxy-log verification could not run; verify manually.\n' >&2
    printf '  ssh %s "docker logs --since %s coolify-proxy 2>&1 | grep -i guirui-security"\n' "$REMOTE" "$start_epoch" >&2
    return 2
  fi

  if is_parse_error "$logs"; then
    printf 'ERROR: Traefik reported a parse/configuration error for guirui-security.yaml.\n' >&2
    printf 'Relevant log lines:\n' >&2
    printf '%s\n' "$logs" | awk '/guirui-security\.yaml/ { print }' >&2

    if [ "$has_backup" = "yes" ]; then
      remote "rm -f '$TARGET_REMOTE' && mv -f '$backup_remote' '$TARGET_REMOTE'" \
        || die "automatic restore failed; restore $backup_remote manually"
      printf 'Rolled back: restored %s and removed the rejected config.\n' "$backup_remote" >&2
    else
      remote "rm -f '$TARGET_REMOTE'" || die "automatic removal failed; remove $TARGET_REMOTE manually"
      printf 'Rolled back: removed the rejected config (no previous file existed).\n' >&2
    fi
    return 1
  fi

  printf 'No guirui-security.yaml parse errors in coolify-proxy logs since install start (%s).\n' "$start_epoch"
  printf 'Run ./infra/verify-security.sh to validate the public surface.\n'
}

rollback_config() {
  preflight_remote
  printf 'Removing %s (basic-auth user file is kept)...\n' "$TARGET_REMOTE"
  remote "rm -f '$TARGET_REMOTE'" || die "failed to remove $TARGET_REMOTE"
  printf 'Removed. Existing Docker routers are the fallback; waiting for recovery...\n'
  sleep 2
  verify_public_routes || die "public routes did not recover; inspect coolify-proxy logs"
  printf 'Rollback complete. Basic-auth user file kept at %s.\n' "$AUTH_FILE_REMOTE"
  printf 'The %s container was left running; it is harmless without the YAML.\n' "$VERIFIER_NAME"
  printf 'Remove it with: ssh %s docker rm -f %s\n' "$REMOTE" "$VERIFIER_NAME"
}

main() {
  local action="apply"
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --rollback)
        action="rollback"
        ;;
      --remote)
        [ "$#" -ge 2 ] || die "--remote requires a value"
        REMOTE="$2"
        shift
        ;;
      --dynamic-dir)
        [ "$#" -ge 2 ] || die "--dynamic-dir requires a value"
        DYNAMIC_DIR="$2"
        TARGET_REMOTE="$DYNAMIC_DIR/guirui-security.yaml"
        AUTH_FILE_REMOTE="$DYNAMIC_DIR/$AUTH_FILE"
        ;;
      --auth-file)
        [ "$#" -ge 2 ] || die "--auth-file requires a value"
        AUTH_FILE="$2"
        AUTH_FILE_REMOTE="$DYNAMIC_DIR/$AUTH_FILE"
        ;;
      --verifier-dir)
        [ "$#" -ge 2 ] || die "--verifier-dir requires a value"
        VERIFIER_DIR="$2"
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

  case "$action" in
    apply) apply_config ;;
    rollback) rollback_config ;;
    *) die "unknown action: $action" ;;
  esac
}

main "$@"
