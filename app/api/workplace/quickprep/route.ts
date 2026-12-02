import { env } from "cloudflare:workers";
import { z } from "zod/v4";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { readScenario } from "@/lib/workplace/catalog";
import { generateQuickPrepCards, type QuickPrepEnv } from "@/lib/workplace/quickprep";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

const spec = z.strictObject({
  scenarioId: z.string().trim().min(1).max(120),
  scenarioVersion: z.string().trim().min(1).max(40).optional(),
  customContext: z.unknown(),
});

export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const user = auth.user;
  if (request.headers.get("X-Bandroom-Account") !== user.userId) return json({ error: "refresh_account" }, 428);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return json({ error: "expected_json" }, 415);
  const denied = await requireWorkplace(user.userId);
  if (denied) return denied;

  const body = await limitedBody(request, 32 * 1024);
  if (body instanceof Response) return body;
  let input: z.infer<typeof spec>;
  try {
    input = spec.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  const scenario = await readScenario(user.userId, input.scenarioId, input.scenarioVersion);
  if (!scenario) return json({ error: "scenario_not_found" }, 404);

  const generated = await generateQuickPrepCards(
    { userId: user.userId, scenario, rawCustomContext: input.customContext },
    env as unknown as QuickPrepEnv,
  );
  if (!generated.ok) {
    return json({ error: generated.code, message: generated.message }, 422);
  }
  return json(generated.value);
}
