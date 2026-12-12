#!/usr/bin/env bash
# Runs the image's entrypoint against a fake mount table and a fake `node`, and
# asserts it warns when the data directory is not a mount: without one, every
# upload lives in the container's own layer and is lost when it is recreated.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
entrypoint="$(dirname "$(dirname "$here")")/scripts/docker-entrypoint.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir "$work/bin"
printf '#!/bin/sh\necho "node started"\n' > "$work/bin/node"
chmod +x "$work/bin/node"

# Real /proc/self/mountinfo lines: the fifth field is the mount point.
printf '%s\n' \
  '22 1 0:21 / / rw,relatime - overlay overlay rw' \
  '23 22 8:1 /var/lib/docker/volumes/gnomon-data/_data /data rw,relatime - ext4 /dev/sda1 rw' \
  > "$work/mounted"
printf '%s\n' '22 1 0:21 / / rw,relatime - overlay overlay rw' > "$work/unmounted"

printf '%s\n' \
  '22 1 0:21 / / rw,relatime - overlay overlay rw' \
  '23 22 8:1 /srv/my\040data /srv/my\040data rw,relatime - ext4 /dev/sda1 rw' \
  > "$work/spaced"

run() { # <mountinfo file> [DATA_DIR] -> combined output
  PATH="$work/bin:$PATH" TEAM_TOKEN=dummy DATA_DIR="${2:-/data}" GNOMON_MOUNTINFO="$1" \
    sh "$entrypoint" 2>&1
}

fail=0
check() { # <description> <output> <extended-regex> <expect: match|nomatch>
  if grep -Eq "$3" <<<"$2"; then found=match; else found=nomatch; fi
  if [ "$found" = "$4" ]; then
    echo "ok   - $1"
  else
    echo "FAIL - $1"
    printf '%s\n' "$2" | sed 's/^/       /'
    fail=1
  fi
}

out="$(run "$work/unmounted")"
check "warns when /data is not a mount" "$out" "WARNING: /data is not a mounted volume" match
check "still starts the server without a mount" "$out" "node started" match

out="$(run "$work/mounted")"
check "stays quiet when /data is a mount" "$out" "WARNING" nomatch
check "starts the server with a mount" "$out" "node started" match

out="$(run "$work/does-not-exist")"
check "stays quiet where there is no mount table to read" "$out" "WARNING" nomatch

out="$(run "$work/mounted" /data/gnomon)"
check "stays quiet when the data directory sits inside a mount" "$out" "WARNING" nomatch

out="$(run "$work/mounted" /data/)"
check "stays quiet with a trailing slash on the data directory" "$out" "WARNING" nomatch

out="$(run "$work/spaced" "/srv/my data")"
check "decodes escaped spaces in the mount table" "$out" "WARNING" nomatch

out="$(run "$work/mounted" /database)"
check "a sibling path with the same prefix is not inside the mount" "$out" "WARNING: /database" match

out="$(PATH="$work/bin:$PATH" TEAM_TOKEN=dummy GNOMON_MOUNTINFO="$work/unmounted" sh "$entrypoint" 2>&1)"
check "defaults the data directory to /data" "$out" "WARNING: /data is not a mounted volume" match

out="$(PATH="$work/bin:$PATH" TEAM_TOKEN=dummy GNOMON_MOUNTINFO="$work/unmounted" sh "$entrypoint" 2>/dev/null)"
check "writes the warning to stderr, not stdout" "$out" "WARNING" nomatch

exit "$fail"
