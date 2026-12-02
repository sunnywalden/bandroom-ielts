// V3 D1/F1/F3: per-user workplace profile persistence in D1 (`workplace_profile`).
//
// Invariants:
// - `zhMode` stays `null` on default/absent rows until onboarding or settings
//   explicitly persists `'all' | 'tap' | 'off'` (maps `null` -> UI `'en'`).
// - `playbackRate` ONLY accepts Decision 9 rates (`0.85 | 1 | 1.15`), never 0.8x.
// - Reads NEVER write default rows on GET.
import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { getTenantDb } from "@/db";
import { workplaceProfile } from "@/db/schema";
import { LEVELS, ROLE_LENSES, type Level, type RoleLens } from "./scenario";
import {
  ZH_MODES,
  type PlaybackRate,
  type WorkplaceProfileData,
} from "./profile-shared";

export {
  VALID_PLAYBACK_RATES,
  ZH_MODES,
  subtitleModeToZhMode,
  zhModeToSubtitleMode,
  type PlaybackRate,
  type SubtitleModeUi,
  type WorkplaceProfileData,
  type ZhMode,
} from "./profile-shared";

export const profilePatchSchema = z.strictObject({
  roleLens: z.enum(ROLE_LENSES).nullable().optional(),
  startLevel: z.enum(LEVELS).nullable().optional(),
  zhMode: z.enum(ZH_MODES).nullable().optional(),
  playbackRate: z.union([z.literal(0.85), z.literal(1), z.literal(1.15)]).optional(),
  weeklyMinutes: z.number().int().min(10).max(600).nullable().optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  onboardedAt: z.number().int().nonnegative().nullable().optional(),
});

export type WorkplaceProfilePatch = z.infer<typeof profilePatchSchema>;

function normalizeRate(raw: unknown): PlaybackRate {
  const n = Number(raw);
  if (n === 0.85 || n === 1.15 || n === 1) return n;
  return 1;
}

function rowToProfile(row: typeof workplaceProfile.$inferSelect | undefined): WorkplaceProfileData {
  if (!row) {
    return {
      roleLens: null,
      startLevel: null,
      zhMode: null,
      playbackRate: 1,
      weeklyMinutes: null,
      targetDate: null,
      onboardedAt: null,
      updatedAt: null,
    };
  }
  return {
    roleLens: (ROLE_LENSES as readonly string[]).includes(row.roleLens ?? "")
      ? (row.roleLens as RoleLens)
      : null,
    startLevel: (LEVELS as readonly string[]).includes(row.startLevel ?? "")
      ? (row.startLevel as Level)
      : null,
    zhMode: (ZH_MODES as readonly string[]).includes(row.zhMode ?? "")
      ? (row.zhMode as ZhMode)
      : null,
    playbackRate: normalizeRate(row.playbackRate),
    weeklyMinutes: row.weeklyMinutes ?? null,
    targetDate: row.targetDate ?? null,
    onboardedAt: row.onboardedAt ?? null,
    updatedAt: row.updatedAt,
  };
}

export async function readWorkplaceProfile(userId: string): Promise<WorkplaceProfileData> {
  const db = getTenantDb(userId);
  const row = await db.select().from(workplaceProfile).where(eq(workplaceProfile.userId, userId)).get();
  return rowToProfile(row);
}

export async function upsertWorkplaceProfile(
  userId: string,
  patch: WorkplaceProfilePatch,
  now = Date.now(),
): Promise<WorkplaceProfileData> {
  const existing = await readWorkplaceProfile(userId);
  const next: WorkplaceProfileData = {
    roleLens: patch.roleLens !== undefined ? patch.roleLens : existing.roleLens,
    startLevel: patch.startLevel !== undefined ? patch.startLevel : existing.startLevel,
    zhMode: patch.zhMode !== undefined ? patch.zhMode : existing.zhMode,
    playbackRate: patch.playbackRate !== undefined ? patch.playbackRate : existing.playbackRate,
    weeklyMinutes: patch.weeklyMinutes !== undefined ? patch.weeklyMinutes : existing.weeklyMinutes,
    targetDate: patch.targetDate !== undefined ? patch.targetDate : existing.targetDate,
    onboardedAt: patch.onboardedAt !== undefined ? patch.onboardedAt : existing.onboardedAt,
    updatedAt: now,
  };
  const db = getTenantDb(userId);
  await db
    .insert(workplaceProfile)
    .values({
      userId,
      roleLens: next.roleLens,
      startLevel: next.startLevel,
      zhMode: next.zhMode,
      playbackRate: next.playbackRate,
      weeklyMinutes: next.weeklyMinutes,
      targetDate: next.targetDate,
      onboardedAt: next.onboardedAt,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: workplaceProfile.userId,
      set: {
        roleLens: next.roleLens,
        startLevel: next.startLevel,
        zhMode: next.zhMode,
        playbackRate: next.playbackRate,
        weeklyMinutes: next.weeklyMinutes,
        targetDate: next.targetDate,
        onboardedAt: next.onboardedAt,
        updatedAt: now,
      },
    });
  return next;
}
