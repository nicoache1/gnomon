import { NextResponse } from "next/server";
import { OIDC_FLOW_COOKIE, OIDC_FLOW_PATH, finishSignIn } from "@/lib/oidc";
import { oidcSettings } from "@/lib/oidc-config";
import { MEMBER_SESSION_MAX_AGE_S, SESSION_COOKIE, issueMemberSession } from "@/lib/session";

const seeOther = (location: string) => new NextResponse(null, { status: 303, headers: { Location: location } });

/** Where the provider sends the browser back, for page and CLI sign-ins alike. */
export async function GET(req: Request): Promise<Response> {
  const settings = oidcSettings();
  if (!settings) return seeOther("/login");
  const secure = settings.publicUrl.startsWith("https:");

  const result = await finishSignIn(req, settings);
  let res: NextResponse;
  if (!result.ok) {
    // A fixed code; /login maps it to a fixed message.
    res = seeOther(`/login?error=${result.error}`);
  } else {
    res = seeOther(result.flow.purpose === "page" ? result.flow.next : "/");
    res.cookies.set(SESSION_COOKIE, await issueMemberSession(result.email), {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: MEMBER_SESSION_MAX_AGE_S,
    });
  }
  // One use only: a replayed callback finds no flow to finish.
  res.cookies.set(OIDC_FLOW_COOKIE, "", { httpOnly: true, sameSite: "lax", secure, path: OIDC_FLOW_PATH, maxAge: 0 });
  return res;
}
