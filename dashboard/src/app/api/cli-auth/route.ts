import { NextResponse } from "next/server";
import { checkTeamToken, isLoopbackRedirect, teamTokenConfigured } from "@/lib/auth";
import { backToCli, backToCliForm } from "@/lib/cli-callback";
import { OIDC_FLOW_COOKIE, OIDC_FLOW_MAX_AGE_S, OIDC_FLOW_PATH, startSignIn } from "@/lib/oidc";
import { oidcState } from "@/lib/oidc-config";
import { clearFails, clientIp, isRateLimited, recordFail } from "@/lib/rate-limit";

export async function POST(req: Request): Promise<Response> {
  const ip = clientIp(req);
  const now = Date.now();
  const oidc = oidcState();

  // Half-configured OIDC: no sign-in at all. Falling back to the typed-email
  // form would reopen the impersonation OIDC is there to close. The page
  // renders no form in this state, so only a hand-made request gets here.
  if (oidc.mode === "misconfigured") {
    return NextResponse.json({ error: "sign-in is not configured" }, { status: 503 });
  }
  const askToken = oidc.mode === "off" || teamTokenConfigured();

  // Shed throttled callers before reading or parsing the body — that traffic is
  // exactly what the throttle exists to stop paying for.
  if (askToken && isRateLimited("team-token", ip, now)) {
    // Never log the submitted token — only the outcome and source.
    console.warn(`[cli-auth] rate-limited failed auth from ${ip}`);
    return NextResponse.json({ error: "too many attempts, try again later" }, { status: 429 });
  }

  const form = new URLSearchParams(await req.text());
  const teamToken = form.get("team_token") ?? "";
  const redirectUri = form.get("redirect_uri") ?? "";
  // Coerce the request field here; the hard [1,12] cap stays in issueTokens.
  const requested = Number(form.get("count"));
  const count = Number.isFinite(requested) ? Math.trunc(requested) : 1;

  if (!isLoopbackRedirect(redirectUri)) {
    // Backstop only — the page refuses to render a form for a bad redirect_uri,
    // so a human never reaches this.
    return NextResponse.json(
      { error: "redirect_uri must be a http://127.0.0.1 or http://localhost URL" },
      { status: 400 }
    );
  }

  if (askToken) {
    if (!checkTeamToken(teamToken)) {
      recordFail("team-token", ip, now);
      console.warn(`[cli-auth] invalid team token from ${ip}`);
      return backToCliForm("token", redirectUri, count);
    }
  }

  if (oidc.mode === "on") {
    // The provider, not this form, says who is uploading: any typed name or
    // email is ignored. Spend the throttle's failures only once the token
    // checked out, as the typed-email path does below.
    if (askToken) clearFails("team-token", ip);
    let started: Awaited<ReturnType<typeof startSignIn>>;
    try {
      started = await startSignIn(oidc.settings, { purpose: "cli", redirectUri, count });
    } catch (err) {
      console.warn(`[cli-auth] provider unavailable: ${(err as Error).name}`);
      return backToCliForm("provider", redirectUri, count);
    }
    const res = new NextResponse(null, { status: 303, headers: { Location: started.location.toString() } });
    res.cookies.set(OIDC_FLOW_COOKIE, started.flowCookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: oidc.settings.publicUrl.startsWith("https:"),
      path: OIDC_FLOW_PATH,
      maxAge: OIDC_FLOW_MAX_AGE_S,
    });
    return res;
  }

  const name = (form.get("name") ?? "").trim();
  // Case is normalized by upsertPerson, which owns person identity.
  const email = (form.get("email") ?? "").trim();
  if (!name || !/.+@.+\..+/.test(email)) return backToCliForm("identity", redirectUri, count);
  clearFails("team-token", ip);

  return backToCli(redirectUri, { email, name }, count);
}
