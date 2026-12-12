import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyViewerSession } from "@/lib/session";

/**
 * Every dashboard page needs a page session. The pages each check again
 * (requireViewer), so this is the friendly redirect, not the only gate.
 */
export async function proxy(req: NextRequest) {
  if (await verifyViewerSession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  const login = req.nextUrl.clone();
  login.pathname = "/login";
  login.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  // Next's proxy runtime rejects a relative Location, so this is absolute;
  // nextUrl takes its host from the request's Host header, which platform
  // proxies (Railway, Render) pass through as the public one.
  return NextResponse.redirect(login, 307);
}

export const config = {
  // Public: the sign-in pages, the upload confirmation (it shows no data), the
  // CLI's endpoints (they carry their own auth), the health check, and Next's
  // static assets. Each public route is anchored to a whole segment, so
  // /loginx or /cli-authx are still gated.
  matcher: [
    "/((?!(?:login|uploaded|cli-auth|api/login|api/cli-auth|api/gnomon/ingest|api/health)(?:/|$)|_next/static/|_next/image|icon\\.svg$|favicon\\.ico$).*)",
  ],
};
