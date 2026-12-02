import { z } from "zod/v4";
import { getDb } from "@/db";
import { AllowlistError, listAllowlist, removeAllowlist, upsertAllowlist } from "@/lib/access-allowlist";
import { currentAuthContext, requireAdminScope } from "@/lib/route-guard";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

const addSpec = z.strictObject({
  action: z.literal("add"),
  email: z.string().trim().min(3).max(320),
  role: z.enum(["learner", "admin"]).optional(),
  note: z.string().trim().max(500).optional(),
  expiresAt: z.number().int().positive().optional(),
});
const removeSpec = z.strictObject({
  action: z.literal("remove"),
  email: z.string().trim().min(3).max(320),
});
const bodySpec = z.discriminatedUnion("action", [addSpec, removeSpec]);

/** Identity metadata only. Anyone with admin scope may read the list. */
export async function GET() {
  const auth = await requireAdminScope();
  if (auth instanceof Response) return auth;
  return json({ entries: await listAllowlist(getDb()) });
}

/**
 * Add/remove allowlist emails. `role=admin` is owner-only (F03): a learner
 * auto-provisioned as admin would otherwise gain break-glass issuance.
 * `created_by` always comes from the session, never the request body.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireAdminScope({ write: true });
  if (auth instanceof Response) return auth;

  const body = await limitedBody(request, 8 * 1024);
  if (body instanceof Response) return body;
  let input: z.infer<typeof bodySpec>;
  try {
    input = bodySpec.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  if (input.action === "add" && input.role === "admin") {
    const context = await currentAuthContext();
    if (context.scope !== "owner") return json({ error: "owner_scope_required" }, 403);
  }

  const db = getDb();
  const actorUserId = auth.user.userId;
  try {
    if (input.action === "remove") return json(await removeAllowlist(db, actorUserId, input.email));
    return json(await upsertAllowlist(db, actorUserId, input));
  } catch (error) {
    if (error instanceof AllowlistError) return json({ error: error.code }, 400);
    throw error;
  }
}
