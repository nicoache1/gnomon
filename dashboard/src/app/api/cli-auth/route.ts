import { NextResponse } from "next/server";
import { checkTeamToken, issueTokens, isLoopbackRedirect } from "@/lib/auth";
import { getDb, upsertPerson, uploadedMonths } from "@/lib/db";
import { uploadHistory } from "@/lib/history";
import { clearFails, clientIp, isRateLimited, recordFail } from "@/lib/rate-limit";

export async function POST(req: Request): Promise<Response> {
  const ip = clientIp(req);
  const now = Date.now();

  // Shed throttled callers before reading or parsing the body — that traffic is
  // exactly what the throttle exists to stop paying for.
  if (isRateLimited("team-token", ip, now)) {
    // Never log the submitted token — only the outcome and source.
    console.warn(`[cli-auth] rate-limited failed auth from ${ip}`);
    return NextResponse.json({ error: "too many attempts, try again later" }, { status: 429 });
  }

  const form = new URLSearchParams(await req.text());
  const teamToken = form.get("team_token") ?? "";
  const name = (form.get("name") ?? "").trim();
  // Case is normalized by upsertPerson, which owns person identity.
  const email = (form.get("email") ?? "").trim();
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

  // Relative on purpose: the standalone server binds 0.0.0.0, and behind a
  // platform proxy req.url carries that address, not the host the browser used.
  const backToForm = (error: string) => {
    const back = new URLSearchParams({ error, redirect_uri: redirectUri, count: String(count) });
    return new NextResponse(null, { status: 303, headers: { Location: `/cli-auth?${back}` } });
  };

  if (!checkTeamToken(teamToken)) {
    recordFail("team-token", ip, now);
    console.warn(`[cli-auth] invalid team token from ${ip}`);
    return backToForm("Invalid team token");
  }
  if (!name || !/.+@.+\..+/.test(email)) return backToForm("Name and a valid email are required");
  clearFails("team-token", ip);

  const db = getDb();
  const person = upsertPerson(db, email, name);
  const tokens = await issueTokens(person, count);

  const dest = new URL(redirectUri);
  dest.searchParams.set("tokens", JSON.stringify(tokens));
  // `uploaded` is the legacy alias; `uploaded_history` is the current contract
  // generation the CLI prefers (gnomon/upload/mirdash.py:_history_from_query).
  // Emitting only the alias makes the CLI fall back to its pre-contract planner.
  dest.searchParams.set("uploaded", JSON.stringify(uploadedMonths(db, person.id)));
  dest.searchParams.set(
    "uploaded_history",
    JSON.stringify({ outcome: "valid", months: uploadHistory(db, person.id) })
  );
  return NextResponse.redirect(dest, 302);
}
