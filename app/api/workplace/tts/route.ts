import { env } from "cloudflare:workers";
import { requireUserScope } from "@/lib/route-guard";
import { requireWorkplace } from "@/lib/workplace/entitlement";
import { readScenario } from "@/lib/workplace/catalog";
import { recordModelCall, QuotaError, quotaEnabled, quotaResponse } from "@/lib/quota";
import { consentGate, crossOrigin, json, limitedBody } from "../../shared";

export const dynamic = "force-dynamic";

// V2 meeting simulation — TTS playback of scripted participant turns.
// The client sends ONLY {scenarioId, scenarioVersion, taskIndex, turnIndex};
// the server reads the published say turn and synthesizes ITS text with the
// role's voice — clients cannot inject arbitrary text (cost/abuse guard).
// Content-addressed R2 cache (model+voice+text) makes repeated lines free.
// Synthesis counts against the daily model-call quota; cache hits do not.
// Any failure is fail-safe (503) — the UI falls back to the always-visible text.
const TTS_MODEL = "qwen3-tts-flash";
const TTS_URL = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";
const DEFAULT_VOICE = "Ryan"; // native English voice; fallback for any invalid role voice
const TTS_LANGUAGE = "English"; // meeting speech is English; force English pronunciation

type TtsEnv = { BUCKET?: R2Bucket; DASHSCOPE_API_KEY?: string; DB?: unknown; BANDROOM_QUOTA_GATE?: string };

function ttsKey(sha: string) { return `workplace-tts/${sha}`; }

// qwen3-tts returns a streaming WAV with bogus RIFF/data size fields (~2GB),
// which ffmpeg/Whisper tolerate (read to EOF) but browser Audio elements trust,
// producing garbled playback. Repair the size fields to the actual byte length.
function repairWav(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  if (bytes.length < 44) return bytes;
  const riff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const wave = bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45;
  if (!riff || !wave) return bytes;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  dv.setUint32(4, bytes.length - 8, true); // RIFF chunk size = total - 8
  let off = 12;
  while (off + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
    const size = dv.getUint32(off + 4, true);
    if (id === "data") {
      const actual = bytes.length - off - 8;
      if (size > actual) dv.setUint32(off + 4, actual, true);
      break;
    }
    if (size > bytes.length - off - 8) break; // bogus non-data size; stop walking
    off += 8 + size + (size & 1);
  }
  return bytes;
}
async function sha256Hex(text: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), x => x.toString(16).padStart(2, "0")).join("");
}

async function synthesize(text: string, voice: string, key: string): Promise<string | null> {
  const res = await fetch(TTS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: TTS_MODEL, input: { text, voice, language_type: TTS_LANGUAGE } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return null;
  const payload = await res.json().catch(() => null) as { output?: { audio?: { url?: string } } } | null;
  return payload?.output?.audio?.url ?? null;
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
  const e = env as unknown as TtsEnv;
  if (!e.BUCKET) return json({ error: "recordings_unavailable" }, 503);

  const body = await limitedBody(request, 4096);
  if (body instanceof Response) return body;
  let input: {
    scenarioId?: string;
    scenarioVersion?: string;
    kind?: "meeting" | "phrase" | "collocation" | "register";
    taskIndex?: number;
    turnIndex?: number;
    index?: number;
    rung?: "direct" | "softened" | "diplomatic";
  };
  try { input = JSON.parse(new TextDecoder().decode(body)); } catch { return json({ error: "invalid_request" }, 400); }
  const scenarioId = typeof input.scenarioId === "string" ? input.scenarioId.trim() : "";
  if (!scenarioId || scenarioId.length > 120) return json({ error: "invalid_request" }, 400);

  const kind = input.kind ?? "meeting";
  if (kind !== "meeting" && kind !== "phrase" && kind !== "collocation" && kind !== "register") {
    return json({ error: "invalid_request" }, 400);
  }

  let speakText = "";
  let voice = DEFAULT_VOICE;

  if (kind === "meeting") {
    const taskIndex = input.taskIndex, turnIndex = input.turnIndex;
    if (!Number.isInteger(taskIndex) || !Number.isInteger(turnIndex)
      || (taskIndex as number) < 0 || (taskIndex as number) > 5 || (turnIndex as number) < 0 || (turnIndex as number) > 15)
      return json({ error: "invalid_request" }, 400);
    const scenario = await readScenario(user.userId, scenarioId, input.scenarioVersion);
    if (!scenario) return json({ error: "scenario_not_found" }, 404);
    const task = scenario.tasks[taskIndex as number];
    if (task?.kind !== "meeting") return json({ error: "task_not_meeting" }, 422);
    const turn = task.turns[turnIndex as number];
    if (turn?.kind !== "say") return json({ error: "turn_not_say" }, 422);
    speakText = turn.en;
    voice = task.roles.find(r => r.key === turn.role)?.voice || DEFAULT_VOICE;
  } else {
    // Phase B4: server-authoritative TTS for published phraseBank / collocations / registerLadders.
    const index = input.index;
    if (!Number.isInteger(index) || (index as number) < 0 || (index as number) > 11) {
      return json({ error: "invalid_request" }, 400);
    }
    if (kind === "register" && input.rung !== "direct" && input.rung !== "softened" && input.rung !== "diplomatic") {
      return json({ error: "invalid_request" }, 400);
    }
    const scenario = await readScenario(user.userId, scenarioId, input.scenarioVersion);
    if (!scenario) return json({ error: "scenario_not_found" }, 404);
    let rawText: string | undefined;
    if (kind === "phrase") rawText = scenario.phraseBank[index as number]?.[0];
    else if (kind === "collocation") rawText = scenario.collocations[index as number]?.[0];
    else rawText = scenario.registerLadders[index as number]?.[input.rung!];
    if (!rawText) return json({ error: "item_not_found" }, 422);
    // Clean template placeholders like "…" for natural spoken pronunciation.
    speakText = rawText.replace(/[…]+|\.{3,}/g, " something ").replace(/\s+/g, " ").trim();
    if (!speakText) return json({ error: "item_not_found" }, 422);
  }

  const sha = await sha256Hex(`${TTS_MODEL}|${voice}|${TTS_LANGUAGE}|wav2|${speakText}`);
  const key = ttsKey(sha);
  const cached = await e.BUCKET.get(key);
  if (cached) return new Response(cached.body, { headers: { "Content-Type": cached.httpMetadata?.contentType ?? "audio/wav", "Cache-Control": "private, max-age=86400" } });

  if (!e.DASHSCOPE_API_KEY) return json({ error: "tts_unavailable" }, 503);
  if (e.DB && quotaEnabled(e)) {
    try { await recordModelCall(e.DB as never, user.userId); }
    catch (error) { if (error instanceof QuotaError) return quotaResponse(error); throw error; }
  }
  try {
    let url = await synthesize(speakText, voice, e.DASHSCOPE_API_KEY);
    if (!url && voice !== DEFAULT_VOICE) url = await synthesize(speakText, DEFAULT_VOICE, e.DASHSCOPE_API_KEY);
    if (!url) return json({ error: "tts_unavailable" }, 503);
    // DashScope returns a plain-HTTP OSS URL; Workers subrequests require HTTPS.
    const audioUrl = url.replace(/^http:\/\//i, "https://");
    const audioRes = await fetch(audioUrl, { signal: AbortSignal.timeout(30_000) });
    if (!audioRes.ok) return json({ error: "tts_unavailable" }, 503);
    const bytes = repairWav(new Uint8Array(await audioRes.arrayBuffer()));
    if (bytes.byteLength === 0) return json({ error: "tts_unavailable" }, 503);
    const contentType = audioRes.headers.get("Content-Type") ?? "audio/wav";
    await e.BUCKET.put(key, bytes, { httpMetadata: { contentType }, customMetadata: { purpose: "workplace-tts", model: TTS_MODEL, voice, sha } });
    return new Response(bytes, { headers: { "Content-Type": contentType, "Cache-Control": "private, max-age=86400" } });
  } catch {
    return json({ error: "tts_unavailable" }, 503);
  }
}
