import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { getReviewStatus } from "@/lib/review-status";
import { json } from "../../shared";

export const dynamic = "force-dynamic";

/** V3 C1: read-only executor/queue status. Never claims or writes a task. */
export async function GET() {
  const auth = await requireUserScope();
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;
  return json(await getReviewStatus(auth.user.userId));
}
