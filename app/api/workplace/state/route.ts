import { and, eq } from "drizzle-orm";
import { z } from "zod/v4";
import { getTenantDb } from "@/db";
import { learnerStates } from "@/db/schema";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

// V2 Phase B — lightweight namespace-only workplace state persistence for
// profile role, personal phrasebook ("上会句库"), subjective readiness ratings,
// and ASR slip flags. Merges ONLY the `workplace` namespace onto
// learner_states.state so all IELTS progress fields stay byte-identical.
const phraseItem = z.strictObject({
  id: z.string().trim().min(1).max(160),
  en: z.string().trim().min(1).max(400),
  zh: z.string().trim().max(400),
  scenarioId: z.string().trim().min(1).max(120),
  surface: z.string().trim().min(1).max(60),
  roleLens: z.string().trim().min(1).max(60),
  rung: z.enum(["direct", "softened", "diplomatic"]).optional(),
  savedAt: z.string().trim().min(1).max(40),
});

const readinessItem = z.strictObject({
  attemptId: z.string().trim().min(1).max(120),
  scenarioId: z.string().trim().min(1).max(120),
  surface: z.string().trim().min(1).max(60),
  roleLens: z.string().trim().min(1).max(60),
  level: z.enum(["not_ready", "with_notes", "ready"]),
  at: z.string().trim().min(1).max(40),
});

const asrFlagItem = z.strictObject({
  attemptId: z.string().trim().min(1).max(120),
  scenarioId: z.string().trim().min(1).max(120),
  note: z.string().trim().min(1).max(300),
  at: z.string().trim().min(1).max(40),
});

const recentAttemptItem = z.strictObject({
  attemptId: z.string().trim().min(1).max(120).optional(),
  scenarioId: z.string().trim().min(1).max(120),
  surface: z.string().trim().min(1).max(60).optional(),
  roleLens: z.string().trim().min(1).max(60).optional(),
  taskIndex: z.number().int().min(0).max(10),
  taskKind: z.string().trim().min(1).max(40).optional(),
  criteriaSummary: z.strictObject({
    observed: z.number().int().min(0).max(20),
    partial: z.number().int().min(0).max(20),
    unobserved: z.number().int().min(0).max(20),
  }).optional(),
  at: z.string().trim().min(1).max(40),
});

const bodySpec = z.strictObject({
  revision: z.number().int().min(0),
  workplace: z.strictObject({
    profile: z.strictObject({ role: z.string().trim().min(1).max(40) }).optional(),
    lastAttempt: recentAttemptItem.optional(),
    recentAttempts: z.array(recentAttemptItem).max(30).optional(),
    phrasebook: z.array(phraseItem).max(80).optional(),
    readiness: z.array(readinessItem).max(120).optional(),
    asrFlags: z.array(asrFlagItem).max(50).optional(),
  }),
});

export async function PUT(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const user = auth.user;
  if (request.headers.get("X-Bandroom-Account") !== user.userId) return json({ error: "refresh_account" }, 428);
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "expected_json" }, 415);
  }
  const denied = await requireWorkplace(user.userId);
  if (denied) return denied;

  const body = await limitedBody(request, 64 * 1024);
  if (body instanceof Response) return body;
  let input: z.infer<typeof bodySpec>;
  try {
    input = bodySpec.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  const db = getTenantDb(user.userId);
  const prior = await db.select({ revision: learnerStates.revision, state: learnerStates.state })
    .from(learnerStates).where(eq(learnerStates.userId, user.userId)).get();
  const currentRev = prior?.revision ?? 0;
  if (currentRev !== input.revision) return json({ error: "revision_conflict", revision: currentRev }, 409);

  const priorState = (prior?.state as Record<string, unknown> | null) ?? {};
  const priorWorkplace = (priorState.workplace as Record<string, unknown> | undefined) ?? {};
  const mergedWorkplace = { ...priorWorkplace, ...input.workplace };
  const mergedState = { ...priorState, workplace: mergedWorkplace };
  const nextRevision = currentRev + 1;
  const now = new Date().toISOString();

  if (!prior) {
    await db.insert(learnerStates).values({
      userId: user.userId,
      revision: nextRevision,
      state: mergedState,
      updatedAt: now,
    });
  } else {
    const updated = await db.update(learnerStates)
      .set({ revision: nextRevision, state: mergedState, updatedAt: now })
      .where(and(eq(learnerStates.userId, user.userId), eq(learnerStates.revision, currentRev)))
      .returning({ revision: learnerStates.revision })
      .get();
    if (!updated) return json({ error: "revision_conflict" }, 409);
  }
  return json({ revision: nextRevision, workplace: mergedWorkplace });
}
