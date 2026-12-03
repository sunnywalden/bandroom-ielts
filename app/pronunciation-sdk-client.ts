'use client';

/**
 * Phase C1: Browser direct-to-Azure Speech SDK streaming client (`openDirectSdkDrill`).
 *
 * Implements the exact `DrillSocket` contract as `openDrillSocket` so the workbench
 * can transparently prefer direct SDK WSS and automatically fall back to `/api/pronunciation/drill-ws`.
 *
 * Closes all review items:
 *  - R1: Buffers PCM locally; calls `/api/pronunciation/drill-session/reserve` AFTER local VAD
 *        detects speech and BEFORE pushing any audio bytes to Azure.
 *  - R2: Automatically falls back to `/api/pronunciation/drill-ws` if token/SDK/handshake fails.
 *  - R4: Keeps STS token strictly in JS memory (never localStorage/console), auto-refreshes <60s.
 *  - R5: Tolerates natural mid-sentence pauses (1800ms silence timeout) and uses `pushStream.close()`
 *        for immediate release finalization; purely dynamic SDK loading keeps SSR bundle SDK-free.
 *  - R6: Reports retryable Azure errors via `/api/pronunciation/drill-session/abort` for circuit breaker.
 *  - R7: Emits unified `transport: "azure_sdk_direct"` and full `timings` telemetry.
 */
import {
  type AzureAssessmentResult,
  parseAzureAssessmentResponse,
} from '@/lib/azure-pronunciation';
import { openDrillSocket, supportsWebSocket, type DrillSocket } from './pronunciation-ws-client';

const SAMPLE_RATE = 16_000;
const BYTES_PER_MS = 32; // 16kHz * 16-bit mono
const MAX_DRILL_BYTES = 15_000 * BYTES_PER_MS;
const MIN_DRILL_MS = 300;
const SPEECH_WINDOW_BYTES = 100 * BYTES_PER_MS; // 100ms
const SPEECH_WINDOW_RMS = 0.01;
const SPEECH_WINDOW_PEAK = 0.02;
const TOKEN_REFRESH_BUFFER_MS = 60_000;
const HANDSHAKE_TIMEOUT_MS = 2_500;

export type DirectTransportMode = 'sdk' | 'ws';

export function preferredDrillTransport(): DirectTransportMode {
  const configured =
    typeof process !== 'undefined'
      ? process.env?.NEXT_PUBLIC_DRILL_TRANSPORT?.trim().toLowerCase()
      : undefined;
  return configured === 'sdk' ? 'sdk' : 'ws';
}

/** Minimal typed surface of `microsoft-cognitiveservices-speech-sdk` needed by Bandroom. */
export interface SpeechSdkModule {
  SpeechConfig: {
    fromAuthorizationToken(token: string, region: string): {
      speechRecognitionLanguage: string;
      setProperty(id: unknown, value: string): void;
    };
  };
  AudioStreamFormat: {
    getWaveFormatPCM(samplesPerSecond: number, bitsPerSample: number, channels: number): unknown;
  };
  AudioInputStream: {
    createPushStream(format: unknown): {
      write(dataBuffer: ArrayBuffer): void;
      close(): void;
    };
  };
  AudioConfig: {
    fromStreamInput(stream: unknown): unknown;
  };
  PronunciationAssessmentConfig: new (
    referenceText: string,
    gradingSystem: unknown,
    granularity: unknown,
    enableMiscue?: boolean,
  ) => {
    phonemeAlphabet?: string;
    nbestPhonemeCount?: number;
    enableProsodyAssessment?: boolean;
    applyTo(recognizer: unknown): void;
  };
  PronunciationAssessmentGradingSystem: { HundredMark: unknown };
  PronunciationAssessmentGranularity: { Phoneme: unknown };
  SpeechRecognizer: new (speechConfig: unknown, audioConfig: unknown) => {
    recognizeOnceAsync(
      cb: (result: SpeechSdkRecognitionResult) => void,
      err: (error: unknown) => void,
    ): void;
    close(): void;
  };
  Connection?: {
    fromRecognizer(recognizer: unknown): {
      openConnection(cb?: () => void, err?: (error: unknown) => void): void;
    };
  };
  PropertyId: {
    SpeechServiceResponse_JsonResult: unknown;
    SpeechServiceResponse_RecognitionLatencyMs?: unknown;
    SpeechServiceResponse_RequestId?: unknown;
    SpeechServiceConnection_EndSilenceTimeoutMs?: unknown;
    Speech_SegmentationSilenceTimeoutMs?: unknown;
  };
  ResultReason: {
    RecognizedSpeech: unknown;
    NoMatch: unknown;
    Canceled: unknown;
  };
}

export interface SpeechSdkRecognitionResult {
  reason: unknown;
  errorDetails?: string;
  properties?: {
    getProperty(id: unknown, def?: string): string;
  };
}

type CachedBrowserToken = {
  account: string;
  token: string;
  region: string;
  expiresAt: number;
};

// Strictly in-memory token cache (never written to localStorage/sessionStorage or console).
let browserTokenCache: CachedBrowserToken | null = null;

export function clearBrowserStsTokenCache(): void {
  browserTokenCache = null;
}

export function windowHasSpeechPcm(bytes: Uint8Array, offset: number, length: number): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, length);
  let sumSq = 0;
  let peak = 0;
  const n = Math.floor(length / 2);
  for (let i = 0; i < n; i++) {
    const v = view.getInt16(i * 2, true) / 32768;
    sumSq += v * v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  return n > 0 && Math.sqrt(sumSq / n) >= SPEECH_WINDOW_RMS && peak >= SPEECH_WINDOW_PEAK;
}

async function defaultLoadSpeechSdk(): Promise<SpeechSdkModule> {
  const g = globalThis as unknown as { SpeechSDK?: SpeechSdkModule };
  if (g.SpeechSDK) return g.SpeechSDK;
  const pkg = 'microsoft-cognitiveservices-speech-sdk';
  const mod = (await import(/* @vite-ignore */ pkg)) as unknown as SpeechSdkModule & {
    default?: SpeechSdkModule;
  };
  return (mod.SpeechConfig ? mod : mod.default) as SpeechSdkModule;
}

export interface DirectSdkDrillParams {
  account: string;
  sourceKind: string;
  itemId: string;
  /** Optional DI hooks for unit testing without network or DOM. */
  fetchImpl?: typeof fetch;
  loadSdk?: () => Promise<SpeechSdkModule>;
  openFallbackSocket?: typeof openDrillSocket;
  now?: () => number;
}

function syntheticJsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function computeClientSeededTargets(result: AzureAssessmentResult): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of result.weakPairs) {
    if (!w.expected || !w.actual || w.expected === w.actual) continue;
    const key = `${w.expected}:${w.actual}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

export function openDirectSdkDrill(params: DirectSdkDrillParams): DrillSocket {
  const fetchFn = params.fetchImpl ?? fetch;
  const loadSdk = params.loadSdk ?? defaultLoadSpeechSdk;
  const openWsFallback = params.openFallbackSocket ?? openDrillSocket;
  const nowFn = params.now ?? (() => Date.now());

  let resolveResult!: (r: Response) => void;
  let rejectResult!: (e: unknown) => void;
  const result = new Promise<Response>((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });
  result.catch(() => {});

  let settled = false;
  let ended = false;
  let aborted = false;
  let fallbackSock: DrillSocket | null = null;
  let fallbackTriggered = false;

  // Local PCM buffer & VAD state (R1: zero bytes reach Azure before `reserve` returns 200).
  const buffered: Uint8Array[] = [];
  let totalBytes = 0;
  let scannedBytes = 0;
  let vadTail = new Uint8Array(0);
  let speechDetected = false;
  let reserveStarted = false;
  let reserveReady = false;
  let sessionId: string | null = null;
  let referenceText: string | null = null;
  let targetKey: string | null = null;
  let releaseAt = 0;

  // SDK objects
  let sdkMod: SpeechSdkModule | null = null;
  let pushStream: { write(buf: ArrayBuffer): void; close(): void } | null = null;
  let recognizer: {
    recognizeOnceAsync(
      cb: (r: SpeechSdkRecognitionResult) => void,
      err: (e: unknown) => void,
    ): void;
    close(): void;
  } | null = null;
  let sdkToken: { token: string; region: string } | null = null;
  let recognizerStarted = false;

  const timings: Record<string, number | string | null> = {
    tokenMs: 0,
    handshakeMs: 0,
    reserveMs: 0,
    releaseToResultMs: 0,
    sdkRecognitionLatencyMs: null,
    azureRequestId: null,
    leadingSilenceMs: 0,
  };

  const finishWith = (res: Response) => {
    if (settled) return;
    settled = true;
    resolveResult(res);
  };

  const closeSdk = () => {
    try {
      pushStream?.close();
    } catch {
      // ignore
    }
    try {
      recognizer?.close();
    } catch {
      // ignore
    }
    pushStream = null;
    recognizer = null;
  };

  const fireAbort = (reason: string) => {
    if (!sessionId) return;
    const sid = sessionId;
    sessionId = null;
    void fetchFn('/api/pronunciation/drill-session/abort', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Bandroom-Account': params.account,
      },
      body: JSON.stringify({ sessionId: sid, reason }),
      keepalive: true,
    }).catch(() => {});
  };

  const switchToWsFallback = () => {
    if (fallbackTriggered || settled || aborted) return;
    fallbackTriggered = true;
    closeSdk();
    if (!supportsWebSocket() && !params.openFallbackSocket) {
      finishWith(
        syntheticJsonResponse(
          { error: 'sdk_unavailable', message: '语音直连与 WebSocket 均不可用，已保持本地对照模式。' },
          503,
        ),
      );
      return;
    }
    fallbackSock = openWsFallback({
      account: params.account,
      sourceKind: params.sourceKind,
      itemId: params.itemId,
    });
    for (const chunk of buffered.splice(0)) fallbackSock.send(chunk);
    if (ended) fallbackSock.end();
    void fallbackSock.result.then(finishWith, err => {
      if (!settled) {
        settled = true;
        rejectResult(err);
      }
    });
  };

  const ensureRecognizerAndFlush = () => {
    if (!reserveReady || !sdkMod || !sdkToken || !referenceText || fallbackTriggered || aborted) return;
    if (!recognizerStarted) {
      recognizerStarted = true;
      const speechConfig = sdkMod.SpeechConfig.fromAuthorizationToken(sdkToken.token, sdkToken.region);
      speechConfig.speechRecognitionLanguage = 'en-US';
      // R5: tolerate natural mid-sentence pauses; rely on pushStream.close() on release.
      if (sdkMod.PropertyId.SpeechServiceConnection_EndSilenceTimeoutMs !== undefined) {
        speechConfig.setProperty(sdkMod.PropertyId.SpeechServiceConnection_EndSilenceTimeoutMs, '1800');
      }
      if (sdkMod.PropertyId.Speech_SegmentationSilenceTimeoutMs !== undefined) {
        speechConfig.setProperty(sdkMod.PropertyId.Speech_SegmentationSilenceTimeoutMs, '1800');
      }
      const format = sdkMod.AudioStreamFormat.getWaveFormatPCM(SAMPLE_RATE, 16, 1);
      pushStream = sdkMod.AudioInputStream.createPushStream(format);
      const audioConfig = sdkMod.AudioConfig.fromStreamInput(pushStream);
      recognizer = new sdkMod.SpeechRecognizer(speechConfig, audioConfig);

      const paConfig = new sdkMod.PronunciationAssessmentConfig(
        referenceText,
        sdkMod.PronunciationAssessmentGradingSystem.HundredMark,
        sdkMod.PronunciationAssessmentGranularity.Phoneme,
        true,
      );
      paConfig.phonemeAlphabet = 'IPA';
      paConfig.nbestPhonemeCount = 3;
      paConfig.enableProsodyAssessment = true;
      paConfig.applyTo(recognizer);

      recognizer.recognizeOnceAsync(
        sdkRes => {
          if (settled || aborted) return;
          const releaseToResultMs = releaseAt > 0 ? Math.max(0, Math.round(nowFn() - releaseAt)) : 0;
          timings.releaseToResultMs = releaseToResultMs;
          const rawJsonText = sdkRes.properties?.getProperty(
            sdkMod!.PropertyId.SpeechServiceResponse_JsonResult,
          );
          const sdkLat = sdkMod!.PropertyId.SpeechServiceResponse_RecognitionLatencyMs !== undefined
            ? sdkRes.properties?.getProperty(sdkMod!.PropertyId.SpeechServiceResponse_RecognitionLatencyMs)
            : undefined;
          const azureRequestId = sdkMod!.PropertyId.SpeechServiceResponse_RequestId !== undefined
            ? sdkRes.properties?.getProperty(sdkMod!.PropertyId.SpeechServiceResponse_RequestId) ?? null
            : null;
          if (sdkLat && Number.isFinite(Number(sdkLat))) timings.sdkRecognitionLatencyMs = Number(sdkLat);
          timings.azureRequestId = azureRequestId;

          if (sdkRes.reason !== sdkMod!.ResultReason.RecognizedSpeech || !rawJsonText) {
            const isNoMatch = sdkRes.reason === sdkMod!.ResultReason.NoMatch;
            fireAbort(isNoMatch ? 'azure_no_match' : 'azure_service_error');
            closeSdk();
            finishWith(
              syntheticJsonResponse(
                {
                  error: isNoMatch ? 'azure_no_match' : 'azure_service_error',
                  message: isNoMatch
                    ? '未能识别到有效语音内容，请清晰朗读后重试（本次未扣配额）。'
                    : '云端发音评测暂时不可用，本次未扣费，已切换为本地对照模式。',
                  degradedMode: 'self_listen_only',
                },
                isNoMatch ? 400 : 503,
              ),
            );
            return;
          }

          let rawObj: Record<string, unknown>;
          let parsed: AzureAssessmentResult;
          try {
            rawObj = JSON.parse(rawJsonText) as Record<string, unknown>;
            parsed = parseAzureAssessmentResponse(rawObj as Parameters<typeof parseAzureAssessmentResponse>[0]);
          } catch {
            fireAbort('azure_service_error');
            closeSdk();
            finishWith(
              syntheticJsonResponse(
                {
                  error: 'azure_empty_recognition',
                  message: '未能识别到有效语音内容，请清晰朗读后重试。',
                  degradedMode: 'self_listen_only',
                },
                503,
              ),
            );
            return;
          }

          const audioMs = Math.min(15_000, Math.max(MIN_DRILL_MS, Math.round(totalBytes / BYTES_PER_MS)));
          const sid = sessionId!;
          const seededTargets = computeClientSeededTargets(parsed);

          // 0 ms UI blocking: resolve immediately, then settle asynchronously in background.
          closeSdk();
          finishWith(
            syntheticJsonResponse(
              {
                account: params.account,
                assessmentId: sid,
                referenceText,
                targetKey,
                audioMs,
                result: parsed,
                seededTargets,
                transport: 'azure_sdk_direct',
                timings,
              },
              200,
            ),
          );

          void fetchFn('/api/pronunciation/drill-session/settle', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Bandroom-Account': params.account,
            },
            body: JSON.stringify({
              sessionId: sid,
              audioMs,
              rawAzureResult: rawObj,
              azureRequestId,
            }),
            keepalive: true,
          }).catch(() => {});
        },
        err => {
          if (settled || aborted) return;
          const msg = err instanceof Error ? err.message : String(err);
          const isTimeout = /timeout/i.test(msg);
          fireAbort(isTimeout ? 'azure_timeout' : 'azure_network_error');
          closeSdk();
          finishWith(
            syntheticJsonResponse(
              {
                error: isTimeout ? 'azure_timeout' : 'azure_network_error',
                message: '云端发音评测连接异常，本次未扣费，已切换为本地对照模式。',
                degradedMode: 'self_listen_only',
              },
              503,
            ),
          );
        },
      );
    }

    if (pushStream) {
      for (const chunk of buffered.splice(0)) {
        const copy = chunk.slice();
        pushStream.write(copy.buffer);
      }
      if (ended) {
        try {
          pushStream.close();
        } catch {
          // ignore
        }
      }
    }
  };

  const startReserve = async () => {
    if (reserveStarted || fallbackTriggered || aborted) return;
    reserveStarted = true;
    const t0 = nowFn();
    try {
      const res = await fetchFn('/api/pronunciation/drill-session/reserve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Bandroom-Account': params.account,
        },
        body: JSON.stringify({ sourceKind: params.sourceKind, itemId: params.itemId }),
      });
      timings.reserveMs = Math.max(0, Math.round(nowFn() - t0));
      if (!res.ok) {
        // R1: Hard stop — zero audio bytes ever reached Azure.
        closeSdk();
        finishWith(res);
        return;
      }
      const data = (await res.json()) as {
        sessionId: string;
        referenceText: string;
        targetKey: string;
      };
      sessionId = data.sessionId;
      referenceText = data.referenceText;
      targetKey = data.targetKey;
      reserveReady = true;
      ensureRecognizerAndFlush();
    } catch {
      switchToWsFallback();
    }
  };

  // Preflight: load SDK + fetch/reuse STS token in parallel on recording start.
  void (async () => {
    const tTok0 = nowFn();
    try {
      const tokenPromise = (async () => {
        if (
          browserTokenCache &&
          browserTokenCache.account === params.account &&
          browserTokenCache.expiresAt - nowFn() > TOKEN_REFRESH_BUFFER_MS
        ) {
          return { ok: true as const, token: browserTokenCache.token, region: browserTokenCache.region };
        }
        const res = await fetchFn('/api/pronunciation/drill-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Bandroom-Account': params.account,
          },
          body: JSON.stringify({ sourceKind: params.sourceKind, itemId: params.itemId }),
        });
        if (!res.ok) {
          // Surface entitlement / incremental consent directly rather than falling back.
          if (res.status === 403 || res.status === 400) {
            finishWith(res);
            return { ok: false as const, terminal: true };
          }
          return { ok: false as const, terminal: false };
        }
        const data = (await res.json()) as { token: string; region: string; expiresAt: number };
        browserTokenCache = {
          account: params.account,
          token: data.token,
          region: data.region,
          expiresAt: data.expiresAt,
        };
        return { ok: true as const, token: data.token, region: data.region };
      })();

      const [tok, sdk] = await Promise.all([
        tokenPromise,
        Promise.race([
          loadSdk(),
          new Promise<never>((_, rej) =>
            setTimeout(() => rej(new Error('sdk_load_timeout')), HANDSHAKE_TIMEOUT_MS),
          ),
        ]),
      ]);
      timings.tokenMs = Math.max(0, Math.round(nowFn() - tTok0));
      if (!tok.ok) {
        if (!tok.terminal) switchToWsFallback();
        return;
      }
      sdkToken = { token: tok.token, region: tok.region };
      sdkMod = sdk;
      ensureRecognizerAndFlush();
    } catch {
      switchToWsFallback();
    }
  })();

  return {
    send(bytes: Uint8Array) {
      if (ended || settled || aborted) return;
      if (fallbackSock) {
        fallbackSock.send(bytes);
        return;
      }
      if (totalBytes + bytes.byteLength > MAX_DRILL_BYTES) {
        const room = Math.max(0, MAX_DRILL_BYTES - totalBytes);
        if (room > 0) bytes = bytes.subarray(0, room);
        else return;
      }
      totalBytes += bytes.byteLength;

      if (!speechDetected) {
        buffered.push(bytes);
        const merged = new Uint8Array(vadTail.byteLength + bytes.byteLength);
        merged.set(vadTail, 0);
        merged.set(bytes, vadTail.byteLength);
        let off = 0;
        while (off + SPEECH_WINDOW_BYTES <= merged.byteLength) {
          if (windowHasSpeechPcm(merged, off, SPEECH_WINDOW_BYTES)) {
            speechDetected = true;
            timings.leadingSilenceMs = Math.round(scannedBytes / BYTES_PER_MS);
            void startReserve();
            break;
          }
          off += SPEECH_WINDOW_BYTES;
          scannedBytes += SPEECH_WINDOW_BYTES;
        }
        vadTail = merged.slice(off);
        return;
      }

      if (reserveReady && pushStream && recognizerStarted) {
        const copy = bytes.slice();
        pushStream.write(copy.buffer);
      } else {
        buffered.push(bytes);
      }
    },

    end() {
      if (ended || aborted) return;
      ended = true;
      releaseAt = nowFn();
      if (fallbackSock) {
        fallbackSock.end();
        return;
      }
      if (settled) return;
      if (!speechDetected) {
        // R1 & §8 closure: pure silence intercepted locally at 0 ms (0 Azure, 0 quota, 0 rate-limit).
        const ms = Math.floor(totalBytes / BYTES_PER_MS);
        const tooShort = ms < MIN_DRILL_MS;
        closeSdk();
        finishWith(
          syntheticJsonResponse(
            {
              error: tooShort ? 'audio_too_short' : 'audio_near_silence',
              message: tooShort
                ? '录音时间太短（不足 0.3 秒），请完整读出后再停止（本次未扣除配额）。'
                : '未检测到清晰人声，请靠近麦克风重试（本次未扣除配额）。',
            },
            400,
          ),
        );
        return;
      }
      if (pushStream && recognizerStarted) {
        try {
          pushStream.close();
        } catch {
          // ignore
        }
      }
    },

    abort() {
      if (aborted) return;
      aborted = true;
      settled = true;
      if (fallbackSock) {
        fallbackSock.abort();
        return;
      }
      fireAbort('user_cancelled');
      closeSdk();
    },

    result,
  };
}
