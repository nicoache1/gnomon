#!/usr/bin/env sh
set -e

# Runs at container start, never at build: the image must build without any
# runtime secrets present, but must refuse to serve without the shared token.
if [ -z "${TEAM_TOKEN:-}" ]; then
  echo "FATAL: TEAM_TOKEN env var is required — set it in .env (see .env.example)" >&2
  exit 1
fi

# The image declares no VOLUME (Railway refuses to build one), so a container
# started without a mount on the data directory keeps every upload in its own
# layer and loses it when it is recreated. Warn rather than refuse: a throwaway
# trial run is a fair use. GNOMON_MOUNTINFO exists for the entrypoint test.
data_dir="${DATA_DIR:-/data}"
mountinfo="${GNOMON_MOUNTINFO:-/proc/self/mountinfo}"
if [ -r "$mountinfo" ] && ! awk -v d="$data_dir" '$5 == d { found = 1 } END { exit !found }' "$mountinfo"; then
  echo "WARNING: $data_dir is not a mounted volume — uploads will be lost when this container is recreated. Mount a volume or a host directory on $data_dir (see docs/teams/dashboard.md)." >&2
fi

exec node server.js
