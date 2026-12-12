#!/usr/bin/env sh
set -e

# Runs at container start, never at build: the image must build without any
# runtime secrets present, but must refuse to serve without the shared token.
if [ -z "${TEAM_TOKEN:-}" ]; then
  echo "FATAL: TEAM_TOKEN env var is required — set it in .env (see .env.example)" >&2
  exit 1
fi

# DASHBOARD_KEY is the only secret that opens the dashboard pages. Without a
# usable one the app keeps them closed while uploads keep working, so this
# only warns; the value itself is never printed.
if [ -z "${DASHBOARD_KEY:-}" ] || [ "${DASHBOARD_KEY}" = "${TEAM_TOKEN}" ]; then
  echo "WARNING: DASHBOARD_KEY is unset or equal to TEAM_TOKEN — the dashboard pages stay closed until it is set to a different secret (see .env.example). Uploads keep working." >&2
fi

# The image declares no VOLUME (Railway refuses to build one), so a container
# started without a mount on the data directory keeps every upload in its own
# layer and loses it when it is recreated. Warn rather than refuse: a throwaway
# trial run is a fair use. GNOMON_MOUNTINFO exists for the entrypoint test.
data_dir="${DATA_DIR:-/data}"
# A symlinked data directory counts where it points.
resolved="$data_dir"
if [ -e "$data_dir" ]; then resolved="$(readlink -f "$data_dir")" || resolved="$data_dir"; fi
mountinfo="${GNOMON_MOUNTINFO:-/proc/self/mountinfo}"
# Persisted when some mount other than / is the directory or one of its
# parents. Field 5 is the mount point, with spaces, tabs, newlines and
# backslashes escaped as octal. The path goes in through the environment
# because awk -v would read its backslashes as escapes.
on_a_mount() {
  GNOMON_DATA_PATH="$resolved" awk '
    BEGIN { d = ENVIRON["GNOMON_DATA_PATH"]; sub(/\/+$/, "", d) }
    {
      mp = $5
      gsub(/\\040/, " ", mp); gsub(/\\011/, "\t", mp); gsub(/\\012/, "\n", mp)
      gsub(/\\134/, "\\", mp)
    }
    mp != "/" && (d == mp || index(d, mp "/") == 1) { found = 1 }
    END { exit !found }
  ' "$mountinfo"
}
if [ -r "$mountinfo" ] && ! on_a_mount; then
  echo "WARNING: $data_dir is not a mounted volume — uploads will be lost when this container is recreated. Mount a volume or a host directory on $data_dir (see docs/teams/dashboard.md)." >&2
fi

exec node server.js
