import { and, eq } from "drizzle-orm";
import { getTenantDb } from "@/db";
import { reviewTasks, teacherFeedback } from "@/db/schema";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { json } from "../../shared";

export const dynamic = "force-dynamic";

// V2: read the review state + coach feedback for one workplace attempt. The UI
// polls this after submission. Feedback is task-success oriented (no band); the
// runner writes it through the same complete_review_task path as IELTS.
export async function GET(request: Request) {
  const auth = await requireUserScope();
  if (auth instanceof Response) return auth;
  const denied = await requireWorkplace(auth.user.userId);
  if (denied) return denied;
  const attemptId = new URL(request.url).searchParams.get("attemptId");
  if (!attemptId) return json({ error: "attempt_id_required" }, 400);
  const db = getTenantDb(auth.user.userId);
  const task = await db.select({
    state: reviewTasks.state, stage: reviewTasks.stage, kind: reviewTasks.kind,
    contextKind: reviewTasks.contextKind, recordingId: reviewTasks.recordingId, lastError: reviewTasks.lastError,
  })
    .from(reviewTasks)
    .where(and(eq(reviewTasks.userId, auth.user.userId), eq(reviewTasks.attemptId, attemptId))).get();
  const feedback = await db.select({
    id: teacherFeedback.id, feedback: teacherFeedback.feedback, evidence: teacherFeedback.evidence,
    analysisJson: teacherFeedback.analysisJson, createdAt: teacherFeedback.createdAt,
  }).from(teacherFeedback)
    .where(and(eq(teacherFeedback.userId, auth.user.userId), eq(teacherFeedback.attempt, attemptId))).all();
  return json({
    state: task?.state ?? "unknown",
    stage: task?.stage ?? null,
    kind: task?.kind ?? null,
    recordingId: task?.recordingId ?? null,
    lastError: task?.lastError ?? null,
    contextKind: task?.contextKind ?? "ielts",
    feedback,
  });
}
