import { requireUserScope } from "@/lib/route-guard";
import { crossOrigin, json } from "../../shared";

export const dynamic = "force-dynamic";

/**
 * Auth gate for the WebSocket upgrade handled in `worker/index.ts`. The Worker
 * replays the handshake's credentials here so the socket is only accepted for an
 * authenticated, active tenant (`requireUserScope`, write) with a same-origin
 * request whose `account` query equals the session user (drill-assess's
 * X-Bandroom-Account equivalent). Returns only the caller's own userId.
 */
export async function GET(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;
  const account = new URL(request.url).searchParams.get("account");
  if (account !== userId) return json({ error: "refresh_account" }, 428);
  return json({ userId });
}
