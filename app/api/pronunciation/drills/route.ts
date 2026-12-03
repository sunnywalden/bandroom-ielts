import { requireUserScope } from "@/lib/route-guard";
import {
  localDrillAssessmentSchema,
  recordLocalDrillAssessment,
} from "@/lib/pronunciation-targets";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

/**
 * Phase 1 local self-listen + F0 visual-reference drill persistence route.
 * Audio stays in the browser (zero-storage default); only structured metadata
 * is persisted. No numeric pronunciation score is fabricated.
 */
export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const user = auth.user;
  if (request.headers.get("X-Bandroom-Account") !== user.userId) {
    return json({ error: "refresh_account" }, 428);
  }
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "expected_json" }, 415);
  }

  const body = await limitedBody(request, 16 * 1024);
  if (body instanceof Response) return body;
  let parsed;
  try {
    parsed = localDrillAssessmentSchema.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  try {
    const result = await recordLocalDrillAssessment(user.userId, parsed);
    return json({ account: user.userId, ...result }, 201);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "unknown_target_key" || error.message === "unknown_catalog_item")
    ) {
      return json({ error: error.message }, 400);
    }
    throw error;
  }
}
