# Feature: dashboard-key — a separate DASHBOARD_KEY reads the dashboard; TEAM_TOKEN only uploads (phase 1 of the access model)
Branch: `moscow/ptbp1` · Design: `docs/specs/2026-12-11-dashboard-key-design.md` · Delivery: ask-on-risk (forecast ~300 authored lines) · Test runner: `cd dashboard && pnpm test` (vitest) + `pnpm test:e2e` (Playwright) + `dashboard/deploy/tests/*.sh`

## Specs

- **S1 — A separate key opens the dashboard.** "Por ahora usemos otra cosa ademas de token, que sea una clave que sirva para entrar al dashboard y ver a todos". Acceptance: `/api/login` accepts only `DASHBOARD_KEY`; `TEAM_TOKEN` submitted there is refused as invalid; page sessions are bound to `DASHBOARD_KEY` (rotating it invalidates every session; rotating `TEAM_TOKEN` does not); `/cli-auth`, `/api/cli-auth` and `/api/gnomon/ingest` behave exactly as before; the login form asks for the dashboard key and its invalid message says so.
- **S2 — Fail closed without the key.** Proposal accepted with "Si, me parece bien": "Cerrar el dashboard … `/login` muestra 'falta configurar `DASHBOARD_KEY`' y no deja entrar a nadie". Acceptance: with `DASHBOARD_KEY` unset, empty, or equal to `TEAM_TOKEN` (designer call, accepted with the design), no session verifies, `/api/login` sets no cookie and does not count a failed attempt, and `/login` shows a fixed "not configured" message instead of the form; the container still boots and uploads still work.
- **S3 — Deploy and docs carry the new variable.** Design approved with "Si, claro". Acceptance: `.env.example`, the Railway recipe (`dashboard/deploy/RAILWAY.md`, generated `${{secret(…)}}`), the deploy workflow, compose/deploy scripts that pass env, e2e config and smoke script provide `DASHBOARD_KEY`; `docs/teams/dashboard.md`, `dashboard/deploy/README.md`, `README.md` describe two secrets. Adding the variable to the live Railway template is a user step.

## Tasks

| ID | Task | S# | Route | Risk | Status | Commit / evidence |
|---|---|---|---|---|---|---|
| T1 | `DASHBOARD_KEY` check, session binding, `/api/login`, `/login` page, unit tests | S1,S2 | inline (one unit, no Writer trigger) | item 2 (auth), item 3 (config contract) | pending | |
| T2 | Deploy config, e2e config, smoke script, docs | S3 | inline | item 5 (deploy) | pending | |

## Log

- **L1 (2026-12-11, user):** "Hay algo que no me cierra, - cualquiera que tenga acceso al token tiene acceso a ver todos los datos de toda la empresa, pero precisa el token para subir, entonces no me cierra eso - no hay prueba de identidad de ninguna forma, cualquiera puede poner que es cualquiera, y eso es raro mirdash usa google account por ejemplo,que se nos ocurre? usemos /superpowers:brainstorming"
- **L2 (2026-12-11, user):** "El manager ve todo, pero cada uno ve solo sus metricas" / "Y si, no lo podemos arar a google, tens razon" — target model for phase 2 (OIDC, generic provider; manager vs member visibility).
- **L3 (2026-12-11, user):** "Por ahora usemos otra cosa ademas de token, que sea una clave que sirva para entrar al dashboard y ver a todos" — phase 1 scope. Consequence stated and not objected: members see nothing until phase 2; upload impersonation stays open until phase 2.
- **L4 (2026-12-11, user):** "Si, me parece bien" (fail closed) · "Ok me parece bien, es importante que usemos ODD" · "Si, claro" (design approved).
