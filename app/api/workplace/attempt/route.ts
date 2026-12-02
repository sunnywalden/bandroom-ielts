import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { learnerStates } from "@/db/schema";
import { hash, uuid } from "@/lib/backup-format";
import { findSubmission, submitReview } from "@/lib/review-jobs";
import { findReviewTaskByAttempt, readServiceHeartbeat, type ReviewTaskDb } from "@/lib/review-tasks";
import { heartbeatOnline } from "@/lib/review-status";
import { cloudExecutorMode, HYBRID_SPOKEN_WAIT_MS } from "@/lib/executor/cloud-review";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { readScenario } from "@/lib/workplace/catalog";
import { workplaceReviewContext } from "@/lib/workplace/review-context";
import { validateCustomContext, type CustomMeetingContext } from "@/lib/workplace/custom-context";
import { checkSubmissionQuota, checkQueueDepth, QuotaError, quotaEnabled, quotaResponse } from "@/lib/quota";
import { consentGate, crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

// V2 workplace submission — the independent upstream that shares the downstream
// review pipeline (submitReview → review_jobs/review_tasks → runner → feedback).
// The IELTS /api/state route is NOT touched. This endpoint merges ONLY the
// `workplace` namespace onto the prior learner state, so IELTS progress fields
// are preserved byte-for-byte (data-level zero regression).
const bodySpec = z.strictObject({
  revision: z.number().int().min(0),
  workplace: z.record(z.string(), z.unknown()),
  submissionKey: z.string().regex(uuid),
  scenarioId: z.string().trim().min(1).max(120),
  scenarioVersion: z.string().trim().min(1).max(40),
  taskIndex: z.number().int().min(0).max(5),
  // Conversation / meeting simulation: which learner turn of the script this attempt is.
  turnIndex: z.number().int().min(0).max(15).optional(),
  response: z.string().max(20000).optional(),
  recordingId: z.string().trim().min(1).max(200).optional(),
  // Phase C4 (V3.0): optional sanitized custom context for tomorrow's meeting.
  customContext: z.unknown().optional(),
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

  const body = await limitedBody(request, 1024 * 1024);
  if (body instanceof Response) return body;
  let input: z.infer<typeof bodySpec>;
  try {
    input = bodySpec.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  const requestHash = await hash(body);
  const receipt = (job: NonNullable<Awaited<ReturnType<typeof findSubmission>>>) =>
    job.requestHash === requestHash
      ? json({ revision: job.revision, attemptId: job.id, submissionKey: input.submissionKey, sourceId: job.snapshot.sourceId })
      : json({ error: "submission_key_conflict" }, 409);
  const saved = await findSubmission(user.userId, input.submissionKey);
  if (saved) return receipt(saved);

  const db = getTenantDb(user.userId);
  const prior = await db.select({ revision: learnerStates.revision, state: learnerStates.state })
    .from(learnerStates).where(eq(learnerStates.userId, user.userId)).get();
  if ((prior?.revision ?? 0) !== input.revision) return json({ error: "revision_conflict" }, 409);

  const scenario = await readScenario(user.userId, input.scenarioId, input.scenarioVersion);
  if (!scenario) return json({ error: "scenario_not_found" }, 404);
  const task = scenario.tasks[input.taskIndex];
  if (!task) return json({ error: "task_index_out_of_range" }, 422);

  const isScripted = task.kind === "conversation" || task.kind === "meeting";
  if (isScripted) {
    if (input.turnIndex === undefined) return json({ error: "turn_required" }, 422);
    const turn = task.turns[input.turnIndex];
    const isLearnerTurn = task.kind === "conversation" ? turn?.kind === "learner" : turn?.kind === "act";
    if (!isLearnerTurn) return json({ error: task.kind === "conversation" ? "turn_not_learner" : "turn_not_act" }, 422);
  } else if (input.turnIndex !== undefined) return json({ error: "turn_not_applicable" }, 422);
  const isSpoken = task.kind === "spoken-turn" || isScripted;
  if (isSpoken && !input.recordingId) return json({ error: "recording_required" }, 422);
  if (!isSpoken && !input.response) return json({ error: "response_required" }, 422);

  // Phase C4 fail-closed sanitization for optional learner-supplied custom context.
  let customBrief: CustomMeetingContext | undefined;
  if (input.customContext !== undefined && input.customContext !== null) {
    const checked = validateCustomContext(input.customContext);
    if (!checked.ok) return json({ error: checked.code, message: checked.message }, 422);
    customBrief = checked.value;
  }

  // Recording integrity + consent (workplace R2 prefix, purpose-bound metadata).
  let recording: { sha256: string; bytes: number } | undefined;
  if (input.recordingId) {
    const consentDenied = await consentGate(user.userId);
    if (consentDenied) return consentDenied;
    if (!env.BUCKET) return json({ error: "recordings_unavailable" }, 503);
    const object = await env.BUCKET.head(`workplace/${encodeURIComponent(user.userId)}/${input.recordingId}`);
    if (!object) return json({ error: "recording_not_found" }, 422);
    const m = object.customMetadata;
    if (m?.purpose !== "workplace" || m?.scenarioId !== scenario.id)
      return json({ error: "recording_scenario_mismatch" }, 422);
    if (isScripted && m?.turnIndex !== String(input.turnIndex))
      return json({ error: "recording_turn_mismatch" }, 422);
    if (m?.digest && /^[0-9a-f]{64}$/.test(m.digest) && Number.isSafeInteger(object.size) && object.size > 0)
      recording = { sha256: m.digest, bytes: object.size };
  }

  if (env.DB && quotaEnabled(env as unknown as { BANDROOM_QUOTA_GATE?: string })) {
    try { await checkQueueDepth(env.DB, user.userId); await checkSubmissionQuota(env.DB, user.userId); }
    catch (error) { if (error instanceof QuotaError) return quotaResponse(error); throw error; }
  }

  const attemptId = "v2:" + crypto.randomUUID();
  const field = task.kind === "spoken-turn" ? "workplaceSpeak" : task.kind === "written-artifact" ? "workplaceWrite" : "workplaceClarify";
  const attempt = {
    id: attemptId,
    day: 0, // workplace reserved; track is distinguished by context_kind, not day
    field,
    index: input.taskIndex,
    stage: (isSpoken ? "speak" : "write") as "speak" | "write",
    title: scenario.id,
    kind: (task.kind === "clarify-mcq" ? "objective" : "subjective") as "objective" | "subjective",
    response: input.response ?? "",
    conditions: JSON.stringify({ scenarioId: scenario.id, scenarioVersion: scenario.version, taskIndex: input.taskIndex, ...(input.turnIndex !== undefined ? { turnIndex: input.turnIndex } : {}), ...(customBrief ? { hasCustomBrief: true } : {}) }),
    evidence: input.response ?? "",
    ...(input.recordingId && { recordingId: input.recordingId }),
  };

  // Merge ONLY the workplace namespace; preserve all IELTS progress fields.
  const mergedState = { ...(prior?.state as Record<string, unknown> ?? {}), workplace: input.workplace };
  const context = workplaceReviewContext(scenario, input.taskIndex, input.turnIndex, customBrief);

  const result = await submitReview(user.userId, input.submissionKey, requestHash, input.revision, mergedState, {
    sourceId: attemptId,
    attempt,
    context,
    ...(recording && { recording }),
  }, env.ANALYSIS_BUNDLE_VERSION);
  if (!result) return json({ error: "revision_conflict" }, 409);

  const execMode = cloudExecutorMode(env);
  if (env.REVIEW_QUEUE && (execMode === "cloud" || execMode === "hybrid")) {
    try {
      const taskClient = db.$client as unknown as ReviewTaskDb;
      const task = await findReviewTaskByAttempt(taskClient, user.userId, result.id);
      if (task && task.contextKind === "workplace" && (task.state === "queued" || task.state === "retry_wait")) {
        const localOnline = isSpoken && execMode === "hybrid"
          ? heartbeatOnline(await readServiceHeartbeat(taskClient))
          : false;
        const delaySeconds = localOnline ? Math.round(HYBRID_SPOKEN_WAIT_MS / 1000) : 0;
        await env.REVIEW_QUEUE.send(
          { taskId: task.id, userId: user.userId },
          delaySeconds > 0 ? { delaySeconds } : undefined,
        );
        console.log(JSON.stringify({ event: "review_enqueued", taskId: task.id, executor: execMode, delaySeconds }));
      }
    } catch (error) {
      // Cron overdue sweep (findDueWorkplaceTasks) recovers any missed enqueue.
      console.error("workplace enqueue failed", error);
    }
  }

  return receipt(result);
}
