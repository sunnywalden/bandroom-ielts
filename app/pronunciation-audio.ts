/**
 * Client-side 16 kHz mono 16-bit PCM WAV encoder, recording quality gate, and
 * lightweight YIN F0 contour estimator (semitone-normalized visual reference).
 *
 * Pure TypeScript with no Node/DOM-only dependencies in the DSP core so the
 * WAV encoder, quality gate, and YIN pitch extractor are unit-testable in Node
 * as well as executable in the browser via Web Audio API.
 *
 * Honesty contract: F0 output is strictly `status: "visual_reference"` — never
 * presented as a calibrated numeric pronunciation score.
 */

export const TARGET_SAMPLE_RATE = 16_000;
export const MAX_DRILL_SECONDS = 15.0;
export const MIN_DRILL_SECONDS = 0.3;
export const MAX_WAV_BYTES = 500 * 1024; // 500 KiB hard cap for <= 15s 16kHz mono PCM

const F0_MIN_HZ = 65;
const F0_MAX_HZ = 480;
const F0_FRAME_SECONDS = 0.04; // 640 samples @ 16kHz
const F0_HOP_SECONDS = 0.02; // 320 samples @ 16kHz (50 Hz contour grid)
const YIN_THRESHOLD = 0.16;
const YIN_MAX_APERIODICITY = 0.32;

export interface AudioQualityResult {
  ok: boolean;
  reason?: "too_short" | "too_long" | "near_silence" | "clipped";
  messageZh?: string;
  durationMs: number;
  rms: number;
  peak: number;
  clipRatio: number;
}

export interface F0Point {
  timeSec: number;
  /** Normalized progress in [0, 1] for overlaying utterances of slightly different length. */
  progress: number;
  f0Hz: number | null;
  /** Semitone offset relative to this recording's median F0 (null when unvoiced). */
  semitones: number | null;
}

export interface F0VisualContour {
  status: "visual_reference";
  voicedFrames: number;
  medianHz: number | null;
  rangeSemitones: number | null;
  points: F0Point[];
}

/** Linearly resample mono Float32 PCM to 16 kHz. */
export function resampleTo16k(samples: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === TARGET_SAMPLE_RATE || samples.length === 0) {
    return new Float32Array(samples);
  }
  const ratio = sourceRate / TARGET_SAMPLE_RATE;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const a = samples[Math.min(idx, samples.length - 1)];
    const b = samples[Math.min(idx + 1, samples.length - 1)];
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** Pre-upload recording quality gate (blocks silence, clipping, and out-of-range duration). */
export function evaluateAudioQuality(
  samples: Float32Array,
  sampleRate = TARGET_SAMPLE_RATE,
): AudioQualityResult {
  const durationSec = samples.length / sampleRate;
  const durationMs = Math.round(durationSec * 1000);
  if (durationSec < MIN_DRILL_SECONDS) {
    return {
      ok: false,
      reason: "too_short",
      messageZh: "录音时间太短（不足 0.3 秒），请完整读出后再停止。",
      durationMs,
      rms: 0,
      peak: 0,
      clipRatio: 0,
    };
  }
  if (durationSec > MAX_DRILL_SECONDS) {
    return {
      ok: false,
      reason: "too_long",
      messageZh: "单条跟读超过 15 秒上限，请精简后重试。",
      durationMs,
      rms: 0,
      peak: 0,
      clipRatio: 0,
    };
  }
  let sumSq = 0;
  let peak = 0;
  let clipped = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
    if (abs >= 0.995) clipped++;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  const clipRatio = clipped / samples.length;
  if (rms < 0.004 || peak < 0.02) {
    return {
      ok: false,
      reason: "near_silence",
      messageZh: "未检测到清晰人声，请靠近麦克风重试。",
      durationMs,
      rms,
      peak,
      clipRatio,
    };
  }
  if (clipRatio > 0.05) {
    return {
      ok: false,
      reason: "clipped",
      messageZh: "录音爆音较重，请稍微远离麦克风后重试。",
      durationMs,
      rms,
      peak,
      clipRatio,
    };
  }
  return { ok: true, durationMs, rms, peak, clipRatio };
}

/** Encode mono 16 kHz Float32 PCM into a standard 44-byte-header 16-bit PCM WAV buffer. */
export function encodeWav16kMono(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Uint8Array {
  const pcm16k = sampleRate === TARGET_SAMPLE_RATE ? samples : resampleTo16k(samples, sampleRate);
  const dataBytes = pcm16k.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, TARGET_SAMPLE_RATE, true);
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < pcm16k.length; i++) {
    const clamped = Math.max(-1, Math.min(1, pcm16k[i]));
    view.setInt16(offset, clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff), true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

/** Validate a 16 kHz mono 16-bit PCM WAV buffer (shared between client and server). */
export function validateWav16kMono(bytes: Uint8Array): {
  ok: boolean;
  error?: string;
  durationMs?: number;
} {
  if (bytes.byteLength < 44) return { ok: false, error: "wav_too_small" };
  if (bytes.byteLength > MAX_WAV_BYTES) return { ok: false, error: "wav_too_large" };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== "RIFF" || wave !== "WAVE") return { ok: false, error: "invalid_wav_header" };
  const audioFormat = view.getUint16(20, true);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitsPerSample = view.getUint16(34, true);
  if (audioFormat !== 1 || channels !== 1 || sampleRate !== TARGET_SAMPLE_RATE || bitsPerSample !== 16) {
    return { ok: false, error: "unsupported_wav_format" };
  }
  // Walk RIFF chunks: ffmpeg/other encoders put LIST (etc.) before `data`, so PCM is not always at byte 44.
  let dataStart = -1;
  let dataBytes = 0;
  for (let off = 12; off + 8 <= bytes.byteLength; ) {
    const id = String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);
    const size = view.getUint32(off + 4, true);
    if (id === "data") {
      dataStart = off + 8;
      // Streaming encoders may write 0 / 0xFFFFFFFF; clamp to what is actually present.
      dataBytes = Math.min(size === 0 || size === 0xffffffff ? Infinity : size, bytes.byteLength - dataStart);
      break;
    }
    off += 8 + size + (size & 1);
  }
  if (dataStart < 0) return { ok: false, error: "invalid_wav_header" };
  const sampleCount = Math.floor(dataBytes / 2);
  const durationMs = Math.round((sampleCount / TARGET_SAMPLE_RATE) * 1000);
  if (durationMs < MIN_DRILL_SECONDS * 1000) return { ok: false, error: "audio_too_short" };
  if (durationMs > MAX_DRILL_SECONDS * 1000) return { ok: false, error: "audio_too_long" };

  let sumSq = 0;
  for (let i = dataStart; i + 1 < dataStart + dataBytes; i += 2) {
    const sample = view.getInt16(i, true) / 32768;
    sumSq += sample * sample;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, sampleCount));
  if (rms < 0.003) return { ok: false, error: "audio_near_silence" };
  return { ok: true, durationMs };
}

function yinFrame(
  samples: Float32Array,
  start: number,
  frameLen: number,
  sampleRate: number,
  tauMin: number,
  tauMax: number,
): number | null {
  let mean = 0;
  for (let i = 0; i < frameLen; i++) mean += samples[start + i];
  mean /= frameLen;

  const diff = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    const limit = frameLen - tau;
    for (let i = 0; i < limit; i++) {
      const a = samples[start + i] - mean;
      const b = samples[start + i + tau] - mean;
      const d = a - b;
      sum += d * d;
    }
    diff[tau] = sum;
  }

  const cmndf = new Float32Array(tauMax + 1);
  cmndf[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += diff[tau];
    cmndf[tau] = running > 0 ? (diff[tau] * tau) / running : 1;
  }

  let bestTau = -1;
  for (let tau = tauMin + 1; tau < tauMax; tau++) {
    if (cmndf[tau] < YIN_THRESHOLD && cmndf[tau] <= cmndf[tau - 1] && cmndf[tau] < cmndf[tau + 1]) {
      bestTau = tau;
      break;
    }
  }
  if (bestTau < 0) {
    let minVal = Infinity;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > YIN_MAX_APERIODICITY || bestTau <= 0) return null;
  }

  let refinedTau = bestTau;
  if (bestTau > 1 && bestTau < tauMax) {
    const l = cmndf[bestTau - 1];
    const c = cmndf[bestTau];
    const r = cmndf[bestTau + 1];
    const denom = l - 2 * c + r;
    if (Math.abs(denom) > 1e-9) {
      refinedTau = bestTau + (0.5 * (l - r)) / denom;
    }
  }
  const hz = sampleRate / refinedTau;
  return Number.isFinite(hz) && hz >= F0_MIN_HZ && hz <= F0_MAX_HZ ? hz : null;
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/**
 * Extract a semitone-normalized F0 visual contour using YIN CMNDF.
 * Marked `status: "visual_reference"` per the Bandroom honesty contract.
 */
export function extractF0VisualContour(
  samples: Float32Array,
  sampleRate = TARGET_SAMPLE_RATE,
): F0VisualContour {
  const pcm = sampleRate === TARGET_SAMPLE_RATE ? samples : resampleTo16k(samples, sampleRate);
  const frameLen = Math.round(F0_FRAME_SECONDS * TARGET_SAMPLE_RATE);
  const hop = Math.round(F0_HOP_SECONDS * TARGET_SAMPLE_RATE);
  if (pcm.length < frameLen) {
    return { status: "visual_reference", voicedFrames: 0, medianHz: null, rangeSemitones: null, points: [] };
  }

  const count = 1 + Math.floor((pcm.length - frameLen) / hop);
  const tauMin = Math.max(2, Math.floor(TARGET_SAMPLE_RATE / F0_MAX_HZ));
  const tauMax = Math.min(Math.floor(frameLen / 2), Math.ceil(TARGET_SAMPLE_RATE / F0_MIN_HZ));

  // Compute global RMS floor so unvoiced silence frames are skipped cleanly.
  const frameRms = new Float32Array(count);
  let maxRms = 0;
  for (let i = 0; i < count; i++) {
    const start = i * hop;
    let sumSq = 0;
    for (let j = 0; j < frameLen; j++) {
      const v = pcm[start + j];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    frameRms[i] = rms;
    if (rms > maxRms) maxRms = rms;
  }
  const energyFloor = Math.max(0.006, maxRms * 0.12);

  const rawF0: Array<number | null> = new Array(count).fill(null);
  const voicedValues: number[] = [];
  for (let i = 0; i < count; i++) {
    if (frameRms[i] < energyFloor) continue;
    const hz = yinFrame(pcm, i * hop, frameLen, TARGET_SAMPLE_RATE, tauMin, tauMax);
    if (hz !== null) {
      rawF0[i] = hz;
      voicedValues.push(hz);
    }
  }

  if (voicedValues.length < 3) {
    return { status: "visual_reference", voicedFrames: voicedValues.length, medianHz: null, rangeSemitones: null, points: [] };
  }

  const sorted = [...voicedValues].sort((a, b) => a - b);
  const medianHz = percentile(sorted, 50);
  const p10 = percentile(sorted, 10);
  const p90 = percentile(sorted, 90);
  const rangeSemitones = p10 > 0 && p90 > 0 ? Number((12 * Math.log2(p90 / p10)).toFixed(2)) : null;

  const points: F0Point[] = rawF0.map((hz, idx) => ({
    timeSec: Number((((idx * hop) + frameLen / 2) / TARGET_SAMPLE_RATE).toFixed(3)),
    progress: count > 1 ? Number((idx / (count - 1)).toFixed(4)) : 0,
    f0Hz: hz !== null ? Number(hz.toFixed(1)) : null,
    semitones: hz !== null && medianHz > 0 ? Number((12 * Math.log2(hz / medianHz)).toFixed(2)) : null,
  }));

  return {
    status: "visual_reference",
    voicedFrames: voicedValues.length,
    medianHz: Number(medianHz.toFixed(1)),
    rangeSemitones,
    points,
  };
}

/** Convert Float32 [-1, 1] samples to little-endian 16-bit PCM bytes. */
export function floatToPcm16Bytes(samples: Float32Array): Uint8Array {
  const out = new Uint8Array(samples.length * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return out;
}

/**
 * Stateful linear resampler for live capture: feeds arbitrary-size blocks at
 * `sourceRate` and returns contiguous 16 kHz blocks without seams.
 */
export function createStreamingResampler(sourceRate: number): (block: Float32Array) => Float32Array {
  if (sourceRate === TARGET_SAMPLE_RATE) return block => new Float32Array(block);
  const ratio = sourceRate / TARGET_SAMPLE_RATE;
  let pos = 0; // fractional read position relative to the start of `prev + block`
  let prev: number | null = null;
  return block => {
    const src = prev === null ? block : (() => {
      const joined = new Float32Array(block.length + 1);
      joined[0] = prev;
      joined.set(block, 1);
      return joined;
    })();
    const out: number[] = [];
    while (pos + 1 < src.length) {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      out.push(src[idx] + (src[idx + 1] - src[idx]) * frac);
      pos += ratio;
    }
    // Carry the last sample so the next block interpolates across the seam.
    pos -= src.length - 1;
    prev = src[src.length - 1];
    return Float32Array.from(out);
  };
}

/** Feature-detect fetch request-body streaming (Chrome 105+ over HTTP/2). */
export function supportsRequestStreams(): boolean {
  try {
    let duplexAccessed = false;
    const init = {
      body: new ReadableStream(),
      method: 'POST',
      get duplex() {
        duplexAccessed = true;
        return 'half';
      },
    };
    const hasContentType = new Request('https://stream.invalid/', init as RequestInit).headers.has('Content-Type');
    return duplexAccessed && !hasContentType;
  } catch {
    return false;
  }
}
