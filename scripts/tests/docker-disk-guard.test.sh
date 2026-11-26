#!/usr/bin/env bash
# Tests for infra/host/docker-disk-guard.sh. A fake docker and a fake df sit first on
# PATH, so no Docker daemon, no real disk and no root are needed, and nothing on the
# machine running the tests can be changed. Requires bash and awk.
#
# The fake docker appends every call to a log (one line, arguments joined by spaces)
# and answers from canned files. After every case, check_invariants asserts that the
# script only made calls from a short allow list, never gave `image rm` an option such
# as -f, only inspected or removed repositories under the allowed prefixes, and never
# made a mutating call without --apply.
#
# Usage: bash scripts/tests/docker-disk-guard.test.sh
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT="${REPO_ROOT}/infra/host/docker-disk-guard.sh"

STAGING="pt16wtgonercv2xsocq4hbz0_staging-"
PROD_UUID="b11dh9g87394wdi4mgccf52r"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

FAKE_BIN="${WORK}/bin"
mkdir -p "$FAKE_BIN"

# Fake docker. Canned data, all files named by the environment:
#   $FAKE_DOCKER_IMAGES   "<repository> <tag>" per line               (docker image ls)
#   $FAKE_DOCKER_INSPECT  "<repository>:<tag> <created> <id>" per line (docker image inspect)
#   $FAKE_DOCKER_PS       one image reference per line                 (docker ps -a)
# A call whose arguments contain $FAKE_DOCKER_FAIL (when set) is logged, then exits 1.
cat > "${FAKE_BIN}/docker" <<'FAKE_DOCKER'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_DOCKER_LOG"
if [ -n "${FAKE_DOCKER_FAIL:-}" ] && [[ "$*" == *"$FAKE_DOCKER_FAIL"* ]]; then
  echo "fake docker: simulated failure" >&2
  exit 1
fi
last=""
for last in "$@"; do :; done
case "${1:-} ${2:-}" in
  "ps -a") cat "$FAKE_DOCKER_PS" ;;
  "image ls") cat "$FAKE_DOCKER_IMAGES" ;;
  "image inspect")
    awk -v r="$last" '$1 == r { print $2, $3; found = 1 } END { exit !found }' "$FAKE_DOCKER_INSPECT" \
      || { echo "Error: No such image: $last" >&2; exit 1; }
    ;;
  "builder prune") echo "Total reclaimed space: 10GB" ;;
  "image rm") echo "Untagged: $last" ;;
  "image prune") echo "Total reclaimed space: 0B" ;;
  *)
    echo "fake docker: unexpected command: $*" >&2
    exit 64
    ;;
esac
FAKE_DOCKER

# Same fake under another name, to prove DOCKER_BIN is honoured.
cat > "${FAKE_BIN}/docker-alt" <<'FAKE_ALT'
#!/usr/bin/env bash
echo alt >> "${FAKE_DOCKER_LOG}.alt"
exec docker "$@"
FAKE_ALT

# Fake df: POSIX `df -P` output. The Use% is the first line of $FAKE_DF_QUEUE, which is
# consumed while more lines remain, so one case can show usage before and after.
cat > "${FAKE_BIN}/df" <<'FAKE_DF'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_DF_LOG"
if [ "${FAKE_DF_FAIL:-}" = 1 ]; then
  echo "df: no such file or directory" >&2
  exit 1
fi
pct="$(head -n 1 "$FAKE_DF_QUEUE")"
if [ "$(wc -l < "$FAKE_DF_QUEUE" | tr -d ' ')" -gt 1 ]; then
  tail -n +2 "$FAKE_DF_QUEUE" > "$FAKE_DF_QUEUE.tmp" && mv "$FAKE_DF_QUEUE.tmp" "$FAKE_DF_QUEUE"
fi
printf 'Filesystem     1024-blocks      Used Available Capacity Mounted on\n'
printf '/dev/sda1         98000000  78400000  19600000      %s%% /\n' "$pct"
FAKE_DF

chmod +x "${FAKE_BIN}/docker" "${FAKE_BIN}/docker-alt" "${FAKE_BIN}/df"

PASSED=0
FAILED=0
CASE_NO=0

CASE_DIR=""
DOCKER_LOG=""
DF_LOG=""
IMAGES=""
INSPECT=""
PS_FILE=""
DF_QUEUE=""
IMG_N=0
APPLIED=0
ALLOWED_PREFIXES=""
CASE_ERRORS=""
OUT=""
RC=0

# --- Case setup ---------------------------------------------------------------

new_case() {
  CASE_NO=$((CASE_NO + 1))
  CASE_DIR="${WORK}/case-${CASE_NO}"
  mkdir -p "$CASE_DIR"
  DOCKER_LOG="${CASE_DIR}/docker.log"
  DF_LOG="${CASE_DIR}/df.log"
  IMAGES="${CASE_DIR}/images"
  INSPECT="${CASE_DIR}/inspect"
  PS_FILE="${CASE_DIR}/ps"
  DF_QUEUE="${CASE_DIR}/df-queue"
  : > "$DOCKER_LOG"
  : > "$DF_LOG"
  : > "$IMAGES"
  : > "$INSPECT"
  : > "$PS_FILE"
  printf '50\n' > "$DF_QUEUE"
  IMG_N=0
  APPLIED=0
  ALLOWED_PREFIXES="$STAGING"
  CASE_ERRORS=""
  OUT=""
  RC=0
}

# set_usage <pct> [<pct after> ...]: what the fake df reports, one value per call.
set_usage() {
  printf '%s\n' "$@" > "$DF_QUEUE"
}

# add_image <repository> <tag> <created>: one image in the fake docker.
add_image() {
  local id
  IMG_N=$((IMG_N + 1))
  id="$(printf 'sha256:%012x%052d' "$IMG_N" 0)"
  printf '%s %s\n' "$1" "$2" >> "$IMAGES"
  printf '%s:%s %s %s\n' "$1" "$2" "$3" "$id" >> "$INSPECT"
}

# short_id <repository> <tag>: the 12 character id `docker ps` prints.
short_id() {
  awk -v r="$1:$2" '$1 == r { print substr($3, 8, 12) }' "$INSPECT"
}

# Staging repositories, added in scrambled order: the script has to sort by creation time.
# Newest 2 per repository stay: backend d4 c3, migrator m3 m2, storefront s5 s4, worker w2 w1.
seed_staging() {
  add_image "${STAGING}backend" sha-c3 2026-11-24T10:00:00.123456789Z
  add_image "${STAGING}storefront" s4 2026-11-24T12:00:00Z
  add_image "${STAGING}worker" w2 2026-11-25T08:00:00Z
  add_image "${STAGING}backend" sha-a1 2026-11-22T10:00:00Z
  add_image "${STAGING}migrator" m3 2026-11-25T09:00:00Z
  add_image "${STAGING}storefront" s1 2026-11-21T12:00:00Z
  add_image "${STAGING}backend" sha-d4 2026-11-25T10:00:00Z
  add_image "${STAGING}storefront" s5 2026-11-25T12:00:00Z
  add_image "${STAGING}migrator" m1 2026-11-23T09:00:00Z
  add_image "${STAGING}backend" sha-b2 2026-11-23T03:00:00-07:00
  add_image "${STAGING}storefront" s3 2026-11-23T12:00:00Z
  add_image "${STAGING}worker" w1 2026-11-24T08:00:00Z
  add_image "${STAGING}migrator" m2 2026-11-24T09:00:00Z
  add_image "${STAGING}storefront" s2 2026-11-22T12:00:00Z
  # An untagged build of a staging repository: never inspected, never removed.
  printf '%s <none>\n' "${STAGING}backend" >> "$IMAGES"
}

# Everything that must never be touched: production, other apps, look-alike names.
seed_other_repos() {
  local t
  for t in p1 p2 p3 p4 p5; do add_image "${PROD_UUID}_backend" "$t" "2026-10-0${t#p}T10:00:00Z"; done
  for t in q1 q2 q3; do add_image "${PROD_UUID}_storefront" "$t" "2026-10-0${t#q}T10:00:00Z"; done
  add_image twenty v1.0 2026-01-01T00:00:00Z
  add_image postgres 15 2025-01-01T00:00:00Z
  add_image postgres 16 2026-01-01T00:00:00Z
  add_image redis 7 2026-01-01T00:00:00Z
  for t in l1 l2 l3; do
    add_image "registry.example.com/${STAGING}backend" "$t" "2026-10-0${t#l}T10:00:00Z"
    add_image "old-${STAGING}backend" "$t" "2026-10-0${t#l}T10:00:00Z"
  done
  printf '<none> <none>\n' >> "$IMAGES"
}

# run_guard [VAR=value ...] [script args ...]
# Runs the script with the fakes first on PATH and a clean settings environment;
# leading VAR=value arguments are added to it.
run_guard() {
  local envs=() arg
  while [ "$#" -gt 0 ]; do
    case "$1" in
      [A-Z]*=*)
        envs+=("$1")
        shift
        ;;
      *) break ;;
    esac
  done
  for arg in "$@"; do
    if [ "$arg" = "--apply" ]; then APPLIED=1; fi
  done

  env -u DOCKER_BIN -u DISK_PATH -u THRESHOLD_PCT -u KEEP_TAGS -u IMAGE_PREFIXES \
    -u FAKE_DOCKER_FAIL -u FAKE_DF_FAIL \
    PATH="${FAKE_BIN}:${PATH}" \
    FAKE_DOCKER_LOG="$DOCKER_LOG" \
    FAKE_DOCKER_IMAGES="$IMAGES" \
    FAKE_DOCKER_INSPECT="$INSPECT" \
    FAKE_DOCKER_PS="$PS_FILE" \
    FAKE_DF_LOG="$DF_LOG" \
    FAKE_DF_QUEUE="$DF_QUEUE" \
    ${envs[@]+"${envs[@]}"} \
    bash "$SCRIPT" "$@" > "${CASE_DIR}/stdout" 2> "${CASE_DIR}/stderr"
  RC=$?
  OUT="$(cat "${CASE_DIR}/stdout")"$'\n'"$(cat "${CASE_DIR}/stderr")"
}

# --- Assertions (each records a failure; none aborts the case) ----------------

fail() {
  CASE_ERRORS="${CASE_ERRORS}${1}"$'\n'
}

expect_rc() {
  [ "$RC" -eq "$1" ] || fail "exit code ${RC}, expected ${1}"
}

expect_out() {
  grep -qF -- "$1" <<< "$OUT" || fail "output does not contain: $1"
}

expect_not_out() {
  if grep -qF -- "$1" <<< "$OUT"; then fail "output unexpectedly contains: $1"; fi
}

# expect_called <exact docker arguments>
expect_called() {
  grep -qxF -- "$1" "$DOCKER_LOG" || fail "docker was not called with: $1"
}

# expect_called_like <start of the docker arguments>
expect_called_like() {
  awk -v p="$1" 'index($0, p) == 1 { found = 1 } END { exit !found }' "$DOCKER_LOG" \
    || fail "docker was not called with arguments starting: $1"
}

expect_log_lacks() {
  if grep -qF -- "$1" "$DOCKER_LOG"; then fail "docker log unexpectedly contains: $1"; fi
}

expect_no_docker_calls() {
  [ ! -s "$DOCKER_LOG" ] || fail "docker was called: $(tr '\n' ';' < "$DOCKER_LOG")"
}

expect_no_df_calls() {
  [ ! -s "$DF_LOG" ] || fail "df was called: $(tr '\n' ';' < "$DF_LOG")"
}

expect_df_called_with() {
  grep -qxF -- "$1" "$DF_LOG" || fail "df was not called with: $1 (calls: $(tr '\n' ';' < "$DF_LOG"))"
}

mutation_count() {
  grep -cE '^(builder prune|image rm|image prune)' "$DOCKER_LOG" || true
}

expect_no_mutations() {
  [ "$(mutation_count)" -eq 0 ] || fail "mutating docker call(s): $(grep -E '^(builder prune|image rm|image prune)' "$DOCKER_LOG" | tr '\n' ';')"
}

sorted_refs() {
  printf '%s\n' "$@" | LC_ALL=C sort | tr '\n' ' ' | sed 's/ $//'
}

removed_refs() {
  awk '$1 == "image" && $2 == "rm" { print $3 }' "$DOCKER_LOG" | LC_ALL=C sort | tr '\n' ' ' | sed 's/ $//'
}

# expect_removed [<repository>:<tag> ...]: exactly these `image rm` calls were made.
expect_removed() {
  local got want
  got="$(removed_refs)"
  want="$(sorted_refs "$@")"
  [ "$got" = "$want" ] || fail "image rm calls:
        got:      ${got}
        expected: ${want}"
}

first_line() {
  awk -v p="$1" 'index($0, p) == 1 { print NR; exit }' "$DOCKER_LOG"
}

last_line() {
  awk -v p="$1" 'index($0, p) == 1 { n = NR } END { if (n) print n }' "$DOCKER_LOG"
}

# builder prune first, then the tag removals, then image prune last.
expect_apply_order() {
  local bp fr lr ip
  bp="$(first_line 'builder prune')"
  fr="$(first_line 'image rm')"
  lr="$(last_line 'image rm')"
  ip="$(first_line 'image prune')"
  if [ -z "$bp" ] || [ -z "$fr" ] || [ -z "$lr" ] || [ -z "$ip" ]; then
    fail "missing a call in the order check (builder prune ${bp:-none}, image rm ${fr:-none}..${lr:-none}, image prune ${ip:-none})"
  elif [ "$bp" -ge "$fr" ] || [ "$lr" -ge "$ip" ]; then
    fail "wrong order: builder prune line ${bp}, image rm lines ${fr}..${lr}, image prune line ${ip}"
  fi
}

has_allowed_prefix() {
  local p
  for p in $ALLOWED_PREFIXES; do
    case "$1" in "$p"*) return 0 ;; esac
  done
  return 1
}

# Invariants that hold for every case.
check_invariants() {
  local line a b c rest
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    case "$line" in
      "ps -a --format "* | "image ls --format "*) ;;
      "builder prune -af" | "image prune -f") ;;
      "image inspect --format "*)
        has_allowed_prefix "${line##* }" || fail "inspected a repository outside the allowed prefixes: ${line##* }"
        ;;
      "image rm "*)
        read -r a b c rest <<< "$line"
        if [ -n "$rest" ] || [ -z "$c" ]; then
          fail "image rm with unexpected arguments: $line"
        elif [[ "$c" == -* ]]; then
          fail "image rm called with an option: $line"
        else
          has_allowed_prefix "$c" || fail "removed an image outside the allowed prefixes: $c"
        fi
        ;;
      *) fail "docker call outside the allow list: $line" ;;
    esac
  done < "$DOCKER_LOG"
  if [ "$APPLIED" -eq 0 ] && [ "$(mutation_count)" -ne 0 ]; then
    fail "a mutating docker call was made without --apply"
  fi
}

end_case() {
  check_invariants
  if [ -z "$CASE_ERRORS" ]; then
    PASSED=$((PASSED + 1))
    echo "PASS: $1"
  else
    FAILED=$((FAILED + 1))
    echo "FAIL: $1"
    printf '%s' "$CASE_ERRORS" | sed 's/^/    - /'
    echo "    output:"
    sed 's/^/    | /' <<< "$OUT"
    echo "    docker calls:"
    sed 's/^/    > /' "$DOCKER_LOG"
  fi
}

# Tags the main scenario removes, and the ones it keeps.
MAIN_REMOVED=(
  "${STAGING}backend:sha-a1" "${STAGING}backend:sha-b2"
  "${STAGING}migrator:m1"
  "${STAGING}storefront:s1" "${STAGING}storefront:s2" "${STAGING}storefront:s3"
)
MAIN_KEPT=(
  "${STAGING}backend:sha-d4" "${STAGING}backend:sha-c3"
  "${STAGING}migrator:m3" "${STAGING}migrator:m2"
  "${STAGING}storefront:s5" "${STAGING}storefront:s4"
  "${STAGING}worker:w2" "${STAGING}worker:w1"
)

# --- 1. Below the threshold ----------------------------------------------------

new_case
seed_staging
seed_other_repos
set_usage 50
run_guard --apply
expect_rc 0
expect_out "disk at 50%, below 80%, nothing to do"
expect_no_docker_calls
expect_df_called_with "-P /var/lib/docker"
end_case "1. below the threshold: one line, exit 0, no docker call at all, even with --apply"

new_case
seed_staging
set_usage 79
run_guard --apply
expect_rc 0
expect_out "below 80%, nothing to do"
expect_no_docker_calls
end_case "1b. 79% with the default threshold 80% does nothing"

new_case
seed_staging
set_usage 80 60
run_guard --apply
expect_rc 0
expect_called "builder prune -af"
end_case "1c. exactly 80% acts (the threshold is inclusive)"

new_case
seed_staging
set_usage 90
run_guard THRESHOLD_PCT=95
expect_rc 0
expect_out "disk at 90%, below 95%, nothing to do"
expect_no_docker_calls
end_case "1d. THRESHOLD_PCT=95 overrides the threshold"

new_case
set_usage 50
run_guard DISK_PATH=/srv/docker-data
expect_rc 0
expect_df_called_with "-P /srv/docker-data"
end_case "1e. DISK_PATH is what df is asked about"

# --- 2. Dry run over the threshold ----------------------------------------------

new_case
seed_staging
seed_other_repos
set_usage 90
run_guard
expect_rc 0
expect_out "would run: docker builder prune -af"
expect_out "would run: docker image prune -f"
for ref in "${MAIN_REMOVED[@]}"; do expect_out "would run: docker image rm ${ref}"; done
for ref in "${MAIN_KEPT[@]}"; do expect_out "keep: ${ref}"; done
expect_out "dry run: nothing was changed"
expect_not_out "running: docker"
expect_called_like "ps -a"
expect_called_like "image ls"
expect_called_like "image inspect"
expect_no_mutations
end_case "2. dry run over the threshold prints would-run lines and keep lines, runs only read-only docker commands"

# --- 3. --apply over the threshold ------------------------------------------------

new_case
seed_staging
seed_other_repos
set_usage 90 55
run_guard --apply
expect_rc 0
expect_called "builder prune -af"
expect_called "image prune -f"
expect_removed "${MAIN_REMOVED[@]}"
expect_apply_order
expect_out "disk at 90% before, 55% after"
for ref in "${MAIN_KEPT[@]}"; do expect_out "keep: ${ref}"; done
end_case "3. --apply removes only the old tags and keeps the newest 2 per repository, in order, with before and after usage"

new_case
seed_staging
seed_other_repos
set_usage 90 55
run_guard --apply
expect_removed "${MAIN_REMOVED[@]}"
if awk '$1 == "image" && $2 == "rm" { for (i = 3; i <= NF; i++) if ($i ~ /^-/) bad = 1 } END { exit !bad }' "$DOCKER_LOG"; then
  fail "image rm was given an option"
fi
if grep -E -- '(^| )(-f|--force)( |$)' "$DOCKER_LOG" | grep -q '^image rm'; then
  fail "image rm was called with -f"
fi
end_case "3b. image rm is never called with -f or any other option"

# --- 4. What must never be touched ---------------------------------------------------

new_case
seed_staging
seed_other_repos
set_usage 90 55
run_guard --apply
expect_removed "${MAIN_REMOVED[@]}"
expect_log_lacks "$PROD_UUID"
expect_log_lacks twenty
expect_log_lacks postgres
expect_log_lacks redis
expect_log_lacks registry.example.com
expect_log_lacks "old-"
expect_log_lacks "<none>"
end_case "4. production, other apps, look-alike names and <none> tags are never inspected or removed"

# --- 5. Images used by containers ---------------------------------------------------

new_case
seed_staging
set_usage 90 55
printf '%s\n' "${STAGING}backend:sha-a1" "$(short_id "${STAGING}storefront" s2)" "twenty:v1.0" > "$PS_FILE"
run_guard --apply
expect_rc 0
expect_removed "${STAGING}backend:sha-b2" "${STAGING}migrator:m1" "${STAGING}storefront:s1" "${STAGING}storefront:s3"
expect_out "skip: ${STAGING}backend:sha-a1 (used by a container)"
expect_out "skip: ${STAGING}storefront:s2 (used by a container)"
end_case "5. tags used by a container (by tag or by short image id) are skipped and reported"

# --- 6. Sorting by creation time ------------------------------------------------------

# 17:00Z, 12:00Z, 13:00Z and 18:30Z on the 25th. Sorted as text, tz-a would look oldest
# (10:00) and be removed; by real time the two oldest are tz-b and tz-c.
new_case
set_usage 90
add_image "${STAGING}worker" tz-a 2026-11-25T10:00:00-07:00
add_image "${STAGING}worker" tz-b 2026-11-25T12:00:00Z
add_image "${STAGING}worker" tz-c 2026-11-25T13:00:00.123456789Z
add_image "${STAGING}worker" tz-d 2026-11-26T00:00:00+05:30
run_guard --apply
expect_rc 0
expect_removed "${STAGING}worker:tz-b" "${STAGING}worker:tz-c"
expect_out "keep: ${STAGING}worker:tz-d"
expect_out "keep: ${STAGING}worker:tz-a"
end_case "6. tags are ordered by real creation time across UTC offsets, not by the timestamp text"

new_case
set_usage 90
add_image "${STAGING}worker" ok-1 2026-11-23T10:00:00Z
add_image "${STAGING}worker" ok-2 2026-11-24T10:00:00Z
add_image "${STAGING}worker" ok-3 2026-11-25T10:00:00Z
add_image "${STAGING}worker" weird not-a-time
run_guard --apply
expect_rc 0
expect_removed "${STAGING}worker:ok-1"
expect_out "unreadable creation time"
end_case "6b. a tag with an unreadable creation time is reported and never removed"

# --- 7. Settings --------------------------------------------------------------------

new_case
seed_staging
set_usage 90 55
run_guard KEEP_TAGS=1 --apply
expect_rc 0
expect_removed \
  "${STAGING}backend:sha-a1" "${STAGING}backend:sha-b2" "${STAGING}backend:sha-c3" \
  "${STAGING}migrator:m1" "${STAGING}migrator:m2" \
  "${STAGING}storefront:s1" "${STAGING}storefront:s2" "${STAGING}storefront:s3" "${STAGING}storefront:s4" \
  "${STAGING}worker:w1"
expect_out "keep: ${STAGING}backend:sha-d4"
end_case "7. KEEP_TAGS=1 keeps only the newest tag of each repository"

new_case
seed_staging
add_image zzstaging-extra-app e1 2026-11-21T00:00:00Z
add_image zzstaging-extra-app e2 2026-11-22T00:00:00Z
add_image zzstaging-extra-app e3 2026-11-23T00:00:00Z
ALLOWED_PREFIXES="${STAGING}backend zzstaging-extra-"
set_usage 90 55
run_guard IMAGE_PREFIXES="${STAGING}backend zzstaging-extra-" --apply
expect_rc 0
expect_removed "${STAGING}backend:sha-a1" "${STAGING}backend:sha-b2" "zzstaging-extra-app:e1"
end_case "7b. IMAGE_PREFIXES with two entries cleans exactly the repositories they match"

for bad in 0 abc 1.5 -1; do
  new_case
  seed_staging
  set_usage 90
  run_guard KEEP_TAGS="$bad" --apply
  expect_rc 2
  expect_out "KEEP_TAGS"
  expect_no_docker_calls
  end_case "7c. KEEP_TAGS=${bad} is refused with exit 2 before any docker call"
done

for bad in 0 101 abc; do
  new_case
  seed_staging
  set_usage 90
  run_guard THRESHOLD_PCT="$bad" --apply
  expect_rc 2
  expect_out "THRESHOLD_PCT"
  expect_no_docker_calls
  end_case "7d. THRESHOLD_PCT=${bad} is refused with exit 2 before any docker call"
done

new_case
seed_staging
set_usage 90 55
run_guard DOCKER_BIN="${FAKE_BIN}/docker-alt" --apply
expect_rc 0
expect_removed "${MAIN_REMOVED[@]}"
total="$(wc -l < "$DOCKER_LOG" | tr -d ' ')"
alt="$(wc -l < "${DOCKER_LOG}.alt" 2> /dev/null | tr -d ' ')"
[ "${alt:-0}" = "$total" ] && [ "$total" -gt 0 ] || fail "DOCKER_BIN was not used for every call (${alt:-0} of ${total})"
end_case "7e. DOCKER_BIN selects the docker command"

# --- 8. --force -----------------------------------------------------------------------

new_case
seed_staging
set_usage 10
run_guard --force
expect_rc 0
expect_out "would run: docker builder prune -af"
expect_out "would run: docker image rm ${STAGING}backend:sha-a1"
expect_no_mutations
end_case "8. --force below the threshold, dry run: shows the plan, changes nothing"

new_case
seed_staging
set_usage 10 9
run_guard --apply --force
expect_rc 0
expect_called "builder prune -af"
expect_removed "${MAIN_REMOVED[@]}"
expect_apply_order
end_case "8b. --apply --force below the threshold does the cleanup"

# --- 9. Refusals ------------------------------------------------------------------------

for bad in "${PROD_UUID}_" "${STAGING} ${PROD_UUID}_backend" "x-${PROD_UUID}" "b11dh9g87394wdi4mg"; do
  new_case
  seed_staging
  seed_other_repos
  set_usage 95
  run_guard IMAGE_PREFIXES="$bad" --apply --force
  expect_rc 2
  expect_out "refusing"
  expect_no_docker_calls
  expect_no_df_calls
  end_case "9. refuses IMAGE_PREFIXES='${bad}' (production), exit 2, nothing run"
done

for bad in "" "   " short "${STAGING} tiny" abcdefghijk; do
  new_case
  seed_staging
  set_usage 95
  run_guard IMAGE_PREFIXES="$bad" --apply --force
  expect_rc 2
  expect_out "refusing"
  expect_no_docker_calls
  expect_no_df_calls
  end_case "9b. refuses IMAGE_PREFIXES='${bad}' (empty or under 12 characters), exit 2, nothing run"
done

new_case
seed_staging
set_usage 90
ALLOWED_PREFIXES="abcdefghijkl"
run_guard IMAGE_PREFIXES=abcdefghijkl --apply
expect_rc 0
expect_removed
expect_out "no tagged images in the managed repositories"
expect_called "image prune -f"
end_case "9c. a 12 character prefix is accepted (the boundary), and matching nothing removes nothing"

for flag in --bogus -x positional; do
  new_case
  seed_staging
  set_usage 95
  run_guard "$flag"
  expect_rc 2
  expect_out "unknown argument: ${flag}"
  expect_no_docker_calls
  expect_no_df_calls
  end_case "10. unknown argument '${flag}' exits 2 without running anything"
done

for flag in --help -h; do
  new_case
  run_guard "$flag"
  expect_rc 0
  expect_out "Usage:"
  expect_out "--apply"
  expect_no_docker_calls
  expect_no_df_calls
  end_case "10b. ${flag} prints the usage and exits 0 without running anything"
done

# --- 11. Failures are logged and do not stop the rest -------------------------------------

new_case
seed_staging
set_usage 90 55
run_guard FAKE_DOCKER_FAIL="builder prune" --apply
expect_rc 0
expect_out "docker builder prune -af failed"
expect_removed "${MAIN_REMOVED[@]}"
expect_called "image prune -f"
expect_apply_order
end_case "11. a failing builder prune is logged, the tag removal and image prune still run, exit 0"

new_case
seed_staging
set_usage 90 55
run_guard FAKE_DOCKER_FAIL="image rm ${STAGING}backend:sha-a1" --apply
expect_rc 0
expect_out "failed"
expect_removed "${MAIN_REMOVED[@]}"
expect_called "image prune -f"
end_case "11b. one failing image rm does not stop the other removals, exit 0"

new_case
seed_staging
set_usage 90 55
run_guard FAKE_DOCKER_FAIL="image ls" --apply
expect_rc 0
expect_out "image ls failed"
expect_removed
expect_called "builder prune -af"
expect_called "image prune -f"
end_case "11c. a failing image ls removes no tags but the other steps still run, exit 0"

new_case
seed_staging
set_usage 90 55
run_guard FAKE_DOCKER_FAIL="ps -a" --apply
expect_rc 0
expect_out "docker ps failed"
expect_removed
expect_called "builder prune -af"
expect_called "image prune -f"
end_case "11d. if the containers cannot be listed no tag is removed, the other steps still run, exit 0"

new_case
seed_staging
set_usage 90 55
run_guard FAKE_DOCKER_FAIL="${STAGING}backend:sha-b2" --apply
expect_rc 0
expect_out "cannot inspect ${STAGING}backend:sha-b2"
expect_removed "${STAGING}backend:sha-a1" "${STAGING}migrator:m1" "${STAGING}storefront:s1" "${STAGING}storefront:s2" "${STAGING}storefront:s3"
end_case "11e. a tag that cannot be inspected is left alone, the rest is handled"

new_case
seed_other_repos
set_usage 90 55
run_guard --apply
expect_rc 0
expect_removed
expect_out "no tagged images in the managed repositories"
expect_called "builder prune -af"
expect_called "image prune -f"
end_case "11f. with no staging images nothing is removed but the cache and dangling images are still pruned"

# --- 12. Unreadable disk usage --------------------------------------------------------------

new_case
seed_staging
run_guard FAKE_DF_FAIL=1 --apply
expect_rc 1
expect_out "cannot read the disk usage"
expect_no_docker_calls
end_case "12. unreadable disk usage exits 1 without touching docker"

new_case
seed_staging
run_guard FAKE_DF_FAIL=1 --force
expect_rc 0
expect_out "would run: docker builder prune -af"
expect_no_mutations
end_case "12b. unreadable disk usage with --force still shows the plan (dry run)"

echo
echo "Passed: ${PASSED}  Failed: ${FAILED}"
if [ "$FAILED" -gt 0 ]; then
  exit 1
fi
