<span class="gn-label">Teams</span>

# Self-hosted dashboard

<p class="gn-thesis">The team dashboard collects the profiles your teammates share and shows the team's AQ, its trend and each person's profile. You run it yourself: one container and one volume, and the data stays on your server.</p>

## Deploy on Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/WjICSD?utm_medium=integration&utm_source=button&utm_campaign=gnomon)

1. Click the button, sign in to Railway and press **Deploy**. The template creates the dashboard, a volume for its data, a random `TEAM_TOKEN` and a random `DASHBOARD_KEY`. Fill in `LLM_API_KEY` if you want the AI coach.
2. When the deploy finishes, open the service's **Settings → Networking** for its public URL, such as `https://gnomon-production.up.railway.app`.
3. Copy `TEAM_TOKEN` from the service's **Variables** tab and share it with your team privately, together with the URL. Keep `DASHBOARD_KEY` for whoever reads the team's metrics: it is the only secret that opens the dashboard.
4. Each teammate [points the CLI](#point-the-cli-at-your-dashboard) at that URL.

Railway's free plan is enough for a team: its 0.5 GB volume holds one upload per person per month, each at most 900 KiB, and usually much smaller. Two limits matter. When the plan's $5 monthly credit runs out, the dashboard stops until the next billing cycle; the data stays on the volume. And Railway deletes volumes created during the free trial 30 days after the trial's credits expire, so move the account to the Free or Hobby plan before then. See [Railway's plans](https://docs.railway.com/pricing/plans).

## Run it with Docker

```bash
git clone https://github.com/xmartlabs/gnomon && cd gnomon
cp .env.example .env          # set TEAM_TOKEN and DASHBOARD_KEY (openssl rand -hex 24, once each)
docker compose up -d          # the dashboard runs at http://localhost:3000
```

The container refuses to start without `TEAM_TOKEN`, so a misconfigured deploy fails loudly instead of accepting uploads from anyone. Without `DASHBOARD_KEY` it starts and accepts uploads, but the dashboard stays closed: the sign-in page says the key is missing.

All dashboard state (the SQLite database, the signing secret, the coach cache) lives in `/data` inside the container. The compose file mounts the `gnomon-data` volume there. If you run the image some other way, mount a volume or a host directory on `/data` yourself, or every upload is lost when the container is recreated. The container logs a `WARNING` at start when `/data` is not a mount.

To deploy to your own Linux VM with a GitHub Actions workflow, follow [Deploying to a Linux VM](#deploying-to-a-linux-vm) below.

## Point the CLI at your dashboard

Each teammate runs a [sharing run](sharing.md) against your server. The `gnomon` command is the generic client: it has no default server, no mirdash branding and no release check, so it fits a self-hosted dashboard best:

```bash
uvx gnomon-cli --dashboard-url=http://localhost:3000
```

`xl-ai-insights` works too, and keeps its mirdash default when no URL is set:

```bash
uvx --from gnomon-cli xl-ai-insights --mirdash-base=http://localhost:3000
```

They sign in with the shared `TEAM_TOKEN` plus their name and email. Both commands choose the server with the same rules, in this order; the first match wins, and every flag beats every environment variable:

| Method | How |
|--------|-----|
| Flag | `--dashboard-url=https://your-server.example.com` |
| Flag (legacy) | `--mirdash-base=https://your-server.example.com` |
| Environment variable | `GNOMON_DASHBOARD_URL=https://your-server.example.com` |
| Environment variable (legacy) | `GNOMON_MIRDASH_BASE=https://your-server.example.com` |
| Config file | `~/.config/gnomon/config.json` containing `{"dashboard_url": "https://your-server.example.com"}` |
| Config file (legacy) | `~/.config/gnomon/config.json` containing `{"mirdash_base": "https://your-server.example.com"}` |
| Default | `https://mirdash.xmartlabs.com` for `xl-ai-insights`; none for `gnomon` |

Because the rules are shared, an exported `GNOMON_DASHBOARD_URL` or a `dashboard_url` config entry also sends `xl-ai-insights` uploads to that server. Pass `--mirdash-base` to send a single run elsewhere.

### Sign in without the browser form

`gnomon` can take the sign-in values itself, so nobody has to paste `TEAM_TOKEN` into the form on every run:

```bash
export GNOMON_TEAM_TOKEN=...   # or --team-token=...
uvx gnomon-cli --dashboard-url=https://your-server.example.com --name="Grace Hopper" --email=grace@company.com
```

| Value | Flag | Environment variable |
|-------|------|----------------------|
| Team token | `--team-token=TOKEN` | `GNOMON_TEAM_TOKEN` |
| Name | `--name=NAME` | `GNOMON_NAME` |
| Email | `--email=EMAIL` | `GNOMON_EMAIL` |

Each flag beats its environment variable. With all three set, `gnomon` signs in and uploads without opening a browser, which also works on a headless machine or in CI. With only the team token, it opens the usual form with the token already filled in, and you type your name and email.

Prefer the environment variable for the token: a flag stays in your shell history. A prefilled form carries the token in its URL (`/cli-auth?team_token=...`), so it also reaches your browser history and the server's request logs. `TEAM_TOKEN` only uploads, but anyone holding it can upload under any name, so rotate it if it leaks.

After an upload, the CLI opens a confirmation page that anyone can see. It shows no metrics; its link to your profile asks for `DASHBOARD_KEY`.

The config file lives outside the repository, so it is never committed. Without any of these, `xl-ai-insights` keeps using the default server, so a self-hosted dashboard is entirely opt-in. Without a URL, `gnomon` still runs the local analysis and then exits with `dashboard URL required to upload; use --local or --dashboard-url=URL`; `gnomon --local` behaves like `xl-ai-insights --local`.

### From Python

The same pipeline is available as an API for scripts:

```python
from gnomon.gnomon import Gnomon, GnomonRunError

summary = Gnomon(sources=["claude"]).analyze()  # local only, returns summary.json
Gnomon(dashboard_url="http://localhost:3000").run(mode="backfill", months=3)
```

`run()` returns `None` when the pipeline exits 0, which includes runs that shared nothing, such as a cancelled login. Any other exit raises `GnomonRunError`.

Only `summary.json` is uploaded; prompts and file contents never leave each machine. See [Privacy](../project/privacy.md#what-is-uploaded).

## Settings

`.env.example` at the root of the repository lists every setting:

| Variable | Required | What it does |
|----------|----------|--------------|
| `TEAM_TOKEN` | Yes | Shared secret your team enters in the CLI to upload. It does not open the dashboard. The container won't start without it |
| `DASHBOARD_KEY` | Yes, to read the dashboard | The only secret that opens the dashboard, which shows every person's metrics. Give it only to whoever should see the whole team. Unset, empty or equal to `TEAM_TOKEN`, the dashboard stays closed; uploads keep working |
| `JWT_SECRET` | No | Signing secret for the short-lived upload tokens. When unset, one is generated on first boot and kept in the data volume. Set it only if you run more than one replica |
| `TRUST_PROXY` | No | Set to `1` only when a reverse proxy sits in front of the container and the port is unreachable any other way. Left unset, sign-in throttling can't be bypassed by faking `x-forwarded-for` |
| `LLM_API_KEY` | No | An Anthropic API key. Turns on the AI coach: short written suggestions on each profile and for the team. Without it the coach is hidden, and a coach failure never breaks a page |
| `LLM_MODEL` | No | The coach's model. Defaults to `claude-haiku-4-5` |
| `MAX_INGEST_BYTES` | No | Largest accepted upload, in bytes. Defaults to 900 KiB, the same limit the CLI applies before sending |

## What the dashboard shows

Everything is computed when a page loads, from the raw `summary.json` uploads, so a newer CLI never needs a server migration. Each upload belongs to one person and one month. The calculations live in [`dashboard/src/lib/metrics.ts`](https://github.com/xmartlabs/gnomon/blob/main/dashboard/src/lib/metrics.ts). For what the scores mean, see [How scoring works](../metrics/how-scoring-works.md).

### Team page

A month selector offers the three most recent months with uploads. Every team figure is for the selected month and counts only the people who uploaded that month. The tier distribution says how many people that is.

- **Team AQ and its change.** The average AQ of the people who uploaded, rounded. The change is the average of each person's change from their previous upload.
- **Team trend.** The team AQ for each of the three months in the selector.
- **Tokens and cost.** Total tokens for the month, and an estimated cost, each with the change from the previous month. Each person counts once, from their upload for that exact month.
- **Pillar averages.** The average 0-100 score of each AQ pillar, with its share of AQ beside it.
- **Model mix.** Each model's share of the month's tokens. The three largest models are shown and the rest are grouped as "Other".
- **Tier distribution.** How many people are at each of the six AQ levels, from Novice to Elite. Levels with nobody in them are still shown.
- **People table.** One row per person from their latest upload: AQ, level, change from the previous upload, an AQ sparkline, their strongest pillar, tokens and cost. The strongest pillar is the one with the highest 0-100 score. A pillar's weight is only its share of AQ, so it doesn't factor into the pick.

Cost is an estimate, not a bill. Tokens are priced per model from approximate list prices in [`dashboard/src/lib/pricing.ts`](https://github.com/xmartlabs/gnomon/blob/main/dashboard/src/lib/pricing.ts): input, output, cache reads and cache writes each have their own price per million tokens. The price is picked by matching the model name (`opus`, `sonnet`, `haiku`, `gpt`, `gemini`), and an unknown model gets the mid-tier price. Edit that file to match what your team actually pays.

### Person page

One person's profile for one month, with links to their previous and next months:

- **AQ and level**, the change from the previous upload, and the level over time.
- **GStack scorecard**: the three build axes, each with its trend.
- **AQ breakdown**: every pillar and its axes with their scores.
- **Counters**: planning ratio, error recovery, errors per 100 tool calls, average iteration depth, git churn, median fan-out, compounding writes and active days. These are plain counts from the upload. They don't judge.
- **Usage**: sessions, prompts and tool calls per prompt for the month.
- **Model mix**: each model's share of the person's turns.
- **Archetype**, and AI coaching suggestions when `LLM_API_KEY` is set.

## Signing in to the dashboard

Reading the dashboard needs `DASHBOARD_KEY`, a secret separate from the `TEAM_TOKEN` your team uploads with. Everyone who uploads has `TEAM_TOKEN`; only whoever should see the whole team gets `DASHBOARD_KEY`. The first visit opens a sign-in page, and the browser then keeps a session for 30 days.

Changing `DASHBOARD_KEY` signs every browser out at once. Changing `TEAM_TOKEN` signs nobody out of the dashboard; rotate it when someone leaves the team, and the CLI asks for the new one at its next sign-in.

The dashboard stays closed while `DASHBOARD_KEY` is unset, empty or equal to `TEAM_TOKEN`: an equal key would let everyone who uploads read everyone else's metrics again. Teammates cannot see their own profile on the dashboard yet; they read their results in the CLI and in the `profile.html` each run writes.

While nobody has uploaded yet, the dashboard shows the upload steps with a **Reveal** button for `TEAM_TOKEN`, so whoever holds the dashboard key can paste it into the CLI sign-in or pass it to the team. The token is fetched only on that click, never written into the page, and hides itself again after 30 seconds. This means a browser session can recover `TEAM_TOKEN`: if a laptop with a session is lost, rotate `DASHBOARD_KEY`, which signs that browser out, and `TEAM_TOKEN`.

`DASHBOARD_KEY` is still one shared secret, and an upload does not prove who sent it, so a private network is still the safer place for the dashboard when you can choose. `/api/health` needs no sign-in and answers only whether the database opens; deploy health checks use it.

## Deploying to a Linux VM

This guide is maintained next to the deploy code, in [`dashboard/deploy/README.md`](https://github.com/xmartlabs/gnomon/blob/main/dashboard/deploy/README.md).

--8<-- "dashboard/deploy/README.md:2"
