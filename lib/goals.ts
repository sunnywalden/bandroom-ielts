// V3 E3: per-user IELTS goals persistence (`learner_goals`) + read-only weekly
// study-minutes breakdown across IELTS & Workplace tracks.
//
// Invariants:
// - Absent row returns `app/goals.ts` defaults without writing on GET.
// - Workplace never reads or exposes IELTS bands; only Studio/Reports/Coach use this.
import { and, eq, gte } from "drizzle-orm";
import { z } from "zod/v4";
import { overallTarget, targets } from "@/app/goals";
import { getTenantDb } from "@/db";
import { learnerGoals, learnerStates, reviewTasks } from "@/db/schema";

export type LearnerGoalsData = {
  exam: "Academic" | "General Training";
  listening: number;
  reading: number;
  writing: number;
  speaking: number;
  overall: number;
  targetDate: string | null;
  updatedAt: number | null;
};

export type WeeklyStudyMinutes = {
  windowDays: 7;
  ieltsMinutes: number;
  workplaceMinutes: number;
  totalMinutes: number;
  ieltsAttempts: number;
  workplaceAttempts: number;
  estimateBasis: string;
};

const bandValue = z.number().min(4).max(9).refine(n => Math.round(n * 2) === n * 2, {
  message: "IELTS band must be in 0.5 increments between 4.0 and 9.0",
});

export const goalsPatchSchema = z.strictObject({
  exam: z.enum(["Academic", "General Training"]).optional(),
  listening: bandValue.optional(),
  reading: bandValue.optional(),
  writing: bandValue.optional(),
  speaking: bandValue.optional(),
  overall: bandValue.optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export type GoalsPatch = z.infer<typeof goalsPatchSchema>;

export function defaultLearnerGoals(): LearnerGoalsData {
  return {
    exam: "Academic",
    listening: targets.Listening,
    reading: targets.Reading,
    writing: targets.Writing,
    speaking: targets.Speaking,
    overall: overallTarget,
    targetDate: null,
    updatedAt: null,
  };
}

export function goalsToTargetMap(goals: LearnerGoalsData) {
  return {
    Listening: goals.listening,
    Reading: goals.reading,
    Writing: goals.writing,
    Speaking: goals.speaking,
    Overall: goals.overall,
  };
}

export async function readLearnerGoals(userId: string): Promise<LearnerGoalsData> {
  const db = getTenantDb(userId);
  const row = await db.select().from(learnerGoals).where(eq(learnerGoals.userId, userId)).get();
  if (!row) return defaultLearnerGoals();
  return {
    exam: row.exam === "General Training" ? "General Training" : "Academic",
    listening: Number(row.listening),
    reading: Number(row.reading),
    writing: Number(row.writing),
    speaking: Number(row.speaking),
    overall: Number(row.overall),
    targetDate: row.targetDate ?? null,
    updatedAt: row.updatedAt,
  };
}

export async function upsertLearnerGoals(
  userId: string,
  patch: GoalsPatch,
  now = Date.now(),
): Promise<LearnerGoalsData> {
  const existing = await readLearnerGoals(userId);
  const next: LearnerGoalsData = {
    exam: patch.exam ?? existing.exam,
    listening: patch.listening ?? existing.listening,
    reading: patch.reading ?? existing.reading,
    writing: patch.writing ?? existing.writing,
    speaking: patch.speaking ?? existing.speaking,
    overall: patch.overall ?? existing.overall,
    targetDate: patch.targetDate !== undefined ? patch.targetDate : existing.targetDate,
    updatedAt: now,
  };
  const db = getTenantDb(userId);
  await db
    .insert(learnerGoals)
    .values({
      userId,
      exam: next.exam,
      listening: next.listening,
      reading: next.reading,
      writing: next.writing,
      speaking: next.speaking,
      overall: next.overall,
      targetDate: next.targetDate,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: learnerGoals.userId,
      set: {
        exam: next.exam,
        listening: next.listening,
        reading: next.reading,
        writing: next.writing,
        speaking: next.speaking,
        overall: next.overall,
        targetDate: next.targetDate,
        updatedAt: now,
      },
    });
  return next;
}

export async function readWeeklyStudyMinutes(userId: string, now = Date.now()): Promise<WeeklyStudyMinutes> {
  const since = now - 7 * 86_400_000;
  const db = getTenantDb(userId);
  const tasks = await db
    .select({
      contextKind: reviewTasks.contextKind,
      kind: reviewTasks.kind,
      createdAt: reviewTasks.createdAt,
    })
    .from(reviewTasks)
    .where(and(eq(reviewTasks.userId, userId), gte(reviewTasks.createdAt, since)))
    .all();

  let ieltsMinutes = 0;
  let workplaceMinutes = 0;
  let ieltsAttempts = 0;
  let workplaceAttempts = 0;
  for (const row of tasks) {
    const mins = row.kind === "speaking" ? 3 : 10;
    if (row.contextKind === "workplace") {
      workplaceMinutes += mins;
      workplaceAttempts += 1;
    } else {
      ieltsMinutes += mins;
      ieltsAttempts += 1;
    }
  }

  // Also credit objective / non-task workplace rehearsals recorded in state this week (2m each).
  const stateRow = await db.select({ state: learnerStates.state }).from(learnerStates).where(eq(learnerStates.userId, userId)).get();
  const wpState = (stateRow?.state as { workplace?: { recentAttempts?: Array<{ attemptId?: string; at?: string }> } } | undefined)?.workplace;
  if (Array.isArray(wpState?.recentAttempts)) {
    let extraObjective = 0;
    for (const item of wpState.recentAttempts) {
      const at = item?.at ? Date.parse(item.at) : NaN;
      if (Number.isFinite(at) && at >= since && !item?.attemptId) {
        extraObjective += 1;
      }
    }
    workplaceAttempts += extraObjective;
    workplaceMinutes += extraObjective * 2;
  }

  return {
    windowDays: 7,
    ieltsMinutes,
    workplaceMinutes,
    totalMinutes: ieltsMinutes + workplaceMinutes,
    ieltsAttempts,
    workplaceAttempts,
    estimateBasis: "按过去 7 天已提交练习估算（口语约 3 分钟/次，写作与深度任务约 10 分钟/次，选择题约 2 分钟/次）",
  };
}
