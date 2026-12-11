# Feature: railway-deploy-button — one-click "Deploy on Railway" for the self-hosted dashboard, with a page login
Branch: `cancun/dnzt9` · Delivery: ask-on-risk (forecast ~600 authored lines; strategy asked only when publishing) · Test runner: `cd dashboard && pnpm test` (vitest) + `pnpm test:e2e` (Playwright on the standalone server)

## Specs

- **S1 — One-click deploy on Railway.** "que habria que hacer para poner un boton como el de heroku que hablaba y que todo ande?" Platform chosen after the free-tier check: "Pero Railway tiene un disco de 0.5 gratis? Porque con eso me datia" → "Si, me parece que con eso esta". Acceptance: the dashboard image builds on Railway (no `VOLUME` instruction, which Railway rejects); state persists on a Railway volume mounted at `/data`; the non-root image can write it (assumption: template sets `RAILWAY_RUN_UID=0`, Railway's documented fix); the template recipe (source, root dir, volume, generated `TEAM_TOKEN`, port, healthcheck) is written down; the README/docs carry the button once the template URL exists. The template itself is created by the user in the Railway dashboard (not config-as-code).
- **S2 — Login on the dashboard pages with the shared TEAM_TOKEN.** Proposal accepted with "Ok dale": "que el login de las páginas use el mismo `TEAM_TOKEN` que el equipo ya tiene … pedir el `TEAM_TOKEN` una vez y guardarlo en una cookie". Acceptance: an unauthenticated request to a dashboard page (`/`, `/p/...`) is sent to `/login` and returns there after sign-in (same-origin paths only); a wrong token is refused and counts toward the existing sign-in throttle; the cookie is HttpOnly, SameSite=Lax, Secure over HTTPS; `/cli-auth`, `/api/cli-auth` and `/api/gnomon/ingest` behave exactly as before. Assumption (from the rotation advice already given to the user: "hay que rotar el `TEAM_TOKEN`"): rotating `TEAM_TOKEN` invalidates existing page sessions.
- **S3 — Documentation.** "como parte de tarea habria que actualizar la documentacion, fijate donde". Every doc that says the pages have no login, or describes running/deploying the dashboard, is updated: `README.md`, `docs/teams/dashboard.md`, `dashboard/deploy/README.md`, plus the Railway recipe.
- **S4 — Health checks keep checking the app (derived, not requested).** With pages behind a login, `GET /` answers with a redirect before touching the database, so the existing health gates (`deploy.sh`, compose healthcheck) would pass on a broken app. A public `/api/health` that opens the database replaces `/` in those gates and is Railway's healthcheck path.

## Tasks

| ID | Task | S# | Route | Risk | Status | Commit / evidence |
|---|---|---|---|---|---|---|
| T1 | Page login: session cookie, `/login`, `/api/login`, `proxy.ts`, page-level check, tests, smoke script | S2 | inline (no Writer trigger: one unit) | item 2 (auth) | in progress | |
| T2 | `/api/health` + health gates in `deploy.sh` and both compose files | S4 | inline | item 5 (deploy) | pending | |
| T3 | Drop `VOLUME /data` from the Dockerfile | S1 | inline | item 5 (image) | pending | |
| T4 | Docs + Railway template recipe | S1,S3 | inline | none | pending | |
| T5 | User creates and publishes the Railway template; add the button URL | S1 | external (user) | none | blocked on user | |
| T6 | Click-deploy from a clean Railway account: upload with the CLI, redeploy, data survives | S1 | external (user) | — | blocked on T5 | |

## Log

- **L1 (2026-12-11, user):** "Si, me parece que con eso esta, usando odd, que habria que hacer para poner un boton como el de heroku que hablaba y que todo ande?"
- **L2 (2026-12-11, user):** "Ok dale, y como parte de tarea habria que actualizar la documentacion, fijate donde"
- **L3 (evidence):** Railway rejects Dockerfiles with `VOLUME` (Station threads); mounts volumes as root, fix `RAILWAY_RUN_UID=0` (docs.railway.com/volumes/reference); templates are built in the dashboard, `${{secret(len, alphabet)}}` generates values (docs.railway.com/templates/create). Free plan: one 0.5 GB volume, $5/month credit, services stop when it runs out (docs.railway.com/pricing/free-trial). Next 16.2.10: `proxy.ts` replaces middleware and runs on Node.js (bundled docs). `rate-limit.ts` keys on the leftmost `x-forwarded-for` only with `TRUST_PROXY=1`, so the template leaves it unset.
- **L4 (decision):** Redirects from the new code use relative `Location` headers so they never depend on how the standalone server reconstructs its own origin behind Railway's proxy.
