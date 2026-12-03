import { requireUserScope } from "@/lib/route-guard";
import {
  hvptAttemptInputSchema,
  recordHvptAttempt,
} from "@/lib/pronunciation-targets";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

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
    parsed = hvptAttemptInputSchema.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  try {
    const result = await recordHvptAttempt(user.userId, parsed);
    return json({ account: user.userId, ...result }, 201);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "unknown_hvpt_pair" || error.message === "unknown_hvpt_stimulus")
    ) {
      return json({ error: error.message }, 400);
    }
    throw error;
  }
}
