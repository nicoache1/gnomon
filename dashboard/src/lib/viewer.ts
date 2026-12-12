import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifyViewerSession } from "@/lib/session";

/**
 * Called first by every dashboard page. proxy.ts already redirects requests
 * without a session; checking again next to the data means a matcher mistake
 * cannot quietly publish the team's metrics.
 */
export async function requireViewer(): Promise<void> {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await verifyViewerSession(session))) redirect("/login");
}
