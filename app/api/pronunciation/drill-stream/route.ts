import { env } from "cloudflare:workers";
import { getTenantDb } from "@/db";
import { requireUserScope } from "@/lib/route-guard";
import type { AssessSourceKind } from "@/lib/pronunciation-assess";
import { runStreamingDrillAssessment } from "@/lib/pronunciation-stream";
import { crossOrigin, json } from "../../shared";

export const dynamic = "force-dynamic";

const ALLOWED_SOURCE_KINDS = new Set<AssessSourceKind>(["catalog", "diagnostic", "drill"]);

/**
 * Plan B: stream-while-recording endpoint.
 *
 * The browser POSTs a streaming request body (`fetch(..., { body: ReadableStream,
 * duplex: "half" })`) of raw 16 kHz mono s16le PCM (`Content-Type: audio/L16;
 * rate=16000; channels=1`) while the learner is still speaking. Same metadata
 * headers and gates as `/api/pronunciation/drill-assess`; the Azure key stays in
 * the Worker. The whole-file route remains the fallback.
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

  const contentType = (request.headers.get("Content-Type") ?? "").toLowerCase().replace(/\s+/g, "");
  if (!contentType.startsWith("audio/l16") || !contentType.includes("rate=16000")) {
    return json({ error: "expected_pcm16k", message: "请以 16kHz 单声道 PCM 流上传。" }, 415);
  }

  const sourceKind = request.headers.get("X-Bandroom-Source-Kind")?.trim() as AssessSourceKind | undefined;
  const itemId = request.headers.get("X-Bandroom-Item-Id")?.trim() ?? "";
  if (!sourceKind || !ALLOWED_SOURCE_KINDS.has(sourceKind) || !itemId || itemId.length > 96) {
    return json({ error: "invalid_assessment_target", message: "缺少有效的练习句目参数。" }, 400);
  }
  if (!request.body) return json({ error: "empty_body" }, 400);

  const db = getTenantDb(userId);
  const outcome = await runStreamingDrillAssessment(
    db as unknown as Parameters<typeof runStreamingDrillAssessment>[0],
    {
      userId,
      sourceKind,
      itemId,
      pcm: request.body,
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
    if (outcome.retryAfter) res.headers.set("Retry-After", String(outcome.retryAfter));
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
    transport: "fetch-stream",
    timings: { ...t, colo },
  });
  res.headers.set(
    "Server-Timing",
    `gates;dur=${t.gatesMs ?? 0}, speech;dur=${t.speechDetectMs ?? 0}, upload_end;dur=${t.uploadEndMs ?? 0}, ` +
      `azure_after_upload;dur=${t.azureAfterUploadEndMs ?? 0}, finalize;dur=${t.finalizeAfterUploadEndMs ?? 0}, total;dur=${t.serverTotalMs ?? 0}`,
  );
  return res;
}
