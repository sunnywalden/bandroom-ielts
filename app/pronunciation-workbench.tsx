'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { requestJSON } from './request-json';
import { openDrillSocket, supportsWebSocket, type DrillSocket } from './pronunciation-ws-client';
import { openDirectSdkDrill, preferredDrillTransport } from './pronunciation-sdk-client';
import { referenceAudioFor } from './pronunciation-reference';
import {
  createStreamingResampler,
  encodeWav16kMono,
  floatToPcm16Bytes,
  supportsRequestStreams,
  evaluateAudioQuality,
  extractF0VisualContour,
  type AudioQualityResult,
  type F0VisualContour,
} from './pronunciation-audio';
import type {
  DiagnosticSentence,
  HvptContrastGroup,
  MinimalPairItem,
  PhonemeCategory,
  PhonemeEntry,
} from '@/lib/phoneme-inventory';
import type { PronunciationTargetView, TargetStage } from '@/lib/pronunciation-targets';
import type { AzureAssessmentResult } from '@/lib/azure-pronunciation';
import type { DRILL_AZURE_CONSENT_DISCLOSURE } from '@/lib/consent-notice';
import './pronunciation-workbench.css';

type WorkbenchTab = 'queue' | 'hvpt' | 'articulation' | 'prosody';

type DiagnosticItem = {
  pairKey: string;
  expected: string;
  actual: string;
  titleZh: string;
  item: MinimalPairItem;
};

type TargetsPayload = {
  account: string;
  inventoryVersion: string;
  topTwo: PronunciationTargetView[];
  targets: PronunciationTargetView[];
  needsOnboarding: boolean;
  diagnosticItems: DiagnosticItem[];
  diagnosticSentences?: DiagnosticSentence[];
  drillApiEntitled?: boolean;
  drillAzureConsent?: {
    purpose: string;
    version: string;
    valid: boolean;
    disclosure: typeof DRILL_AZURE_CONSENT_DISCLOSURE;
  };
  transferContext?: {
    activePairs: string[];
    plainPracticeWords: string[];
  };
  reviewSchedule?: Array<{
    pairKey: string;
    titleZh: string;
    stage: TargetStage;
    intervalDays: number;
    nextReviewAt: number;
    dueNow: boolean;
  }>;
  catalog: HvptContrastGroup[];
  phonemes: PhonemeEntry[];
};

const STAGE_LABEL: Record<TargetStage, string> = {
  ear_training: '1. 听辨校准',
  articulation: '2. 构音学习',
  drilling: '3. 专项跟读',
  transfer: '4. 语境复验',
  mastered: '已掌握',
};

function VocalTractSvg({ entry }: { entry: PhonemeEntry }) {
  const { tongueX, tongueY, lipRound, airflow } = entry.diagram;
  return (
    <svg
      viewBox="0 0 200 160"
      className="pw-svg-tract"
      role="img"
      aria-label={`${entry.titleZh} 口腔构音示意：${entry.manner}`}
    >
      {/* Palate & oral roof */}
      <path
        d="M 28 58 Q 62 24 128 32 Q 160 36 168 68"
        fill="none"
        stroke="#475569"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Upper teeth & lips */}
      <line x1="28" y1="58" x2="28" y2="72" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
      <ellipse
        cx="18"
        cy="74"
        rx={lipRound > 0.5 ? 6 : 3}
        ry={lipRound > 0.5 ? 11 : 7}
        fill="none"
        stroke="#2563eb"
        strokeWidth="2"
      />
      {/* Lower jaw baseline */}
      <path d="M 28 112 Q 95 128 164 114" fill="none" stroke="#94a3b8" strokeWidth="2.5" />
      {/* Tongue body contour pointing to active articulation point */}
      <path
        d={`M 36 108 Q ${Math.round(tongueX * 1.5)} ${Math.round(tongueY * 1.1)} 154 108`}
        fill="#fee2e2"
        stroke="#dc2626"
        strokeWidth="2.5"
      />
      <circle cx={Math.round(tongueX * 1.5)} cy={Math.round(tongueY * 1.1)} r="5" fill="#dc2626" />
      {/* Nasal / oral airflow indicator */}
      {airflow === 'nasal' ? (
        <path
          d="M 132 32 Q 90 12 24 28"
          fill="none"
          stroke="#0ea5e9"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      ) : (
        <path
          d="M 140 62 Q 86 58 24 74"
          fill="none"
          stroke={airflow === 'fricative' ? '#f59e0b' : '#0ea5e9'}
          strokeWidth="2"
          strokeDasharray={airflow === 'stop' ? '2 4' : '5 3'}
        />
      )}
      {/* Vocal folds indicator */}
      <circle
        cx="166"
        cy="126"
        r="10"
        fill={entry.voiced ? '#dcfce7' : '#f1f5f9'}
        stroke={entry.voiced ? '#16a34a' : '#64748b'}
        strokeWidth="2"
      />
      <text x="166" y="130" textAnchor="middle" fontSize="9" fill="#0f172a">
        {entry.voiced ? '浊' : '清'}
      </text>
      <text x="10" y="150" fontSize="11" fill="#475569">
        {entry.voiced ? '声带振动' : '声带不振'} · {airflow === 'nasal' ? '鼻腔气流' : airflow === 'fricative' ? '持续摩擦' : airflow === 'stop' ? '蓄气爆破' : '口腔通畅'}
      </text>
    </svg>
  );
}

function F0OverlayChart({ contour }: { contour: F0VisualContour }) {
  const width = 520;
  const height = 160;
  const padX = 36;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const yForSemi = (semi: number) => {
    const clamped = Math.max(-10, Math.min(10, semi));
    return padY + innerH * (1 - (clamped + 10) / 20);
  };
  const xForProg = (prog: number) => padX + prog * innerW;

  const segments: string[] = [];
  let current: string[] = [];
  for (const pt of contour.points) {
    if (pt.semitones === null) {
      if (current.length >= 2) segments.push(current.join(' '));
      current = [];
    } else {
      current.push(`${xForProg(pt.progress).toFixed(1)},${yForSemi(pt.semitones).toFixed(1)}`);
    }
  }
  if (current.length >= 2) segments.push(current.join(' '));

  // Neutral declarative English intonation reference guide (slight rise on focus, fall at end).
  const guidePath = [
    [0.05, 0.5],
    [0.25, 2.2],
    [0.5, 1.0],
    [0.72, 3.2],
    [0.95, -3.5],
  ]
    .map(([p, s], i) => `${i === 0 ? 'M' : 'L'} ${xForProg(p).toFixed(1)} ${yForSemi(s).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="pw-f0-chart"
      role="img"
      aria-label="F0 基频语调视觉参考轮廓（相对中位基频半音偏移）"
    >
      {[-6, 0, 6].map(semi => (
        <g key={semi}>
          <line
            x1={padX}
            x2={width - padX}
            y1={yForSemi(semi)}
            y2={yForSemi(semi)}
            stroke="#e2e8f0"
            strokeDasharray={semi === 0 ? undefined : '3 3'}
          />
          <text x={padX - 6} y={yForSemi(semi) + 4} textAnchor="end" fontSize="10" fill="#64748b">
            {semi > 0 ? `+${semi}` : semi}st
          </text>
        </g>
      ))}
      <path d={guidePath} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
      {segments.map((pts, idx) => (
        <polyline key={idx} fill="none" stroke="#2563eb" strokeWidth="2.5" points={pts} />
      ))}
      <text x={padX} y={13} fontSize="10" fill="#2563eb">
        — 你的语调轮廓（半音归一化）
      </text>
      <text x={width - padX} y={13} textAnchor="end" fontSize="10" fill="#64748b">
        --- 陈述句重音/降调趋势参考
      </text>
    </svg>
  );
}

export default function PronunciationWorkbench({
  account,
  initialPairKey,
}: {
  account: string;
  initialPairKey?: string;
}) {
  const [payload, setPayload] = useState<TargetsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('queue');
  const [selectedPairKey, setSelectedPairKey] = useState<string>(initialPairKey ?? 'TH:S');

  // HVPT state
  const [diagnosticMode, setDiagnosticMode] = useState(false);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialTargetIsExpected, setTrialTargetIsExpected] = useState(true);
  const [trialFeedback, setTrialFeedback] = useState<{
    correct: boolean;
    chosen: 'target' | 'contrast';
    rollingAccuracy: number;
    trialsCount: number;
    unlockedArticulation: boolean;
  } | null>(null);
  const [trialStartedAt, setTrialStartedAt] = useState<number>(Date.now());
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [hvptBusy, setHvptBusy] = useState(false);

  // Articulation guide state
  const [categoryFilter, setCategoryFilter] = useState<'all' | PhonemeCategory>('all');
  const [selectedArpabet, setSelectedArpabet] = useState<string>('TH');

  // Prosody / local WAV + F0 + Phase 2 Azure sync assessment state
  const [recording, setRecording] = useState(false);
  const [quality, setQuality] = useState<AudioQualityResult | null>(null);
  const [contour, setContour] = useState<F0VisualContour | null>(null);
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [drillItemIndex, setDrillItemIndex] = useState(0);
  const [prosodySourceKind, setProsodySourceKind] = useState<'catalog' | 'diagnostic'>('catalog');
  const [diagSentenceIndex, setDiagSentenceIndex] = useState(0);
  const [drillSaveMsg, setDrillSaveMsg] = useState('');
  const [drillSaving, setDrillSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<{ result: AzureAssessmentResult; seededTargets: string[] } | null>(null);
  const [aiNotice, setAiNotice] = useState('');
  const [consentPrompt, setConsentPrompt] = useState<typeof DRILL_AZURE_CONSENT_DISCLOSURE | null>(null);
  const [consentBusy, setConsentBusy] = useState(false);
  // Plan B: stream-while-recording (release -> result latency).
  const [streamSupported, setStreamSupported] = useState(false);
  const [streamAssess, setStreamAssess] = useState(true);
  const [releaseToResultMs, setReleaseToResultMs] = useState<number | null>(null);
  const streamCtlRef = useRef<ReadableStreamDefaultController<Uint8Array> | null>(null);
  const wsRef = useRef<DrillSocket | null>(null);
  const [wsSupported, setWsSupported] = useState(false);
  const streamFetchRef = useRef<Promise<Response> | null>(null);
  const resamplerRef = useRef<((block: Float32Array) => Float32Array) | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const lastWavRef = useRef<Uint8Array | null>(null);
  const refAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setStreamSupported(supportsRequestStreams() || supportsWebSocket());
    setWsSupported(supportsWebSocket());
  }, []);

  async function loadTargets() {
    setLoading(true);
    setError('');
    try {
      const { response, data } = await requestJSON<TargetsPayload>('/api/pronunciation/targets', {
        cache: 'no-store',
        redirect: 'manual',
      });
      if (!response.ok || !data) throw new Error('load_failed');
      setPayload(data);
      if (initialPairKey) {
        setSelectedPairKey(initialPairKey);
      } else if (data.topTwo.length > 0) {
        setSelectedPairKey(data.topTwo[0].pairKey);
      }
    } catch {
      setError('暂时无法读取发音纠正工作台数据，请稍后重试。');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    void requestJSON<TargetsPayload>('/api/pronunciation/targets', {
      cache: 'no-store',
      redirect: 'manual',
    })
      .then(({ response, data }) => {
        if (cancelled) return;
        if (!response.ok || !data) {
          setError('暂时无法读取发音纠正工作台数据，请稍后重试。');
          return;
        }
        setError('');
        setPayload(data);
        if (initialPairKey) {
          setSelectedPairKey(initialPairKey);
        } else if (data.topTwo.length > 0) {
          setSelectedPairKey(data.topTwo[0].pairKey);
        }
      })
      .catch(() => {
        if (!cancelled) setError('暂时无法读取发音纠正工作台数据，请稍后重试。');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [account, initialPairKey]);

  useEffect(() => {
    return () => {
      if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
      streamRef.current?.getTracks().forEach(track => track.stop());
      void audioCtxRef.current?.close();
    };
  }, [localAudioUrl]);

  const activeGroup = useMemo(() => {
    if (!payload) return null;
    return payload.catalog.find(g => g.pairKey === selectedPairKey) ?? payload.catalog[0] ?? null;
  }, [payload, selectedPairKey]);

  const currentTrial = useMemo(() => {
    if (!payload) return null;
    if (diagnosticMode) {
      const entry = payload.diagnosticItems[trialIndex % Math.max(1, payload.diagnosticItems.length)];
      return entry
        ? { pairKey: entry.pairKey, titleZh: entry.titleZh, item: entry.item, contrastTipZh: '' }
        : null;
    }
    if (!activeGroup) return null;
    const item = activeGroup.items[trialIndex % activeGroup.items.length];
    return {
      pairKey: activeGroup.pairKey,
      titleZh: activeGroup.titleZh,
      item,
      contrastTipZh: activeGroup.contrastTipZh,
    };
  }, [payload, diagnosticMode, trialIndex, activeGroup]);

  function playWordStimulus(word: string, rate = playbackRate) {
    const ref = referenceAudioFor(word);
    if (ref && refAudioRef.current) {
      refAudioRef.current.src = ref.url;
      refAudioRef.current.playbackRate = rate;
      void refAudioRef.current.play().catch(() => speakFallback(word, rate));
      return;
    }
    speakFallback(word, rate);
  }

  function speakFallback(text: string, rate: number) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  }

  function startHvpt(pairKey: string, isDiagnostic: boolean) {
    setSelectedPairKey(pairKey);
    setDiagnosticMode(isDiagnostic);
    setTrialIndex(0);
    setTrialTargetIsExpected(true);
    setTrialFeedback(null);
    setTrialStartedAt(Date.now());
    setActiveTab('hvpt');
  }

  async function submitHvptChoice(choice: 'target' | 'contrast') {
    if (!currentTrial || hvptBusy) return;
    const correct = (choice === 'target') === trialTargetIsExpected;
    const latencyMs = Math.max(0, Date.now() - trialStartedAt);
    setHvptBusy(true);
    try {
      const { response, data } = await requestJSON<{
        rollingAccuracy: number;
        trialsCount: number;
        unlockedArticulation: boolean;
      }>('/api/pronunciation/hvpt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Bandroom-Account': account,
        },
        body: JSON.stringify({
          pairKey: currentTrial.pairKey,
          stimulusId: currentTrial.item.id,
          chosen: choice,
          correct,
          latencyMs,
          fromDiagnostic: diagnosticMode,
        }),
      });
      if (response.ok && data) {
        setTrialFeedback({
          correct,
          chosen: choice,
          rollingAccuracy: data.rollingAccuracy,
          trialsCount: data.trialsCount,
          unlockedArticulation: data.unlockedArticulation,
        });
        void loadTargets();
      }
    } finally {
      setHvptBusy(false);
    }
  }

  function nextHvptTrial() {
    const nextIdx = trialIndex + 1;
    setTrialIndex(nextIdx);
    // Deterministic alternating pseudo-balance across target/contrast stimuli.
    setTrialTargetIsExpected((nextIdx * 7 + 1) % 2 === 0);
    setPlaybackRate([0.9, 1.0, 1.1][nextIdx % 3]);
    setTrialFeedback(null);
    setTrialStartedAt(Date.now());
  }

  function openAssessStream(itemId: string) {
    if (wsSupported) {
      const sock = preferredDrillTransport() === 'sdk'
        ? openDirectSdkDrill({ account, sourceKind: prosodySourceKind, itemId })
        : openDrillSocket({ account, sourceKind: prosodySourceKind, itemId });
      wsRef.current = sock;
      streamCtlRef.current = null;
      setAiBusy(true);
      setAiNotice('');
      setAiResult(null);
      setReleaseToResultMs(null);
      setConsentPrompt(null);
      streamFetchRef.current = sock.result;
      return;
    }
    let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    streamCtlRef.current = controller;
    setAiBusy(true);
    setAiNotice('');
    setAiResult(null);
    setReleaseToResultMs(null);
    setConsentPrompt(null);
    streamFetchRef.current = fetch('/api/pronunciation/drill-stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/L16; rate=16000; channels=1',
        'X-Bandroom-Account': account,
        'X-Bandroom-Source-Kind': prosodySourceKind,
        'X-Bandroom-Item-Id': itemId,
      },
      body,
      duplex: 'half',
    } as RequestInit);
    // Surface early rejections (e.g. consent) without unhandled-promise noise.
    streamFetchRef.current.catch(() => {});
  }

  async function startRecording(itemId?: string) {
    if (recording) return;
    setQuality(null);
    setContour(null);
    setDrillSaveMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const streaming = Boolean(itemId && streamAssess && (streamSupported || wsSupported));
      // Ask for a 16 kHz graph when streaming so blocks need no resampling.
      let ctx: AudioContext;
      try {
        ctx = streaming ? new AudioContext({ sampleRate: 16_000 }) : new AudioContext();
      } catch {
        ctx = new AudioContext();
      }
      const source = ctx.createMediaStreamSource(stream);
      // 2048 frames @16 kHz ~= 128 ms per streamed chunk.
      const processor = ctx.createScriptProcessor(streaming ? 2048 : 4096, 1, 1);
      chunksRef.current = [];
      resamplerRef.current = streaming ? createStreamingResampler(ctx.sampleRate) : null;
      if (streaming && itemId) openAssessStream(itemId);
      processor.onaudioprocess = event => {
        const channel = event.inputBuffer.getChannelData(0);
        chunksRef.current.push(new Float32Array(channel));
        const ctl = streamCtlRef.current;
        const resample = resamplerRef.current;
        if (wsRef.current && resample) {
          wsRef.current.send(floatToPcm16Bytes(resample(channel)));
        } else if (ctl && resample) {
          try {
            ctl.enqueue(floatToPcm16Bytes(resample(channel)));
          } catch {
            streamCtlRef.current = null;
          }
        }
      };
      source.connect(processor);
      processor.connect(ctx.destination);
      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setRecording(true);
    } catch {
      setQuality({
        ok: false,
        reason: 'near_silence',
        messageZh: '无法访问麦克风，请检查浏览器权限后重试。',
        durationMs: 0,
        rms: 0,
        peak: 0,
        clipRatio: 0,
      });
    }
  }

  async function stopRecording() {
    if (!recording) return;
    setRecording(false);
    const releaseAt = performance.now();
    const ctl = streamCtlRef.current;
    streamCtlRef.current = null;
    resamplerRef.current = null;
    if (wsRef.current) {
      wsRef.current.end();
      wsRef.current = null;
    }
    if (ctl) {
      try {
        ctl.close();
      } catch {
        // already errored/closed
      }
    }
    const pendingStream = streamFetchRef.current;
    streamFetchRef.current = null;
    const sampleRate = audioCtxRef.current?.sampleRate ?? 48_000;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    await audioCtxRef.current?.close();
    audioCtxRef.current = null;

    const totalLen = chunksRef.current.reduce((sum, arr) => sum + arr.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const chunk of chunksRef.current) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const wavBytes = encodeWav16kMono(merged, sampleRate);
    // Decode 16k PCM back for quality + F0 analysis.
    const pcm16k = new Float32Array((wavBytes.byteLength - 44) / 2);
    const view = new DataView(wavBytes.buffer);
    for (let i = 0; i < pcm16k.length; i++) {
      pcm16k[i] = view.getInt16(44 + i * 2, true) / 32768;
    }

    const q = evaluateAudioQuality(pcm16k, 16_000);
    setQuality(q);
    setAiResult(null);
    setAiNotice('');
    setConsentPrompt(null);
    if (!q.ok) {
      lastWavRef.current = null;
      if (pendingStream) void finishStreamAssessment(pendingStream, releaseAt, true);
      return;
    }

    lastWavRef.current = wavBytes;
    if (pendingStream) void finishStreamAssessment(pendingStream, releaseAt);
    const f0 = extractF0VisualContour(pcm16k, 16_000);
    setContour(f0);
    if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    const blob = new Blob([wavBytes.slice()], { type: 'audio/wav' });
    setLocalAudioUrl(URL.createObjectURL(blob));
  }

  async function handleAssessResponse(response: Response): Promise<boolean> {
    const data = (await response.json().catch(() => null)) as {
      result?: AzureAssessmentResult;
      seededTargets?: string[];
      error?: string;
      message?: string;
      consentDisclosure?: typeof DRILL_AZURE_CONSENT_DISCLOSURE;
    } | null;
    if (response.ok && data?.result) {
      setAiResult({ result: data.result, seededTargets: data.seededTargets ?? [] });
      void loadTargets();
      return true;
    }
    if (response.status === 403 && data?.error === 'consent_required' && data.consentDisclosure) {
      setConsentPrompt(data.consentDisclosure);
    } else {
      setAiNotice(data?.message ?? '云端精准评测暂不可用，已保持本地回听与语调曲线对比模式。');
    }
    return false;
  }

  async function finishStreamAssessment(pending: Promise<Response>, releaseAt: number, quiet = false) {
    try {
      const response = await pending;
      const ok = await handleAssessResponse(response);
      if (ok) setReleaseToResultMs(Math.round(performance.now() - releaseAt));
      if (quiet && !ok) setAiNotice('');
    } catch {
      setAiNotice('边录边传未能连接云端评测，可点击下方按钮整段重新评测。');
    } finally {
      setAiBusy(false);
    }
  }

  async function runAiAssessment(itemId: string) {
    const wav = lastWavRef.current;
    if (!wav || aiBusy) return;
    setAiBusy(true);
    setAiNotice('');
    setConsentPrompt(null);
    try {
      const response = await fetch('/api/pronunciation/drill-assess', {
        method: 'POST',
        headers: {
          'Content-Type': 'audio/wav',
          'X-Bandroom-Account': account,
          'X-Bandroom-Source-Kind': prosodySourceKind,
          'X-Bandroom-Item-Id': itemId,
        },
        body: wav.slice(),
      });
      await handleAssessResponse(response);
    } catch {
      setAiNotice('网络异常，未能连接云端评测，已保持本地对照模式。');
    } finally {
      setAiBusy(false);
    }
  }

  async function acceptIncrementalConsent(itemId: string) {
    if (!consentPrompt || consentBusy) return;
    setConsentBusy(true);
    try {
      const { response } = await requestJSON('/api/consent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Bandroom-Account': account,
        },
        body: JSON.stringify({
          purpose: consentPrompt.purpose,
          version: consentPrompt.version,
        }),
      });
      if (response.ok) {
        setConsentPrompt(null);
        await runAiAssessment(itemId);
      } else {
        setAiNotice('授权保存失败，请刷新页面后重试。');
      }
    } finally {
      setConsentBusy(false);
    }
  }

  async function saveLocalDrillCheck(passedSelfCheck: boolean) {
    if (!activeGroup || !quality?.ok || drillSaving) return;
    const item = activeGroup.items[drillItemIndex % activeGroup.items.length];
    setDrillSaving(true);
    setDrillSaveMsg('');
    try {
      const { response, data } = await requestJSON<{ stage: TargetStage; drillPassCount: number }>(
        '/api/pronunciation/drills',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Bandroom-Account': account,
          },
          body: JSON.stringify({
            targetKey: activeGroup.pairKey,
            sourceKind: 'catalog',
            itemId: item.id,
            audioMs: quality.durationMs,
            passedSelfCheck,
            ...(contour
              ? {
                  f0Summary: {
                    voicedFrames: contour.voicedFrames,
                    medianHz: contour.medianHz,
                    rangeSemitones: contour.rangeSemitones,
                  },
                }
              : {}),
          }),
        },
      );
      if (response.ok && data) {
        setDrillSaveMsg(
          `已记录本次跟读（累计达标 ${data.drillPassCount} 次，当前阶段：${STAGE_LABEL[data.stage]}）。音频仅保存在本机浏览器内存，不上传服务器。`,
        );
        void loadTargets();
      } else {
        setDrillSaveMsg('保存跟读记录失败，请稍后重试。');
      }
    } finally {
      setDrillSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="card pad" aria-label="发音纠正工作台">
        <p className="pw-disclosure">正在加载发音纠正工作台…</p>
      </section>
    );
  }
  if (error || !payload) {
    return (
      <section className="card pad" aria-label="发音纠正工作台">
        <p>{error || '暂时无法加载发音纠正工作台。'}</p>
        <button type="button" className="secondary" onClick={() => void loadTargets()}>
          重试
        </button>
      </section>
    );
  }

  const filteredPhonemes =
    categoryFilter === 'all'
      ? payload.phonemes
      : payload.phonemes.filter(p => p.category === categoryFilter);
  const selectedPhoneme =
    payload.phonemes.find(p => p.arpabet === selectedArpabet) ?? payload.phonemes[0];
  const activeDrillItem = activeGroup
    ? activeGroup.items[drillItemIndex % activeGroup.items.length]
    : null;

  return (
    <section className="card pad pw-wrap" aria-label="发音纠正工作台">
      <audio ref={refAudioRef} preload="none" />
      <div className="pw-header">
        <div>
          <div className="eyebrow">Pronunciation Studio · Multi-Tenant</div>
          <h2>系统发音纠正工作台</h2>
          <p className="pw-disclosure">
            先练听辨（HVPT），再看构音动作，最后结合语调轮廓与按需 AI 音素评测跟读。短录音默认零落盘。
          </p>
        </div>
        <div className="pw-tabs" role="tablist" aria-label="发音训练模块">
          {(
            [
              ['queue', '纠音目标队列'],
              ['hvpt', 'HVPT 最小对立听辨'],
              ['articulation', '44 音素构音图鉴'],
              ['prosody', '韵律跟读与语调曲线'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              className={activeTab === id ? 'primary' : 'secondary'}
              onClick={() => setActiveTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'queue' && (
        <div className="pw-wrap">
          {payload.needsOnboarding && (
            <div className="pw-hvpt-box">
              <span className="pw-badge">新账号冷启动 · 2 分钟摸底</span>
              <h3>先做 10 题最小对立听辨，定位你的高频混淆音</h3>
              <p className="pw-disclosure">
                覆盖中式英语 5 大高频影响可懂度对比（/θ/ vs /s/、/v/ vs /w/、/iː/ vs /ɪ/、/ɹ/ vs /l/、词尾 /d/ vs /t/），听辨正确率低于 80% 的音素对将自动进入本周纠音队列。
              </p>
              <div className="pw-actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => startHvpt('TH:S', true)}
                >
                  开始 2 分钟听辨摸底
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setProsodySourceKind('diagnostic');
                    setDiagSentenceIndex(0);
                    setActiveTab('prosody');
                  }}
                >
                  60 秒诊断朗读（3 句摸底）
                </button>
              </div>
            </div>
          )}

          <div>
            <h3>本周 Top 2 纠音目标</h3>
            {payload.topTwo.length === 0 ? (
              <p className="pw-disclosure">
                完成上方 2 分钟听辨摸底，或从下方 15 组词库任选一组即可建立纠音目标。
              </p>
            ) : (
              <div className="pw-grid">
                {payload.topTwo.map(target => (
                  <article
                    key={target.pairKey}
                    className={`pw-target-card ${selectedPairKey === target.pairKey ? 'active' : ''}`}
                  >
                    <span className="pw-badge">{STAGE_LABEL[target.stage]}</span>
                    <strong>{target.titleZh}</strong>
                    <p className="pw-disclosure">{target.contrastTipZh}</p>
                    <small className="pw-disclosure">
                      听辨正确率：
                      {target.earAccuracy === null
                        ? '待测'
                        : `${Math.round(target.earAccuracy * 100)}%`}{' '}
                      · 跟读达标 {target.drillPassCount} 次
                    </small>
                    <div className="pw-actions">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => startHvpt(target.pairKey, false)}
                      >
                        去练听辨
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setSelectedPairKey(target.pairKey);
                          setSelectedArpabet(target.expected);
                          setActiveTab('articulation');
                        }}
                      >
                        看构音图
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setSelectedPairKey(target.pairKey);
                          setActiveTab('prosody');
                        }}
                      >
                        韵律跟读
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {((payload.transferContext?.plainPracticeWords.length ?? 0) > 0 ||
            (payload.reviewSchedule?.length ?? 0) > 0) && (
            <div className="pw-hvpt-box">
              <span className="pw-badge">语境迁移与 3 天 / 7 天复测日程</span>
              {(payload.transferContext?.plainPracticeWords.length ?? 0) > 0 && (
                <p className="pw-disclosure">
                  下一次职场/雅思口语 Drills 将自然优先融入你的靶向练习词：
                  <strong lang="en"> {payload.transferContext!.plainPracticeWords.join(', ')}</strong>
                </p>
              )}
              {(payload.reviewSchedule?.length ?? 0) > 0 && (
                <div className="pw-grid">
                  {payload.reviewSchedule!.map(item => (
                    <article key={item.pairKey} className="pw-target-card">
                      <span className="pw-badge">
                        {item.dueNow ? '今日待复测' : `${item.intervalDays} 天遗忘曲线复测`}
                      </span>
                      <strong>{item.titleZh}</strong>
                      <small className="pw-disclosure">
                        当前阶段：{STAGE_LABEL[item.stage]} · 下次复测{' '}
                        {new Date(item.nextReviewAt).toISOString().slice(0, 10)}
                      </small>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <h3>15 组高频混淆音词库（可任选进入）</h3>
            <div className="pw-grid">
              {payload.catalog.map(group => (
                <article key={group.pairKey} className="pw-target-card">
                  <strong>{group.titleZh}</strong>
                  <p className="pw-disclosure">{group.contrastTipZh}</p>
                  <div className="pw-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => startHvpt(group.pairKey, false)}
                    >
                      听辨练习
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setSelectedPairKey(group.pairKey);
                        setActiveTab('prosody');
                      }}
                    >
                      跟读对比
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'hvpt' && currentTrial && (
        <div className="pw-hvpt-box">
          <div className="pw-header">
            <div>
              <span className="pw-badge">
                {diagnosticMode
                  ? `冷启动摸底 · 第 ${(trialIndex % payload.diagnosticItems.length) + 1} / ${payload.diagnosticItems.length} 题`
                  : `专项听辨 · ${currentTrial.titleZh}`}
              </span>
              <h3 style={{ marginTop: 6 }}>先听发音，判断你听到的是哪一个词</h3>
            </div>
            <div className="pw-actions">
              <button
                type="button"
                className="primary"
                onClick={() =>
                  playWordStimulus(
                    trialTargetIsExpected
                      ? currentTrial.item.target.word
                      : currentTrial.item.contrast.word,
                  )
                }
              >
                播放本题音频（{playbackRate.toFixed(1)}×）
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  playWordStimulus(
                    trialTargetIsExpected
                      ? currentTrial.item.target.word
                      : currentTrial.item.contrast.word,
                    0.75,
                  )
                }
              >
                0.75× 慢速重听
              </button>
            </div>
          </div>

          <div className="pw-choices">
            {(['target', 'contrast'] as const).map(side => {
              const wordInfo =
                side === 'target' ? currentTrial.item.target : currentTrial.item.contrast;
              const isSelected = trialFeedback?.chosen === side;
              const isAnswer = (side === 'target') === trialTargetIsExpected;
              const cls = trialFeedback
                ? isAnswer
                  ? 'pw-choice-btn correct'
                  : isSelected
                    ? 'pw-choice-btn wrong'
                    : 'pw-choice-btn'
                : 'pw-choice-btn';
              return (
                <button
                  key={side}
                  type="button"
                  className={cls}
                  disabled={Boolean(trialFeedback) || hvptBusy}
                  onClick={() => void submitHvptChoice(side)}
                >
                  <strong lang="en">{wordInfo.word}</strong>
                  <span>
                    {wordInfo.ipa} · {wordInfo.glossZh}
                  </span>
                </button>
              );
            })}
          </div>

          {trialFeedback && (
            <div className="pw-wrap" role="status">
              <p>
                <strong>{trialFeedback.correct ? '听辨正确。' : '本题听混了。'}</strong>{' '}
                当前类别近 10 题正确率 {Math.round(trialFeedback.rollingAccuracy * 100)}%（累计{' '}
                {trialFeedback.trialsCount} 题）。
                {trialFeedback.unlockedArticulation && ' 已达到 80% 解锁阈值，可进入构音与跟读！'}
              </p>
              <div className="pw-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => playWordStimulus(currentTrial.item.target.word, 0.85)}
                >
                  对比听：{currentTrial.item.target.word}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => playWordStimulus(currentTrial.item.contrast.word, 0.85)}
                >
                  对比听：{currentTrial.item.contrast.word}
                </button>
                <button type="button" className="primary" onClick={nextHvptTrial}>
                  下一题
                </button>
                {trialFeedback.unlockedArticulation && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setActiveTab('articulation')}
                  >
                    前往构音图鉴
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'articulation' && selectedPhoneme && (
        <div className="pw-wrap">
          <div className="pw-tabs">
            {(
              [
                ['all', '全部 44 音素'],
                ['consonant', '辅音'],
                ['vowel', '单元音'],
                ['diphthong', '双元音'],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                className={categoryFilter === cat ? 'primary' : 'secondary'}
                onClick={() => setCategoryFilter(cat)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="pw-articulation-detail">
            <VocalTractSvg entry={selectedPhoneme} />
            <div className="pw-wrap">
              <h3>
                {selectedPhoneme.titleZh} <small>({selectedPhoneme.arpabet})</small>
              </h3>
              <p>
                <strong>构音动作：</strong>
                {selectedPhoneme.mouthCueZh}
              </p>
              <p>
                <strong>常见误区：</strong>
                {selectedPhoneme.l1TrapZh}
              </p>
              <div className="pw-actions">
                {selectedPhoneme.examples.map(word => (
                  <button
                    key={word}
                    type="button"
                    className="secondary"
                    onClick={() => playWordStimulus(word, 0.9)}
                  >
                    示范词：{word}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pw-phoneme-grid" role="list" aria-label="44 音素索引">
            {filteredPhonemes.map(entry => (
              <button
                key={entry.arpabet}
                type="button"
                className={`pw-phoneme-chip ${selectedPhoneme.arpabet === entry.arpabet ? 'selected' : ''}`}
                onClick={() => setSelectedArpabet(entry.arpabet)}
              >
                <div>/{entry.ipa}/</div>
                <small>{entry.arpabet}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'prosody' && activeGroup && activeDrillItem && (() => {
        const diagList = payload.diagnosticSentences ?? [];
        const activeDiag = diagList.length ? diagList[diagSentenceIndex % diagList.length] : null;
        const isDiag = prosodySourceKind === 'diagnostic' && activeDiag !== null;
        const currentSentence = isDiag ? activeDiag.sentence : activeDrillItem.sentence;
        const currentItemId = isDiag ? activeDiag.id : activeDrillItem.id;
        return (
        <div className="pw-hvpt-box">
          <div className="pw-tabs">
            <button
              type="button"
              className={!isDiag ? 'primary' : 'secondary'}
              onClick={() => { setProsodySourceKind('catalog'); setAiResult(null); setAiNotice(''); }}
            >
              专项音素跟读
            </button>
            {diagList.length > 0 && (
              <button
                type="button"
                className={isDiag ? 'primary' : 'secondary'}
                onClick={() => { setProsodySourceKind('diagnostic'); setAiResult(null); setAiNotice(''); }}
              >
                60 秒诊断朗读（3 句）
              </button>
            )}
          </div>
          <div className="pw-header">
            <div>
              <span className="pw-badge">
                {isDiag ? activeDiag.titleZh : `视觉参考轮廓（非校准评分） · ${activeGroup.titleZh}`}
              </span>
              <h3 style={{ marginTop: 6 }} lang="en">
                {currentSentence}
              </h3>
              {!isDiag && (
                <p className="pw-disclosure">
                  重点对比词：{activeDrillItem.target.word} ({activeDrillItem.target.ipa}) vs{' '}
                  {activeDrillItem.contrast.word} ({activeDrillItem.contrast.ipa})
                </p>
              )}
            </div>
            <div className="pw-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => speakFallback(currentSentence, 0.92)}
              >
                听示范句
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => isDiag ? setDiagSentenceIndex(i => i + 1) : setDrillItemIndex(i => i + 1)}
              >
                换一句
              </button>
            </div>
          </div>

          <div className="pw-actions">
            {!recording ? (
              <button type="button" className="primary" onClick={() => void startRecording(currentItemId)}>
                开始 16kHz 跟读录音（≤15秒）
              </button>
            ) : (
              <button type="button" className="primary" onClick={() => void stopRecording()}>
                停止录音并绘制语调轮廓
              </button>
            )}
            {streamSupported && (
              <label className="pw-disclosure">
                <input
                  type="checkbox"
                  checked={streamAssess}
                  disabled={recording}
                  onChange={event => setStreamAssess(event.target.checked)}
                />{' '}
                边录边评（松手即出分，需已授权云端评测）
              </label>
            )}
          </div>
          {releaseToResultMs !== null && (
            <p className="pw-disclosure">松手后 {(releaseToResultMs / 1000).toFixed(2)} 秒出分（边录边传）。</p>
          )}
          {aiBusy && recording && <p className="pw-disclosure">正在边录边传至云端评测…</p>}

          {quality && !quality.ok && (
            <p role="alert" className="pc-error">
              {quality.messageZh}
            </p>
          )}

          {quality?.ok && contour && (
            <div className="pw-wrap">
              <F0OverlayChart contour={contour} />
              <p className="pw-disclosure">
                本次时长 {(quality.durationMs / 1000).toFixed(2)}s · 有效浊音帧 {contour.voicedFrames}{' '}
                · 中位基频 {contour.medianHz ?? '—'} Hz · 音高跨度{' '}
                {contour.rangeSemitones !== null ? `${contour.rangeSemitones} 半音` : '数据不足'}
                （仅作视觉语调参考，不作为发音评分依据）。
              </p>
              {localAudioUrl && <audio controls src={localAudioUrl} />}
              <div className="pw-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={aiBusy}
                  onClick={() => void runAiAssessment(currentItemId)}
                >
                  {aiBusy ? '正在评测音素与韵律…' : 'AI 音素/韵律精准评测（en-US）'}
                </button>
                {!isDiag && (
                  <>
                    <button
                      type="button"
                      className="secondary"
                      disabled={drillSaving}
                      onClick={() => void saveLocalDrillCheck(true)}
                    >
                      自听对照：清晰达标
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={drillSaving}
                      onClick={() => void saveLocalDrillCheck(false)}
                    >
                      还需继续打磨
                    </button>
                  </>
                )}
              </div>

              {consentPrompt && (
                <div className="pw-consent-card" role="region" aria-label="同步发音评测增量授权">
                  <strong>{consentPrompt.title}</strong>
                  <p className="pw-disclosure">
                    处理方：{consentPrompt.subprocessor.name} — {consentPrompt.subprocessor.purpose}
                  </p>
                  <p className="pw-disclosure">{consentPrompt.storagePolicy}</p>
                  <p className="pw-disclosure">{consentPrompt.honestyDisclosure}</p>
                  <div className="pw-actions">
                    <button
                      type="button"
                      className="primary"
                      disabled={consentBusy}
                      onClick={() => void acceptIncrementalConsent(currentItemId)}
                    >
                      {consentBusy ? '正在保存授权…' : '同意并继续本次精准评测'}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setConsentPrompt(null)}
                    >
                      暂不开启（仅用本地对照）
                    </button>
                  </div>
                </div>
              )}

              {aiNotice && <p role="status" className="pw-disclosure">{aiNotice}</p>}

              {aiResult && (
                <div className="pw-wrap" role="region" aria-label="AI 音素与韵律评测结果">
                  <span className="pw-badge">engine_calibrated · en-US 短句跟读（非官方雅思总分）</span>
                  <div className="pw-score-strip">
                    <div className="pw-score-card"><span>准确度 Accuracy</span><strong>{aiResult.result.accuracyScore.toFixed(0)}</strong></div>
                    <div className="pw-score-card"><span>韵律 Prosody</span><strong>{aiResult.result.prosodyScore !== null ? aiResult.result.prosodyScore.toFixed(0) : '—'}</strong></div>
                    <div className="pw-score-card"><span>流利度 Fluency</span><strong>{aiResult.result.fluencyScore.toFixed(0)}</strong></div>
                    <div className="pw-score-card"><span>完整度</span><strong>{aiResult.result.completenessScore.toFixed(0)}</strong></div>
                  </div>
                  <div className="pw-words-flow">
                    {aiResult.result.words.map((w, wi) => (
                      <div key={`${w.word}-${wi}`} className="pw-word-box">
                        <strong lang="en">{w.word} <small>({w.accuracyScore.toFixed(0)})</small></strong>
                        <div className="pw-phoneme-row">
                          {w.phonemes.map((p, pi) => {
                            const cls = p.accuracyScore >= 80 ? 'good' : p.accuracyScore >= 60 ? 'warn' : 'bad';
                            return (
                              <span key={`${p.ipa}-${pi}`} className={`pw-phone-pill ${cls}`}>
                                /{p.ipa}/ {p.accuracyScore.toFixed(0)}
                                {p.confusedIpa ? ` → /${p.confusedIpa}/` : ''}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  {aiResult.seededTargets.length > 0 && (
                    <p className="pw-disclosure">
                      已自动将本次低分混淆音加入你的纠音目标队列：{aiResult.seededTargets.join('、')}
                    </p>
                  )}
                </div>
              )}

              {drillSaveMsg && (
                <p role="status" className="pw-disclosure">
                  {drillSaveMsg}
                </p>
              )}
            </div>
          )}
        </div>
        );
      })()}
    </section>
  );
}
