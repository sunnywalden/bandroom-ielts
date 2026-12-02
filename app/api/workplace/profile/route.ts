import { env } from "cloudflare:workers";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { profilePatchSchema, readWorkplaceProfile, upsertWorkplaceProfile } from "@/lib/workplace/profile";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUserScope({ write: false });
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;

  const profile = await readWorkplaceProfile(auth.user.userId);
  const iaMode = (env as { BANDROOM_WORKPLACE_IA?: string }).BANDROOM_WORKPLACE_IA === "legacy"
    ? "legacy"
    : "routed";
  return json({ account: auth.user.userId, profile, iaMode });
}

export async function PUT(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const user = auth.user;
  if (request.headers.get("X-Bandroom-Account") !== user.userId) return json({ error: "refresh_account" }, 428);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return json({ error: "expected_json" }, 415);
  const denied = await requireWorkplace(user.userId);
  if (denied) return denied;

  const body = await limitedBody(request, 16 * 1024);
  if (body instanceof Response) return body;
  let patch;
  try {
    patch = profilePatchSchema.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  const profile = await upsertWorkplaceProfile(user.userId, patch);
  return json({ account: user.userId, profile });
}
