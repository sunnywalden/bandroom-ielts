import { getTenantDb } from "@/db";
import { hasEntitlement } from "@/lib/entitlement";
import { purposeConsentStatus } from "@/lib/consent";
import { requireUserScope } from "@/lib/route-guard";
import {
  listCatalogSummary,
  listPronunciationTargets,
  targetPatchSchema,
  upsertPronunciationTarget,
} from "@/lib/pronunciation-targets";
import {
  buildPronunciationPromptContext,
  computeSpacedReviewSchedule,
} from "@/lib/pronunciation-transfer";
import {
  DIAGNOSTIC_SENTENCES,
  INVENTORY_VERSION,
  PHONEME_INVENTORY,
  getOnboardingDiagnosticItems,
} from "@/lib/phoneme-inventory";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUserScope({ write: false });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;
  const db = getTenantDb(userId);

  const [queue, drillApiEntitled, drillAzureConsent, promptContext] = await Promise.all([
    listPronunciationTargets(userId, db),
    hasEntitlement(db, userId, "pronunciation_drill_api"),
    purposeConsentStatus(db, userId),
    buildPronunciationPromptContext(db, userId),
  ]);
  const reviewSchedule = computeSpacedReviewSchedule(queue.all);
  return json({
    account: userId,
    inventoryVersion: INVENTORY_VERSION,
    topTwo: queue.topTwo,
    targets: queue.all,
    needsOnboarding: queue.needsOnboarding,
    diagnosticItems: getOnboardingDiagnosticItems(),
    diagnosticSentences: DIAGNOSTIC_SENTENCES,
    drillApiEntitled,
    drillAzureConsent,
    transferContext: promptContext,
    reviewSchedule,
    catalog: listCatalogSummary(),
    phonemes: PHONEME_INVENTORY,
  });
}

export async function PUT(request: Request) {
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
    parsed = targetPatchSchema.parse(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  try {
    const target = await upsertPronunciationTarget(user.userId, parsed);
    return json({ account: user.userId, target });
  } catch (error) {
    if (error instanceof Error && error.message === "invalid_target_pair") {
      return json({ error: "invalid_target_pair" }, 400);
    }
    throw error;
  }
}
