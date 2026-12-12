# Maintaining the Railway template

The "Deploy on Railway" button in the README and in
[`docs/teams/dashboard.md`](../../docs/teams/dashboard.md) opens a Railway
template. Railway keeps templates in its dashboard, not in this repository, so
this file is the record of how ours is built. Rebuild it from here if it is
ever lost or needs changing.

## Building the template

In Railway, open **Templates → New Template** and add one service:

1. **Source:** the GitHub repository `xmartlabs/gnomon`, **Root Directory**
   `dashboard`. Railway builds `dashboard/Dockerfile`. The Dockerfile must not
   declare `VOLUME`: Railway refuses to build one that does
   (`tests/dockerfile.test.ts` pins this).
2. **Variables:**

   | Variable | Value | Why |
   | --- | --- | --- |
   | `TEAM_TOKEN` | `${{secret(48, "0123456789abcdef")}}` | A random 48-character hex token for each deploy. The container refuses to start without it |
   | `PORT` | `3000` | The port the image listens on |
   | `RAILWAY_RUN_UID` | `0` | Railway mounts volumes as root, and the image runs as `node`, which could not write `/data` otherwise. This runs the container as root on Railway only |
   | `LLM_API_KEY` | empty, optional | Turns on the AI coach. Describe it as optional in the template |

   Leave `TRUST_PROXY` unset. All traffic reaches the container through
   Railway's proxy, and with `TRUST_PROXY=1` the sign-in throttle would key on
   the leftmost `x-forwarded-for` address, which the client controls. Unset,
   every client shares one throttle bucket, so a flood of wrong tokens can
   lock sign-in for a minute but cannot buy unlimited guesses.

   Leave `JWT_SECRET` unset as well. A service with a volume runs one replica,
   and the app keeps a generated secret on the volume.
3. **Volume:** right-click the service, **Attach Volume**, mount path `/data`.
   All dashboard state lives there: the SQLite database, the persisted JWT
   secret and the coach cache.
4. **Networking:** generate a public domain on port 3000.
5. **Healthcheck path:** `/api/health`. It answers 200 only when the database
   opens, and needs no sign-in.

Then **Create** and **Publish** the template, copy its URL, and put its code in
place of `RAILWAY_TEMPLATE_CODE` in `README.md` and `docs/teams/dashboard.md`.

## Checking a template change

Deploy from an account that has never deployed it, then:

1. Open the public URL: it redirects to `/login`.
2. Sign in with the `TEAM_TOKEN` from the service's Variables tab.
3. Upload from a machine with transcripts:
   `uvx gnomon-cli --dashboard-url=https://<the-domain>`. Enter a wrong token
   once first: the form must come back on the public domain, not on
   `0.0.0.0`.
4. Redeploy the service. The browser stays signed in, because the session
   key lives on the volume, and the upload is still there.
