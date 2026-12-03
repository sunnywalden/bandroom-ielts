/**
 * Phase 2 synchronous Azure AI Speech Pronunciation Assessment REST client.
 *
 * Enforces all closed review contracts:
 *  - Locked to `en-US` short audio (<= 15s, 16 kHz mono 16-bit PCM WAV)
 *  - Requires Standard S0 tier (blocks F0 1-concurrency tier in production)
 *  - Fixed `PhonemeAlphabet: "IPA"` + `NBestPhonemeCount: 3` + `EnableProsodyAssessment: true`
 *  - Maps Azure IPA + NBest confusion phoneme to canonical ARPABET via `lib/phoneme-inventory.ts`
 *  - Integrated with persistent `executor_circuit_state` circuit breaker (5 failures -> 60s open)
 *  - Honest disclosure: `status: "engine_calibrated"` (never official IELTS Band)
 */
import { ipaToArpabet } from "./phoneme-inventory";

export const AZURE_CIRCUIT_NAME = "azure_pronunciation";
export const AZURE_TIMEOUT_MS = 5_000;
export const AZURE_CIRCUIT_THRESHOLD = 5;
export const AZURE_CIRCUIT_COOLDOWN_MS = 60_000;
export const AZURE_LOCALE = "en-US";

/**
 * Azure Standard S0 Pronunciation Assessment pricing:
 * $1.00/hr STT + $0.30/hr prosody = $1.30/hr ~= 0.0026 CNY/s = 2,600 micro-CNY/s.
 * Minimum billing floor: 1 second (2,600 micro-CNY).
 */
export const AZURE_MICRO_CNY_PER_SECOND = 2_600;

export function computeAzureMicroCny(audioMs: number): number {
  const billableSeconds = Math.max(1, Math.ceil(audioMs / 1000));
  return billableSeconds * AZURE_MICRO_CNY_PER_SECOND;
}

export interface AzureConfig {
  key: string;
  region: string;
  endpoint?: string;
  tier?: string;
}

export interface NormalizedPhonemeScore {
  ipa: string;
  arpabet: string | null;
  accuracyScore: number;
  confusedIpa: string | null;
  confusedArpabet: string | null;
}

export interface NormalizedWordScore {
  word: string;
  accuracyScore: number;
  errorType: string;
  phonemes: NormalizedPhonemeScore[];
}

export interface AzureAssessmentResult {
  status: "engine_calibrated";
  engine: "azure_pa_v1";
  locale: "en-US";
  recognizedText: string;
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  prosodyScore: number | null;
  pronScore: number;
  words: NormalizedWordScore[];
  weakPairs: Array<{ expected: string; actual: string; accuracyScore: number; word: string }>;
}

export class AzureAssessmentError extends Error {
  code: string;
  retryable: boolean;
  httpStatus?: number;
  constructor(code: string, message: string, retryable = true, httpStatus?: number) {
    super(message);
    this.code = code;
    this.retryable = retryable;
    this.httpStatus = httpStatus;
  }
}

export type AzureAssessmentProfile = "default" | "no_prosody" | "lean_phoneme" | "word_only";

export const AZURE_ASSESSMENT_PROFILES: Record<
  AzureAssessmentProfile,
  {
    Granularity: "Phoneme" | "Word";
    EnableProsodyAssessment: boolean;
    NBestPhonemeCount: number;
  }
> = {
  default: { Granularity: "Phoneme", EnableProsodyAssessment: true, NBestPhonemeCount: 3 },
  no_prosody: { Granularity: "Phoneme", EnableProsodyAssessment: false, NBestPhonemeCount: 3 },
  lean_phoneme: { Granularity: "Phoneme", EnableProsodyAssessment: false, NBestPhonemeCount: 1 },
  word_only: { Granularity: "Word", EnableProsodyAssessment: false, NBestPhonemeCount: 0 },
};

export function resolveAzureAssessmentProfile(
  raw?: string | null,
  envObj?: Record<string, unknown>,
): AzureAssessmentProfile {
  const candidate = (raw ?? (typeof envObj?.AZURE_PA_PROFILE === "string" ? envObj.AZURE_PA_PROFILE : "")).trim().toLowerCase();
  if (candidate && candidate in AZURE_ASSESSMENT_PROFILES) {
    return candidate as AzureAssessmentProfile;
  }
  return "default";
}

export function buildPronunciationAssessmentHeader(
  referenceText: string,
  profile: AzureAssessmentProfile = "default",
): string {
  const preset = AZURE_ASSESSMENT_PROFILES[profile] ?? AZURE_ASSESSMENT_PROFILES.default;
  const payload: Record<string, unknown> = {
    ReferenceText: referenceText,
    GradingSystem: "HundredMark",
    Granularity: preset.Granularity,
    Dimension: "Comprehensive",
    EnableMiscue: true,
    EnableProsodyAssessment: preset.EnableProsodyAssessment,
    PhonemeAlphabet: "IPA",
  };
  if (preset.NBestPhonemeCount > 0) {
    payload.NBestPhonemeCount = preset.NBestPhonemeCount;
  }
  const jsonText = JSON.stringify(payload);
  // UTF-8 safe base64 encoding compatible with both Cloudflare Workers and Node.
  const bytes = new TextEncoder().encode(jsonText);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function resolveAzureConfig(envObj: Record<string, unknown>): AzureConfig {
  const key = typeof envObj.AZURE_SPEECH_KEY === "string" ? envObj.AZURE_SPEECH_KEY.trim() : "";
  const region = typeof envObj.AZURE_SPEECH_REGION === "string" ? envObj.AZURE_SPEECH_REGION.trim() : "";
  const endpoint = typeof envObj.AZURE_SPEECH_ENDPOINT === "string" ? envObj.AZURE_SPEECH_ENDPOINT.trim() : undefined;
  const tier = typeof envObj.AZURE_SPEECH_TIER === "string" ? envObj.AZURE_SPEECH_TIER.trim().toUpperCase() : "S0";

  if (!key || (!region && !endpoint)) {
    throw new AzureAssessmentError("azure_not_configured", "Azure Speech 服务未配置。", false);
  }
  if (tier === "F0") {
    throw new AzureAssessmentError(
      "azure_f0_forbidden",
      "多租户生产环境禁止使用 Azure F0 免费层（并发上限为 1），请切换至 Standard S0。",
      false,
    );
  }
  return { key, region, endpoint, tier };
}

type CircuitD1 = {
  prepare(sql: string): {
    bind(...v: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
  };
};

export async function isAzureCircuitOpen(d1: CircuitD1, now = Date.now()): Promise<boolean> {
  const row = await d1
    .prepare("SELECT open_until FROM executor_circuit_state WHERE name=?")
    .bind(AZURE_CIRCUIT_NAME)
    .first<{ open_until: number | null }>();
  return Boolean(row?.open_until && Number(row.open_until) > now);
}

export async function recordAzureCircuitSuccess(d1: CircuitD1, now = Date.now()): Promise<void> {
  await d1
    .prepare(
      "INSERT INTO executor_circuit_state (name, consecutive_failures, open_until, last_error, updated_at) " +
        "VALUES (?, 0, NULL, NULL, ?) " +
        "ON CONFLICT(name) DO UPDATE SET consecutive_failures=0, open_until=NULL, last_error=NULL, updated_at=?",
    )
    .bind(AZURE_CIRCUIT_NAME, now, now)
    .run();
}

export async function recordAzureCircuitFailure(
  d1: CircuitD1,
  errorCode: string,
  now = Date.now(),
): Promise<{ openUntil: number | null; failures: number }> {
  const existing = await d1
    .prepare("SELECT consecutive_failures FROM executor_circuit_state WHERE name=?")
    .bind(AZURE_CIRCUIT_NAME)
    .first<{ consecutive_failures: number }>();
  const failures = Number(existing?.consecutive_failures ?? 0) + 1;
  const openUntil = failures >= AZURE_CIRCUIT_THRESHOLD ? now + AZURE_CIRCUIT_COOLDOWN_MS : null;
  await d1
    .prepare(
      "INSERT INTO executor_circuit_state (name, consecutive_failures, open_until, last_error, updated_at) " +
        "VALUES (?, ?, ?, ?, ?) " +
        "ON CONFLICT(name) DO UPDATE SET consecutive_failures=?, open_until=?, last_error=?, updated_at=?",
    )
    .bind(
      AZURE_CIRCUIT_NAME,
      failures,
      openUntil,
      errorCode.slice(0, 120),
      now,
      failures,
      openUntil,
      errorCode.slice(0, 120),
      now,
    )
    .run();
  return { openUntil, failures };
}

type AzureScoreBag = {
  AccuracyScore?: number;
  FluencyScore?: number;
  CompletenessScore?: number;
  ProsodyScore?: number;
  PronScore?: number;
  ErrorType?: string;
  NBestPhonemes?: Array<{ Phoneme?: string; Score?: number }>;
};

/**
 * REST short-audio responses carry scores FLAT on NBest[0]/Words[]/Phonemes[];
 * the Speech SDK JSON nests them under `PronunciationAssessment`. Accept both.
 */
function scoresOf<T extends { PronunciationAssessment?: AzureScoreBag } & AzureScoreBag>(o: T): AzureScoreBag {
  return { ...(o as AzureScoreBag), ...(o.PronunciationAssessment ?? {}) };
}

type AzureRawPhoneme = AzureScoreBag & {
  Phoneme?: string;
  PronunciationAssessment?: AzureScoreBag;
};

type AzureRawWord = AzureScoreBag & {
  Word?: string;
  PronunciationAssessment?: AzureScoreBag;
  Phonemes?: AzureRawPhoneme[];
};

type AzureRawResponse = {
  RecognitionStatus?: string;
  DisplayText?: string;
  NBest?: Array<AzureScoreBag & {
    Display?: string;
    PronunciationAssessment?: AzureScoreBag;
    Words?: AzureRawWord[];
  }>;
};

export function parseAzureAssessmentResponse(raw: AzureRawResponse): AzureAssessmentResult {
  const status = raw.RecognitionStatus;
  if (status && status !== "Success") {
    if (status === "Error") {
      throw new AzureAssessmentError("azure_recognition_error", "评测服务内部错误，请稍后重试。", true);
    }
    // InitialSilenceTimeout / BabbleTimeout / NoMatch: audio reached Azure but no usable speech.
    throw new AzureAssessmentError(
      `azure_${status.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase()}`,
      "未能识别到有效语音内容，请清晰朗读后重试。",
      false,
    );
  }
  const best = raw.NBest?.[0];
  const pa = best ? scoresOf(best) : undefined;
  if (!best || !pa || pa.AccuracyScore === undefined) {
    throw new AzureAssessmentError(
      "azure_empty_recognition",
      "未能识别到有效语音内容，请清晰朗读后重试。",
      false,
    );
  }
  const weakPairs: AzureAssessmentResult["weakPairs"] = [];
  const words: NormalizedWordScore[] = (best.Words ?? []).map(w => {
    const wordText = w.Word ?? "";
    const phonemes: NormalizedPhonemeScore[] = (w.Phonemes ?? []).map(p => {
      const ipa = p.Phoneme ?? "";
      const arpabet = ipaToArpabet(ipa);
      const ps = scoresOf(p);
      const accuracyScore = Number(ps.AccuracyScore ?? 0);
      const nbest = ps.NBestPhonemes ?? [];
      let confusedIpa: string | null = null;
      let confusedArpabet: string | null = null;
      if (accuracyScore < 70 && nbest.length > 0) {
        const topAlt = nbest.find(alt => {
          const altArpa = alt.Phoneme ? ipaToArpabet(alt.Phoneme) : null;
          return altArpa && altArpa !== arpabet;
        });
        if (topAlt?.Phoneme) {
          confusedIpa = topAlt.Phoneme;
          confusedArpabet = ipaToArpabet(topAlt.Phoneme);
        }
      }
      if (accuracyScore < 70 && arpabet && confusedArpabet && arpabet !== confusedArpabet) {
        weakPairs.push({
          expected: arpabet,
          actual: confusedArpabet,
          accuracyScore,
          word: wordText,
        });
      }
      return { ipa, arpabet, accuracyScore, confusedIpa, confusedArpabet };
    });
    const ws = scoresOf(w);
    return {
      word: wordText,
      accuracyScore: Number(ws.AccuracyScore ?? 0),
      errorType: ws.ErrorType ?? "None",
      phonemes,
    };
  });

  return {
    status: "engine_calibrated",
    engine: "azure_pa_v1",
    locale: AZURE_LOCALE,
    recognizedText: best.Display ?? raw.DisplayText ?? "",
    accuracyScore: Number(pa.AccuracyScore ?? 0),
    fluencyScore: Number(pa.FluencyScore ?? 0),
    completenessScore: Number(pa.CompletenessScore ?? 0),
    prosodyScore: pa.ProsodyScore !== undefined ? Number(pa.ProsodyScore) : null,
    pronScore: Number(pa.PronScore ?? 0),
    words,
    weakPairs,
  };
}

const STREAM_CHUNK_BYTES = 16 * 1024;

/**
 * Streaming WAV header used by Microsoft's chunked REST sample
 * (`WaveHeader16K16BitMono`): RIFF/fmt(18) 16 kHz mono 16-bit PCM, data size 0 (unknown length).
 */
export const STREAMING_WAV_HEADER_16K_MONO = new Uint8Array([
  82, 73, 70, 70, 78, 128, 0, 0, 87, 65, 86, 69, 102, 109, 116, 32, 18, 0, 0, 0, 1, 0, 1, 0,
  128, 62, 0, 0, 0, 125, 0, 0, 2, 0, 16, 0, 0, 0, 100, 97, 116, 97, 0, 0, 0, 0,
]);

function streamBytes(bytes: Uint8Array): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      const end = Math.min(offset + STREAM_CHUNK_BYTES, bytes.byteLength);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
    },
  });
}

export async function callAzurePronunciationAssessment(
  config: AzureConfig,
  referenceText: string,
  wavBytes: Uint8Array | ReadableStream<Uint8Array>,
  fetchImpl: typeof fetch = fetch,
  trace?: { ttfbMs?: number; bodyMs?: number },
  timeoutMs: number = AZURE_TIMEOUT_MS,
  profile: AzureAssessmentProfile = "default",
): Promise<AzureAssessmentResult> {
  const t0 = Date.now();
  const baseUrl = config.endpoint
    ? config.endpoint.replace(/\/$/, "")
    : `https://${config.region}.stt.speech.microsoft.com`;
  const url = `${baseUrl}/speech/recognition/conversation/cognitiveservices/v1?language=${AZURE_LOCALE}&format=detailed`;
  const header = buildPronunciationAssessmentHeader(referenceText, profile);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": config.key,
        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
        Accept: "application/json",
        "Pronunciation-Assessment": header,
      },
      // A1: non-fixed-length ReadableStream => chunked transfer to Azure (Microsoft's latency recommendation).
      body: (wavBytes instanceof ReadableStream ? wavBytes : streamBytes(wavBytes)) as unknown as BodyInit,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "TimeoutError";
    throw new AzureAssessmentError(
      isTimeout ? "azure_timeout" : "azure_network_error",
      isTimeout ? "评测服务响应超时，已切换为本地对照模式。" : "评测服务网络暂不可用，已切换为本地对照模式。",
      true,
    );
  }

  if (trace) trace.ttfbMs = Date.now() - t0;
  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new AzureAssessmentError(
      `azure_http_${response.status}`,
      `Azure 评测返回 ${response.status}`,
      retryable,
      response.status,
    );
  }

  const raw = (await response.json()) as AzureRawResponse;
  if (trace) trace.bodyMs = Date.now() - t0 - (trace.ttfbMs ?? 0);
  return parseAzureAssessmentResponse(raw);
}
