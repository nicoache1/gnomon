import { publicOrigin } from "@/lib/public-origin";

/**
 * Whether a state-changing request came from this site's own pages: the
 * browser's fetch metadata when it sends it, else an Origin equal to this
 * server's. A request with neither is refused.
 */
export function fromThisSite(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  return origin !== null && origin === publicOrigin(req.headers);
}
