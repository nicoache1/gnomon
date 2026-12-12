/**
 * The origin a teammate should point the CLI at: PUBLIC_URL, else this server
 * as the browser reached it. Behind a platform proxy (Railway, a load balancer) the container
 * only sees its own bind address, so the proxy's forwarded host and scheme win.
 */
type HeaderBag = Pick<Headers, "get">;

const FALLBACK = "http://localhost:3000";
// A bare hostname or IPv4 with an optional port. Anything else (a path, a
// space, a quote) is refused, so a forged Host header cannot reshape the
// command printed on the page.
const HOST = /^[A-Za-z0-9.-]+(:\d{1,5})?$/;

const first = (value: string | null): string => (value ?? "").split(",")[0].trim();

/** PUBLIC_URL as an origin, when it is a bare http(s) origin; anything else is ignored. */
function configuredOrigin(): string | null {
  const url = URL.parse(process.env.PUBLIC_URL ?? "");
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) return null;
  if (url.pathname !== "/" || url.search || url.hash) return null;
  return url.origin;
}

/**
 * PUBLIC_URL wins when set: the headers are only a guess, and a forged Host
 * would otherwise choose the --dashboard-url printed on the public /login page.
 */
export function publicOrigin(headers: HeaderBag): string {
  const configured = configuredOrigin();
  if (configured) return configured;
  const host = first(headers.get("x-forwarded-host")) || first(headers.get("host"));
  if (!host || !HOST.test(host)) return FALLBACK;
  const proto = first(headers.get("x-forwarded-proto"));
  return `${proto === "https" ? "https" : "http"}://${host}`;
}

/** The one command each teammate runs to upload; they sign in with TEAM_TOKEN. */
export function uploadCommand(origin: string): string {
  return `uvx gnomon-cli --dashboard-url=${origin}`;
}
