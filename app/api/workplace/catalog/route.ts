import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { listCatalogWithMeta } from "@/lib/workplace/catalog";
import { isSurface } from "@/lib/workplace/scenario";
import { globalCatalogEnabled } from "@/lib/workplace/global-catalog";
import { json } from "../../shared";

export const dynamic = "force-dynamic";

// V3 B1/B2: browse the learner's catalog. Per-user rows win; the global table
// fills ids the user has none of (behind BANDROOM_GLOBAL_CATALOG). `meta.source`
// lets the UI distinguish a genuinely empty catalog from a failed load. A
// genuinely empty catalog is logged as `catalog_empty` for G3 observability.
export async function GET(request: Request) {
  const auth = await requireUserScope();
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;
  const surface = new URL(request.url).searchParams.get("surface") ?? undefined;
  if (surface !== undefined && !isSurface(surface)) return json({ error: "invalid_surface" }, 400);
  const { scenarios, source } = await listCatalogWithMeta(auth.user.userId, surface);
  if (scenarios.length === 0) {
    console.warn(JSON.stringify({
      event: "catalog_empty",
      userId: auth.user.userId,
      surface: surface ?? null,
      globalCatalog: globalCatalogEnabled(),
    }));
  }
  return json({ scenarios, meta: { count: scenarios.length, source } });
}
