import { NextResponse } from "next/server";
import { issueTokens } from "@/lib/auth";
import { getDb, upsertPerson, uploadedMonths } from "@/lib/db";
import { uploadHistory } from "@/lib/history";

/**
 * Hands a signed-in uploader back to the CLI's loopback listener: upload
 * tokens plus what this person already uploaded. Shared by the typed-email
 * sign-in and the OIDC callback, so both speak the same contract.
 */
export async function backToCli(
  redirectUri: string,
  identity: { email: string; name: string },
  count: number
): Promise<Response> {
  const db = getDb();
  const person = upsertPerson(db, identity.email, identity.name);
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

/** Back to the /cli-auth form with a fixed error code, the callback and count kept. Relative on purpose. */
export function backToCliForm(error: string, redirectUri: string, count: number): Response {
  const back = new URLSearchParams({ error, redirect_uri: redirectUri, count: String(count) });
  return new NextResponse(null, { status: 303, headers: { Location: `/cli-auth?${back}` } });
}
