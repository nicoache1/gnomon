import { SignJWT, jwtVerify } from "jose";
import crypto from "node:crypto";
import { signingSecret } from "@/lib/auth";

/**
 * Page sessions: the team signs in to READ the dashboard with the same shared
 * TEAM_TOKEN the CLI uses to upload, once per browser, and keeps a cookie.
 */
export const SESSION_COOKIE = "gnomon_session";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

/**
 * Bound to TEAM_TOKEN: rotating the token (someone left the team) changes this
 * key, so every existing page session stops verifying at once. It is also a
 * different key from the upload tokens', so neither kind of token can stand in
 * for the other.
 */
function viewerKey(teamToken: string): crypto.KeyObject {
  const mac = crypto.createHmac("sha256", signingSecret()).update(`viewer:${teamToken}`).digest();
  return crypto.createSecretKey(mac);
}

export async function issueViewerSession(): Promise<string> {
  return new SignJWT({ scope: "viewer" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_S}s`)
    .sign(viewerKey(process.env.TEAM_TOKEN ?? ""));
}

export async function verifyViewerSession(token: string | undefined): Promise<boolean> {
  const teamToken = process.env.TEAM_TOKEN ?? "";
  if (!token || !teamToken) return false;
  try {
    const { payload } = await jwtVerify(token, viewerKey(teamToken), { algorithms: ["HS256"] });
    return payload.scope === "viewer";
  } catch {
    return false;
  }
}

const LOCAL = "http://local.invalid";

/**
 * Where to send the browser after sign-in. Only a path on this same site:
 * `//host`, `/\host` and absolute URLs would turn the login form into an open
 * redirect. The NORMALIZED path is checked too — dot segments collapse
 * `/.//evil.com` and `/a/..//evil.com` into `//evil.com` during parsing.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.includes("\\")) return "/";
  const url = URL.parse(raw, LOCAL);
  if (!url || url.origin !== LOCAL || url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search;
}

/**
 * The /login form shows a fixed message per error code, never text from the
 * URL: a crafted link could otherwise put any words on a trusted-looking page.
 */
const LOGIN_ERRORS = new Map([
  ["invalid", "Invalid team token"],
  ["throttled", "Too many attempts. Try again in a minute."],
]);

export function loginErrorMessage(code: string | undefined): string | null {
  return (code && LOGIN_ERRORS.get(code)) || null;
}
