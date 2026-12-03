import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { requireUserScope } from "@/lib/route-guard";
import { MAX_WAV_BYTES } from "@/app/pronunciation-audio";
import {
  type AssessSourceKind,
  runDrillAssessment,
} from "@/lib/pronunciation-assess";
import { crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

const ALLOWED_SOURCE_KINDS = new Set<AssessSourceKind>(["catalog", "diagnostic", "drill"]);

/**
 * Phase 2 synchronous pronunciation assessment endpoint.
 *
 * Expects raw 16 kHz mono 16-bit PCM WAV bytes (`Content-Type: audio/wav`) with
 * server-validated metadata headers:
 *   - `X-Bandroom-Account`: authenticated userId
 *   - `X-Bandroom-Source-Kind`: "catalog" | "diagnostic" | "drill"
 *   - `X-Bandroom-Item-Id`: catalog/diagnostic/drill item identifier
 *
 * Raw WAV bytes stay in memory only and are discarded immediately after Azure
 * responds (Zero-Storage Default).
 */
export async function POST(request: Request) {
  const startedAt = Date.now();
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const userId = auth.user.userId;

  if (request.headers.get("X-Bandroom-Account") !== userId) {
    return json({ error: "refresh_account" }, 428);
  }

  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "audio/wav" && contentType !== "audio/x-wav") {
    return json({ error: "expected_wav", message: "请上传 16kHz 单声道 WAV 音频。" }, 415);
  }

  const sourceKind = request.headers.get("X-Bandroom-Source-Kind")?.trim() as AssessSourceKind | undefined;
  const itemId = request.headers.get("X-Bandroom-Item-Id")?.trim() ?? "";
  if (!sourceKind || !ALLOWED_SOURCE_KINDS.has(sourceKind) || !itemId || itemId.length > 96) {
    return json({ error: "invalid_assessment_target", message: "缺少有效的练习句目参数。" }, 400);
  }

  const wavBytes = await limitedBody(request, MAX_WAV_BYTES);
  if (wavBytes instanceof Response) return wavBytes;

  const db = getTenantDb(userId);
  const outcome = await runDrillAssessment(
    db as unknown as Parameters<typeof runDrillAssessment>[0],
    {
      userId,
      sourceKind,
      itemId,
      wavBytes,
      startedAt,
      env: env as unknown as Record<string, unknown>,
    },
  );

  if (!outcome.ok) {
    const res = json(
      {
        error: outcome.error,
        message: outcome.message,
        ...(outcome.degradedMode ? { degradedMode: outcome.degradedMode } : {}),
        ...(outcome.consentDisclosure ? { consentDisclosure: outcome.consentDisclosure } : {}),
        ...(outcome.retryAfter ? { retryAfter: outcome.retryAfter } : {}),
      },
      outcome.status,
    );
    if (outcome.retryAfter) {
      res.headers.set("Retry-After", String(outcome.retryAfter));
    }
    return res;
  }

  const t = outcome.timings ?? {};
  const colo = (request as unknown as { cf?: { colo?: string } }).cf?.colo ?? null;
  const res = json({
    account: userId,
    assessmentId: outcome.assessmentId,
    referenceText: outcome.referenceText,
    targetKey: outcome.targetKey,
    audioMs: outcome.audioMs,
    costMicroCny: outcome.costMicroCny,
    result: outcome.result,
    seededTargets: outcome.seededTargets,
    timings: { ...t, colo },
  });
  res.headers.set(
    "Server-Timing",
    `pre;dur=${t.preAzureMs ?? 0}, azure_ttfb;dur=${t.azureTtfbMs ?? 0}, azure;dur=${t.azureTotalMs ?? 0}, total;dur=${t.serverTotalMs ?? 0}`,
  );
  return res;
}
