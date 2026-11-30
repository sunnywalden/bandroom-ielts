import { env } from "cloudflare:workers";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { readScenario } from "@/lib/workplace/catalog";
import { audioFormat } from "@/lib/audio-format";
import { checkAudioQuota, QuotaError, quotaEnabled, quotaResponse } from "@/lib/quota";
import { consentGate, crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

// V2 workplace voice channel — purpose-bound recording upload. Mirrors the
// proven /api/audio safeguards (consent, container sniffing, audio quota,
// onlyIf idempotency) but writes the workplace R2 prefix with the metadata the
// attempt API binds against: purpose="workplace" + scenarioId (+ turnIndex for
// conversation turns). The IELTS /api/audio route is NOT touched.
function recordingKey(userId: string, id: string) {
  return `workplace/${encodeURIComponent(userId)}/${id}`;
}

export async function POST(request: Request) {
  if (crossOrigin(request)) return json({ error: "invalid_origin" }, 403);
  const auth = await requireUserScope({ write: true });
  if (auth instanceof Response) return auth;
  const user = auth.user;
  if (request.headers.get("X-Bandroom-Account") !== user.userId) return json({ error: "refresh_account" }, 428);
  const denied = await requireWorkplace(user.userId);
  if (denied) return denied;
  const consentDenied = await consentGate(user.userId);
  if (consentDenied) return consentDenied;
  if (!env.BUCKET) return json({ error: "recordings_unavailable" }, 503);

  const scenarioId = request.headers.get("X-Bandroom-Scenario")?.trim();
  if (!scenarioId || scenarioId.length > 120) return json({ error: "scenario_required" }, 400);
  const turnHeader = request.headers.get("X-Bandroom-Turn");
  let turnIndex: number | undefined;
  if (turnHeader !== null) {
    turnIndex = Number(turnHeader);
    if (!Number.isInteger(turnIndex) || turnIndex < 0 || turnIndex > 11) return json({ error: "invalid_turn" }, 400);
  }
  // Bind the recording to a scenario this learner actually has published.
  const scenario = await readScenario(user.userId, scenarioId);
  if (!scenario) return json({ error: "scenario_not_found" }, 404);

  const type = (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
  if (!["audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/x-wav"].includes(type)) return json({ error: "unsupported_audio" }, 415);
  const bytes = await limitedBody(request, 12 * 1024 * 1024);
  if (bytes instanceof Response) return bytes;
  if (!audioFormat(type, bytes)) return json({ error: "unsupported_audio" }, 415);
  if (env.DB && quotaEnabled(env as unknown as { BANDROOM_QUOTA_GATE?: string })) {
    try { await checkAudioQuota(env.DB, user.userId, bytes.byteLength); }
    catch (error) { if (error instanceof QuotaError) return quotaResponse(error); throw error; }
  }

  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), x => x.toString(16).padStart(2, "0")).join("");
  const id = crypto.randomUUID();
  const key = recordingKey(user.userId, id);
  const customMetadata: Record<string, string> = { purpose: "workplace", scenarioId, digest };
  if (turnIndex !== undefined) customMetadata.turnIndex = String(turnIndex);
  const stored = await env.BUCKET.put(key, bytes, { onlyIf: { etagDoesNotMatch: "*" }, httpMetadata: { contentType: type }, customMetadata });
  if (stored) return json({ id }, 201);
  const old = await env.BUCKET.head(key), m = old?.customMetadata;
  if (m?.purpose === "workplace" && m.scenarioId === scenarioId && m.digest === digest
    && (turnIndex === undefined || m.turnIndex === String(turnIndex))
    && old?.size === bytes.byteLength && old.httpMetadata?.contentType === type) return json({ id }, 200);
  return json({ error: "recording_id_conflict" }, 409);
}
