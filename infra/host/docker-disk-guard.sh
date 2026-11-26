#!/usr/bin/env bash
#
# Free disk space on the shared Coolify host by removing old STAGING build leftovers.
#
# Why this exists
#   Each staging deploy builds new images tagged with the commit sha and leaves a few
#   GB of old tags plus about 10 GB of inactive BuildKit cache. Nothing removes them,
#   so the root disk reached 99-100% twice in one day and deploys failed with "no
#   space left on device". Production and unrelated apps share that disk, so the
#   cleanup has to be narrow. `docker system prune` is not: it would touch other
#   apps' images, volumes and networks.
#
# What it does when disk usage is at or above THRESHOLD_PCT (or with --force)
#   1. docker builder prune -af
#        BuildKit cache that no build is using (docker never deletes cache an active
#        build needs). The cache is shared by every build on the host, so clearing it
#        only makes the next build slower.
#   2. docker image rm <repository>:<tag>
#        For each repository whose name starts with an IMAGE_PREFIXES entry: keep the
#        newest KEEP_TAGS tags (by image creation time, compared in UTC) and remove
#        the older ones. A tag whose image a container uses is skipped, `<none>` tags
#        are ignored, and -f is never used, so docker itself refuses anything in use.
#   3. docker image prune -f
#        Dangling images only (no tag, not used by any container). This step is
#        host-wide, not limited to staging: it can also remove untagged leftovers of
#        other apps. Those are unreferenced by definition, so only space is freed.
#   A docker command that fails is logged and the rest still run; the exit code stays 0.
#
# What it never touches
#   Volumes, networks and containers. Tagged images of any repository whose name does
#   not start with an IMAGE_PREFIXES entry (production, twenty, postgres, ...). Only
#   untagged (dangling) images are pruned host-wide, see step 3.
#   It refuses to start (exit 2) if a prefix is empty, shorter than 12 characters, or
#   could match the production Coolify app b11dh9g87394wdi4mgccf52r.
#
# Safe by default
#   Without --apply it prints "would run: docker ..." lines and changes nothing; the
#   only docker commands it runs then are read-only (ps, image ls, image inspect).
#
# Usage:
#   docker-disk-guard.sh                 dry run: show what would happen
#   docker-disk-guard.sh --apply         do it (this is what the systemd service runs)
#   docker-disk-guard.sh --force         ignore the threshold (add --apply to act)
#   docker-disk-guard.sh --help
#
# Environment (all optional):
#   DOCKER_BIN      docker command                          (default: docker)
#   DISK_PATH       path whose filesystem usage is checked  (default: /var/lib/docker)
#   THRESHOLD_PCT   act at or above this disk usage, 1-100  (default: 80)
#   KEEP_TAGS       newest tags to keep per repository      (default: 2)
#   IMAGE_PREFIXES  space-separated repository-name prefixes whose old tags may be
#                   removed (default: pt16wtgonercv2xsocq4hbz0_staging-, which covers
#                   the four staging repos: backend, migrator, storefront, worker)
#
# Exit codes: 0 done (also when a docker command failed), 1 disk usage unreadable,
# 2 bad argument or setting. Log lines go to stdout, where systemd keeps them in the
# journal. Requires bash, coreutils, awk, sort and docker.

set -uo pipefail

PROD_APP_UUID="b11dh9g87394wdi4mgccf52r"
DOCKER_BIN="${DOCKER_BIN:-docker}"
DISK_PATH="${DISK_PATH:-/var/lib/docker}"
THRESHOLD_PCT="${THRESHOLD_PCT:-80}"
KEEP_TAGS="${KEEP_TAGS:-2}"
# No ":" here on purpose: an empty IMAGE_PREFIXES must be refused, not replaced.
IMAGE_PREFIXES="${IMAGE_PREFIXES-pt16wtgonercv2xsocq4hbz0_staging-}"

APPLY=0
FORCE=0
PREFIXES=()
USED_IMAGES=""

# Reads "repo tag created id" lines, prints "repo epoch tag id" with epoch in UTC
# seconds. Image creation times come as RFC3339 with any UTC offset, which does not
# sort as text, so they are converted here (no GNU date needed). A time that does not
# parse is reported and dropped, which keeps that tag: dropping can only remove
# fewer tags, never more.
TO_EPOCH='
function days(y, m, d,   era, yoe, doy) {
  if (m <= 2) y--
  era = int(y / 400)
  yoe = y - era * 400
  doy = int((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1
  return era * 146097 + yoe * 365 + int(yoe / 4) - int(yoe / 100) + doy - 719468
}
NF == 0 { next }
$3 !~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9](\.[0-9]+)?(Z|[-+][0-9][0-9]:[0-9][0-9])$/ {
  print "warning: unreadable creation time \"" $3 "\" for " $1 ":" $2 ", leaving it alone" > "/dev/stderr"
  next
}
{
  ts = $3
  zone = substr(ts, 20)
  sub(/^\.[0-9]+/, "", zone)
  off = 0
  if (zone != "Z") {
    off = substr(zone, 2, 2) * 3600 + substr(zone, 5, 2) * 60
    if (substr(zone, 1, 1) == "-") off = -off
  }
  epoch = days(substr(ts, 1, 4) + 0, substr(ts, 6, 2) + 0, substr(ts, 9, 2) + 0) * 86400 \
        + substr(ts, 12, 2) * 3600 + substr(ts, 15, 2) * 60 + substr(ts, 18, 2) - off
  printf "%s %.0f %s %s\n", $1, epoch, $2, $4
}'

usage() {
  awk 'NR == 1 { next } /^#/ { sub(/^# ?/, ""); print; next } { exit }' "${BASH_SOURCE[0]}"
}

log() { printf '%s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 2
}

# check_int <name> <value> <min> <max>: dies unless value is a whole number in range.
check_int() {
  case "$2" in
    '' | *[!0-9]*) die "$1 must be a whole number (got: '$2')" ;;
  esac
  if [ "${#2}" -gt 4 ] || [ "$((10#$2))" -lt "$3" ] || [ "$((10#$2))" -gt "$4" ]; then
    die "$1 must be between $3 and $4 (got: $2)"
  fi
}

validate_settings() {
  local p
  check_int THRESHOLD_PCT "$THRESHOLD_PCT" 1 100
  check_int KEEP_TAGS "$KEEP_TAGS" 1 999
  THRESHOLD_PCT=$((10#$THRESHOLD_PCT))
  KEEP_TAGS=$((10#$KEEP_TAGS))

  read -r -a PREFIXES <<< "${IMAGE_PREFIXES//$'\n'/ }"
  [ "${#PREFIXES[@]}" -gt 0 ] || die "IMAGE_PREFIXES is empty, refusing to run without a prefix"
  for p in "${PREFIXES[@]}"; do
    case "$p" in
      *"$PROD_APP_UUID"*) die "prefix '$p' contains the production app uuid, refusing to run" ;;
    esac
    case "$PROD_APP_UUID" in
      "$p"*) die "prefix '$p' would match production repositories, refusing to run" ;;
    esac
    [ "${#p}" -ge 12 ] || die "prefix '$p' is shorter than 12 characters, refusing to run"
  done
}

# Usage percent of the filesystem holding DISK_PATH (empty if df fails).
disk_pct() {
  df -P "$DISK_PATH" 2> /dev/null | awk '
    NR == 2 { for (i = 1; i <= NF; i++) if ($i ~ /^[0-9]+%$/) { sub(/%/, "", $i); print $i; exit } }'
}

# run_docker <args...>: run it with --apply, otherwise only print it. Failure is not fatal.
run_docker() {
  if [ "$APPLY" -ne 1 ]; then
    log "would run: docker $*"
    return 0
  fi
  log "running: docker $*"
  "$DOCKER_BIN" "$@" || warn "docker $* failed (exit $?), continuing"
}

# True if repository name $1 starts with one of the IMAGE_PREFIXES.
managed_repo() {
  local p
  for p in "${PREFIXES[@]}"; do
    case "$1" in "$p"*) return 0 ;; esac
  done
  return 1
}

# True if the image behind tag $1 (image id $2) is named in USED_IMAGES, the output of
# `docker ps -a`, which shows either the tag or a short image id. Unknown id counts as used.
in_use() {
  local id="${2#sha256:}"
  [ -n "$id" ] || return 0
  grep -qxF -e "$1" -e "${id:0:12}" <<< "$USED_IMAGES"
}

# Prints "repo tag created id" for every tag of a managed repository.
managed_images() {
  local listing repo tag info
  listing="$("$DOCKER_BIN" image ls --format '{{.Repository}} {{.Tag}}')" || {
    warn "docker image ls failed, skipping old tag cleanup"
    return 1
  }
  while read -r repo tag; do
    [ "$tag" != "<none>" ] || continue
    managed_repo "$repo" || continue
    if info="$("$DOCKER_BIN" image inspect --format '{{.Created}} {{.Id}}' "$repo:$tag" 2> /dev/null)"; then
      printf '%s %s %s\n' "$repo" "$tag" "$info"
    else
      warn "cannot inspect $repo:$tag, leaving it alone"
    fi
  done <<< "$listing"
}

clean_old_tags() {
  local rows ranked state repo tag id
  USED_IMAGES="$("$DOCKER_BIN" ps -a --format '{{.Image}}')" || {
    warn "docker ps failed, cannot tell which images are in use, skipping old tag cleanup"
    return
  }
  rows="$(managed_images)" || return
  # Newest first within each repository; the first KEEP_TAGS of each repository stay.
  ranked="$(
    printf '%s\n' "$rows" \
      | awk "$TO_EPOCH" \
      | LC_ALL=C sort -k1,1 -k2,2nr -k3,3 \
      | awk -v keep="$KEEP_TAGS" '{ n[$1]++; state = (n[$1] <= keep) ? "keep" : "old"; print state, $1, $3, $4 }'
  )"
  [ -n "$ranked" ] || {
    log "no tagged images in the managed repositories"
    return
  }
  while read -r state repo tag id; do
    if [ "$state" = keep ]; then
      log "keep: $repo:$tag"
    elif in_use "$repo:$tag" "$id"; then
      log "skip: $repo:$tag (used by a container)"
    else
      run_docker image rm "$repo:$tag"
    fi
  done <<< "$ranked"
}

main() {
  local arg before after
  for arg in "$@"; do
    case "$arg" in
      --apply) APPLY=1 ;;
      --force) FORCE=1 ;;
      -h | --help)
        usage
        exit 0
        ;;
      *)
        printf 'unknown argument: %s (use --help)\n' "$arg" >&2
        exit 2
        ;;
    esac
  done
  validate_settings

  before="$(disk_pct)"
  if [ -z "$before" ]; then
    [ "$FORCE" -eq 1 ] || {
      printf 'ERROR: cannot read the disk usage of %s (df -P failed)\n' "$DISK_PATH" >&2
      exit 1
    }
    before="?"
  elif [ "$FORCE" -ne 1 ] && [ "$before" -lt "$THRESHOLD_PCT" ]; then
    log "disk at ${before}%, below ${THRESHOLD_PCT}%, nothing to do"
    exit 0
  fi

  log "disk at ${before}% (threshold ${THRESHOLD_PCT}%, keep ${KEEP_TAGS} tags per repository, prefixes: ${PREFIXES[*]})"
  run_docker builder prune -af
  clean_old_tags
  run_docker image prune -f

  if [ "$APPLY" -eq 1 ]; then
    after="$(disk_pct)"
    log "disk at ${before}% before, ${after:-?}% after"
  else
    log "dry run: nothing was changed, use --apply to run the commands above"
  fi
}

main "$@"
