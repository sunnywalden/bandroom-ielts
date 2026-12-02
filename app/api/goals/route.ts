import { requireUserScope } from "@/lib/route-guard";
import { goalsPatchSchema, readLearnerGoals, readWeeklyStudyMinutes, upsertLearnerGoals } from "@/lib/goals";
import { crossOrigin, json, limitedBody } from "../shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUserScope({ write: false });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;

  const [goals, weeklyMinutes] = await Promise.all([
    readLearnerGoals(userId),
    readWeeklyStudyMinutes(userId),
  ]);
  return json({ account: userId, goals, weeklyMinutes });
}

export async function PUT(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const user = auth.user;
  if (request.headers.get("X-Bandroom-Account") !== user.userId) return json({ error: "refresh_account" }, 428);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return json({ error: "expected_json" }, 415);

  const body = await limitedBody(request, 16 * 1024);
  if (body instanceof Response) return body;
  let patch;
  try {
    patch = goalsPatchSchema.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  const goals = await upsertLearnerGoals(user.userId, patch);
  return json({ account: user.userId, goals });
}
