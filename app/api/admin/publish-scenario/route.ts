import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { logAdminAudit } from "@/lib/admin";
import { requireAdminScope } from "@/lib/route-guard";
import { parseScenario } from "@/lib/workplace/scenario";
import { publishScenario } from "@/lib/workplace/catalog";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

// V2: admin/coach publish a workplace scenario to a learner. Mirrors publish_lesson.
// The scenario contract (shape + content SHA) is enforced by parseScenario; the
// learner cannot inject rubric/successCriteria — they come from the published row.
const bodySpec = z.strictObject({
  targetUserId: z.string().trim().min(1).max(200),
  scenario: z.record(z.string(), z.unknown()),
});

export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireAdminScope({ write: true });
  if (auth instanceof Response) return auth;
  const body = await limitedBody(request, 256 * 1024);
  if (body instanceof Response) return body;
  let input: z.infer<typeof bodySpec>;
  try {
    input = bodySpec.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  let scenario;
  try {
    scenario = await parseScenario(input.scenario);
  } catch {
    return json({ error: "invalid_scenario" }, 400);
  }

  const db = getDb();
  const target = await db.select({ userId: users.userId }).from(users).where(eq(users.userId, input.targetUserId)).get();
  if (!target) return json({ error: "user_not_found" }, 404);

  const { published } = await publishScenario(input.targetUserId, scenario);
  await logAdminAudit(db, {
    actorUserId: auth.user.userId,
    action: "publish_scenario",
    targetUserId: input.targetUserId,
    metadata: { id: scenario.id, version: scenario.version, sha256: scenario.sha256, surface: scenario.surface, published },
  });
  if (!published) return json({ published: false, error: "scenario_exists" }, 409);
  return json({ published: true, id: scenario.id, version: scenario.version, sha256: scenario.sha256 });
}
