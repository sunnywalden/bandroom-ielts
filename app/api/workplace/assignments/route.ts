import { z } from "zod/v4";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { assignScenario, listAssignments, readScenario } from "@/lib/workplace/catalog";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

// V2: weekly rehearsal pack assignments (deliberately not the IELTS Day N schedule).
export async function GET(request: Request) {
  const auth = await requireUserScope();
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;
  const weekKey = new URL(request.url).searchParams.get("weekKey") ?? undefined;
  const assignments = await listAssignments(auth.user.userId, weekKey);
  return json({ assignments });
}

const assignSpec = z.strictObject({
  scenarioId: z.string().trim().min(1).max(120),
  scenarioVersion: z.string().trim().min(1).max(40),
  weekKey: z.string().trim().min(1).max(20),
});

export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;
  const body = await limitedBody(request, 16 * 1024);
  if (body instanceof Response) return body;
  let input: z.infer<typeof assignSpec>;
  try {
    input = assignSpec.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
  // The scenario must already be published to this user (server-authoritative).
  const scenario = await readScenario(auth.user.userId, input.scenarioId, input.scenarioVersion);
  if (!scenario) return json({ error: "scenario_not_found" }, 404);
  const { assigned } = await assignScenario(auth.user.userId, input.scenarioId, input.scenarioVersion, input.weekKey);
  return json({ assigned });
}
