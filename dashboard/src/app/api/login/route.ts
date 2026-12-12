import { NextResponse } from "next/server";
import { checkTeamToken } from "@/lib/auth";
import { clearFails, clientIp, isRateLimited, recordFail } from "@/lib/rate-limit";
import { SESSION_COOKIE, SESSION_MAX_AGE_S, issueViewerSession, safeNext } from "@/lib/session";

/** A 303 to a relative path — the public origin is not ours to know behind a proxy. */
const seeOther = (location: string) => new NextResponse(null, { status: 303, headers: { Location: location } });

export async function POST(req: Request): Promise<Response> {
  const ip = clientIp(req);
  const now = Date.now();

  // Read before the throttle check on purpose: the throttled bounce must carry
  // `next` back to the form. The body is a few bytes, and every unthrottled
  // request reads it anyway, so a locked-out client costs nothing extra.
  const form = new URLSearchParams(await req.text());
  const next = safeNext(form.get("next"));

  // The same throttle as the CLI sign-in: both forms guess the same TEAM_TOKEN,
  // so they must spend from one budget. A browser posted this form, so it goes
  // back to the form with a message, and the destination, rather than to a
  // bare JSON 429.
  if (isRateLimited(ip, now)) {
    console.warn(`[login] rate-limited failed auth from ${ip}`);
    return seeOther(`/login?${new URLSearchParams({ error: "throttled", next })}`);
  }

  if (!checkTeamToken(form.get("team_token") ?? "")) {
    recordFail(ip, now);
    console.warn(`[login] invalid team token from ${ip}`);
    const back = new URLSearchParams({ error: "invalid", next });
    return seeOther(`/login?${back}`);
  }
  clearFails(ip);

  const res = seeOther(next);
  res.cookies.set(SESSION_COOKIE, await issueViewerSession(), {
    httpOnly: true,
    sameSite: "lax",
    // Platform proxies terminate TLS, so the scheme the browser used arrives
    // as a header. Spoofing it only makes the spoofer's own cookie stricter.
    secure: req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  return res;
}
