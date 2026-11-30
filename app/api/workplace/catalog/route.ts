import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { listCatalog } from "@/lib/workplace/catalog";
import { isSurface } from "@/lib/workplace/scenario";
import { json } from "../../shared";

export const dynamic = "force-dynamic";

// V2: browse the learner's published workplace scenarios. Track-gated.
export async function GET(request: Request) {
  const auth = await requireUserScope();
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;
  const surface = new URL(request.url).searchParams.get("surface") ?? undefined;
  if (surface !== undefined && !isSurface(surface)) return json({ error: "invalid_surface" }, 400);
  const scenarios = await listCatalog(auth.user.userId, surface);
  return json({ scenarios });
}
