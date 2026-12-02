'use client';
// V2 workplace track — Phase A + Phase B UX (docs/v2/UX-ENHANCEMENT-ROADMAP.md).
// Serves Dev (FE/BE/FS/DevOps), Project Management, Product Management, and QA
// teams for day-to-day communication without regressing the IELTS studio.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { requestJSON } from '../request-json';
import AuthGate from '../auth-gate';
import SessionRecorder, { type MicMode } from '../speaking-recorder';
import { uploadWorkplaceTake } from './recording-client';
import { fetchMeetingTts, fetchWorkplaceItemTts } from './tts-client';
import WorkplaceFeedbackCard from './feedback-card';
import WorkplaceWritingStudio from './writing-studio';
import { parseWorkplaceFeedback, sortTierScenarios, stageStatusLabel } from './feedback-view';
import {
  READINESS_META,
  WORKPLACE_ROLE_ZH,
  WORKPLACE_SURFACE_ZH,
  currentIsoWeekKey,
  recommendWeeklyPack,
  summarizeWorkplaceProgress,
  type AsrFlagEntry,
  type PhrasebookEntry,
  type ReadinessEntry,
  type ReadinessLevel,
  type RecentAttempt,
  type WeeklyAssignment,
  type WorkplaceNamespace,
} from './workplace-types';
import { validateCustomContext } from '@/lib/workplace/custom-context';
import type { WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import './workplace.css';

const TIERS: { label: string; cls: string; surfaces: string[] }[] = [
  { label: '每日高频', cls: 'daily', surfaces: ['standup', 'code-review', 'debug-help', 'async-message'] },
  {
    label: '高频',
    cls: 'freq',
    surfaces: [
      'requirement-clarify', 'triage', 'kickoff', 'test-case-review', 'weekly-sync', 'design-critique',
      'dependency-sync', 'facilitation', 'customer-discovery', 'metric-storytelling',
    ],
  },
  {
    label: '次要 · 低频',
    cls: 'low',
    surfaces: ['demo', 'escalation', 'stakeholder-pushback', 'release-gate', 'postmortem', 'retro', 'interview'],
  },
];
const SURFACE_ZH = WORKPLACE_SURFACE_ZH;
const ROLE_ZH = WORKPLACE_ROLE_ZH;

const ROLE_SWITCH: { key: string; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'frontend', label: '前端' },
  { key: 'backend', label: '后端' },
  { key: 'fullstack', label: '全栈' },
  { key: 'qa', label: '测试' },
  { key: 'devops', label: 'DevOps' },
  { key: 'project-manager', label: '项目经理' },
  { key: 'product-manager', label: '产品经理' },
];
const VALID_ROLES = new Set(ROLE_SWITCH.map(r => r.key));

type Feedback = { id: string; feedback: string; evidence: string; createdAt: string };
type FeedbackApiResp = {
  state: string;
  stage?: string | null;
  kind?: string | null;
  recordingId?: string | null;
  lastError?: string | null;
  feedback: Feedback[];
};
type TurnReview = {
  turnIndex: number;
  attemptId: string;
  recordingId?: string | null;
  state: string;
  stage?: string | null;
  kind?: string | null;
  feedback?: string;
  evidence?: string;
  error?: string;
};
type View = 'map' | 'phrasebook' | 'progress' | 'scenario' | 'quickprep' | 'practice' | 'feedback';
type SubtitleMode = 'blind' | 'en' | 'both';
const PLAY_RATES = [0.85, 1, 1.15] as const;

const LEVELS: { key: string; label: string }[] = [
  { key: 'all', label: '全部难度' },
  { key: 'foundation', label: '入门' },
  { key: 'working', label: '进阶' },
  { key: 'advanced', label: '高阶' },
];
const VALID_LEVELS = new Set(LEVELS.map(l => l.key));
const LEVEL_ZH: Record<string, string> = { foundation: '入门', working: '进阶', advanced: '高阶' };

const ROLE_STORAGE_KEY = 'bandroom-workplace-role';
const HISTORY_STORAGE_KEY = 'bandroom-workplace-recent';
const PHRASEBOOK_STORAGE_KEY = 'bandroom-workplace-phrasebook';
const READINESS_STORAGE_KEY = 'bandroom-workplace-readiness';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}
function writeJsonStorage(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
}
function readStoredRole(): string {
  try {
    const v = localStorage.getItem(ROLE_STORAGE_KEY);
    return v && VALID_ROLES.has(v) ? v : 'all';
  } catch { return 'all'; }
}
function writeStoredRole(role: string) {
  try {
    if (role === 'all') localStorage.removeItem(ROLE_STORAGE_KEY);
    else localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch { /* private mode */ }
}
function readUrlFilters(): { role?: string; level?: string; scenario?: string } {
  try {
    const p = new URLSearchParams(window.location.search);
    const r = p.get('role') ?? undefined;
    const lv = p.get('level') ?? undefined;
    const sc = p.get('scenario') ?? undefined;
    return {
      role: r && VALID_ROLES.has(r) ? r : undefined,
      level: lv && VALID_LEVELS.has(lv) ? lv : undefined,
      scenario: sc || undefined,
    };
  } catch { return {}; }
}
function syncUrl(role: string, level: string, scenarioId?: string | null) {
  try {
    const p = new URLSearchParams();
    if (role !== 'all') p.set('role', role);
    if (level !== 'all') p.set('level', level);
    if (scenarioId) p.set('scenario', scenarioId);
    const qs = p.toString();
    const next = window.location.pathname + (qs ? `?${qs}` : '');
    if (window.location.pathname + window.location.search !== next) {
      window.history.replaceState(null, '', next);
    }
  } catch { /* ignore */ }
}
function mergeRecent(existing: RecentAttempt[], next: RecentAttempt): RecentAttempt[] {
  const dedup = existing.filter(x => !(x.attemptId && next.attemptId && x.attemptId === next.attemptId));
  return [next, ...dedup].slice(0, 24);
}
function phraseKey(scenarioId: string, en: string, rung?: string): string {
  return `${scenarioId}::${rung ?? 'p'}::${en.trim().toLowerCase()}`;
}

type Stage = 'learn' | 'rehearse' | 'use';
const STAGES: { key: Stage; no: string; title: string; desc: string }[] = [
  { key: 'learn', no: '①', title: '学 · 短语与语气', desc: '先把目标短语和语气三档听熟、收藏，再做理解自测。' },
  { key: 'rehearse', no: '②', title: '练 · 独白排练 → 问答强化', desc: '独自把这句话练顺，再用会议问答预演顶住追问。' },
  { key: 'use', no: '③', title: '用 · 会议模拟与异步输出', desc: '在完整会议流程里用上练过的句子；写作是同一能力的异步输出。' },
];
function taskStage(t: WorkplaceTask): Stage {
  if (t.kind === 'clarify-mcq') return 'learn';
  if (t.kind === 'spoken-turn' || t.kind === 'conversation') return 'rehearse';
  return 'use';
}
function packStages(s: WorkplaceScenario): Stage[] {
  const has = new Set(s.tasks.map(taskStage));
  return STAGES.filter(st => st.key === 'learn' || has.has(st.key)).map(st => st.key);
}
function countScriptedLearnerTurns(task?: WorkplaceTask): number {
  if (!task) return 0;
  if (task.kind === 'conversation') return task.turns.filter(t => t.kind === 'learner').length;
  if (task.kind === 'meeting') return task.turns.filter(t => t.kind === 'act').length;
  return 0;
}

function WorkplacePage() {
  const [account, setAccount] = useState('');
  const revision = useRef(0);
  const [scenarios, setScenarios] = useState<WorkplaceScenario[]>([]);
  const [role, setRoleState] = useState('all');
  const [level, setLevelState] = useState('all');
  const [locked, setLocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<View>('map');
  const [selected, setSelected] = useState<WorkplaceScenario | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [firstDraft, setFirstDraft] = useState('');
  const [firstDraftFeedback, setFirstDraftFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [attemptId, setAttemptId] = useState('');
  const [taskState, setTaskState] = useState('');
  const [taskStageName, setTaskStageName] = useState<string | null>(null);
  const [taskKindName, setTaskKindName] = useState<string | null>(null);
  // V3 C1: executor heartbeat + queue depth. Read-only; never claims a task.
  const [reviewStatus, setReviewStatus] = useState<{
    executor: 'local' | 'cloud' | 'none'; online: boolean; queued: number; running: number; etaSeconds: number | null;
  } | null>(null);
  const [feedbackRecordingId, setFeedbackRecordingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback[]>([]);

  // Phase B persistent workplace state (localStorage + D1 /api/workplace/state).
  const [recentAttempts, setRecentAttempts] = useState<RecentAttempt[]>([]);
  const [phrasebook, setPhrasebook] = useState<PhrasebookEntry[]>([]);
  const [readinessList, setReadinessList] = useState<ReadinessEntry[]>([]);
  const [asrFlags, setAsrFlags] = useState<AsrFlagEntry[]>([]);
  const [copiedKey, setCopiedKey] = useState('');
  const [stateNotice, setStateNotice] = useState('');

  // Phase C3: Weekly Rehearsal Pack (/api/workplace/assignments)
  const [weekKey] = useState(() => currentIsoWeekKey());
  const [weeklyAssignments, setWeeklyAssignments] = useState<WeeklyAssignment[]>([]);
  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [weeklyNotice, setWeeklyNotice] = useState('');

  // Phase C4 (V3.0): Optional sanitized custom context for tomorrow's meeting
  const [customTopic, setCustomTopic] = useState('');
  const [customGoal, setCustomGoal] = useState('');
  const [customRisk, setCustomRisk] = useState('');
  const [lastSubmittedCustom, setLastSubmittedCustom] = useState(false);

  // Phase B2: keep prior feedback per (scenarioId:taskIndex) for before/after compare.
  const [priorByTask, setPriorByTask] = useState<Record<string, { feedback: string; quote: string }>>({});
  const [activePrior, setActivePrior] = useState<{ feedback: string; quote: string } | null>(null);

  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnPollRefs = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  // Voice channel state
  const [take, setTake] = useState<Blob | null>(null);
  const [recordingId, setRecordingId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [micMode, setMicMode] = useState<MicMode>('idle');
  const stopRequestRef = useRef<(() => void) | null>(null);

  // Meeting / conversation state (Phase A3 + Phase B1 listening controls)
  const [stepMode, setStepMode] = useState(false);
  const [subtitleMode, setSubtitleMode] = useState<SubtitleMode>('en');
  const [revealedTurns, setRevealedTurns] = useState<Record<number, boolean>>({});
  const [playRate, setPlayRate] = useState<number>(1);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const autoPlayAbort = useRef(false);
  const [convCursor, setConvCursor] = useState(0);
  const [meetingFinished, setMeetingFinished] = useState(false);
  const [turnReviews, setTurnReviews] = useState<Record<number, TurnReview>>({});
  const [pending, setPending] = useState(false);
  const [stepWaitingNext, setStepWaitingNext] = useState<number | null>(null);

  // TTS cache & playback (both meeting turns and Phase B4 phrase/register items)
  const ttsUrls = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ttsLoadingKey, setTtsLoadingKey] = useState<string | null>(null);
  const [ttsErrorKey, setTtsErrorKey] = useState<string | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const clearTurnPolls = useCallback(() => {
    for (const timer of turnPollRefs.current.values()) clearTimeout(timer);
    turnPollRefs.current.clear();
  }, []);

  const stopAudio = useCallback(() => {
    autoPlayAbort.current = true;
    setAutoPlaying(false);
    if (audioRef.current) audioRef.current.pause();
    setPlayingKey(null);
  }, []);

  const persistWorkplacePatch = useCallback(async (patch: Partial<WorkplaceNamespace>) => {
    if (!account) return;
    try {
      const res = await requestJSON<{ revision?: number; error?: string }>('/api/workplace/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({ revision: revision.current, workplace: patch }),
      });
      if (res.response.ok && typeof res.data.revision === 'number') {
        revision.current = res.data.revision;
      } else if (res.response.status === 409 && typeof res.data.revision === 'number') {
        // Retry once with refreshed server revision.
        revision.current = res.data.revision;
        const retry = await requestJSON<{ revision?: number }>('/api/workplace/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
          body: JSON.stringify({ revision: revision.current, workplace: patch }),
        });
        if (retry.response.ok && typeof retry.data.revision === 'number') revision.current = retry.data.revision;
      }
    } catch { /* keep localStorage copy gracefully */ }
  }, [account]);

  const setRole = useCallback((nextRole: string) => {
    setRoleState(nextRole);
    writeStoredRole(nextRole);
    syncUrl(nextRole, level, view === 'map' || view === 'phrasebook' || view === 'progress' ? null : selected?.id);
  }, [level, view, selected]);

  const setLevel = useCallback((nextLevel: string) => {
    setLevelState(nextLevel);
    syncUrl(role, nextLevel, view === 'map' || view === 'phrasebook' || view === 'progress' ? null : selected?.id);
  }, [role, view, selected]);

  const load = useCallback(async () => {
    setError('');
    const urlFilters = readUrlFilters();
    const initialLevel = urlFilters.level ?? 'all';
    setLevelState(initialLevel);

    const state = await requestJSON<{ account: string; revision: number; state?: { workplace?: WorkplaceNamespace } | null; error?: string }>('/api/state');
    let wp: WorkplaceNamespace | undefined;
    if (state.response.ok) {
      setAccount(state.data.account);
      revision.current = state.data.revision ?? 0;
      wp = state.data.state?.workplace;
    } else if (state.response.type === 'opaqueredirect' || state.response.status === 401 || state.response.status === 403) {
      // AuthGate already approved this mount; this is a mid-session loss or
      // identity change. Never continue to the catalog (that is how the old
      // 401 + empty-catalog screen happened).
      setError(state.response.type === 'opaqueredirect' || state.response.status === 401 || state.data?.error === 'sign_in_required'
        ? '登录已过期，请重新登录后继续。'
        : '当前账号暂时无法访问职场英语，请刷新或联系管理员。');
      setLoaded(true);
      return;
    }

    const initialRole = urlFilters.role
      ?? (wp?.profile?.role && VALID_ROLES.has(wp.profile.role) ? wp.profile.role : undefined)
      ?? readStoredRole();
    setRoleState(initialRole);

    const serverRecent = wp?.recentAttempts && Array.isArray(wp.recentAttempts)
      ? wp.recentAttempts
      : wp?.lastAttempt ? [wp.lastAttempt] : [];
    const localRecent = readJsonStorage<RecentAttempt[]>(HISTORY_STORAGE_KEY, []);
    const combinedRecent = [...serverRecent, ...localRecent].reduce<RecentAttempt[]>((acc, item) => {
      if (!item?.scenarioId) return acc;
      if (item.attemptId && acc.some(x => x.attemptId === item.attemptId)) return acc;
      if (!item.attemptId && acc.some(x => x.scenarioId === item.scenarioId && x.at === item.at)) return acc;
      return [...acc, item];
    }, []).slice(0, 24);
    setRecentAttempts(combinedRecent);

    const serverPhrases = Array.isArray(wp?.phrasebook) ? wp!.phrasebook : [];
    const localPhrases = readJsonStorage<PhrasebookEntry[]>(PHRASEBOOK_STORAGE_KEY, []);
    const mergedPhrases = [...serverPhrases, ...localPhrases].reduce<PhrasebookEntry[]>((acc, p) => {
      if (!p?.id || acc.some(x => x.id === p.id)) return acc;
      return [...acc, p];
    }, []).slice(0, 80);
    setPhrasebook(mergedPhrases);

    const serverReadiness = Array.isArray(wp?.readiness) ? wp!.readiness : [];
    const localReadiness = readJsonStorage<ReadinessEntry[]>(READINESS_STORAGE_KEY, []);
    const mergedReadiness = [...serverReadiness, ...localReadiness].reduce<ReadinessEntry[]>((acc, r) => {
      if (!r?.attemptId || acc.some(x => x.attemptId === r.attemptId)) return acc;
      return [...acc, r];
    }, []).slice(0, 120);
    setReadinessList(mergedReadiness);

    if (Array.isArray(wp?.asrFlags)) setAsrFlags(wp!.asrFlags);

    const cat = await requestJSON<{ scenarios: WorkplaceScenario[]; error?: string; meta?: { count: number; source?: { global: number; user: number } } }>('/api/workplace/catalog');
    if (!cat.response.ok) {
      const code = cat.data?.error;
      if (cat.response.status === 403 && code === 'workplace_not_entitled') {
        setLocked(true);
        setLoaded(true);
        return;
      }
      if (cat.response.type === 'opaqueredirect' || cat.response.status === 401 || cat.response.status === 403) {
        setError(cat.response.type === 'opaqueredirect' || cat.response.status === 401 || code === 'sign_in_required'
          ? '登录已过期，请重新登录后继续。'
          : '当前账号暂时无法访问职场英语，请刷新或联系管理员。');
        setLoaded(true);
        return;
      }
    }
    if (cat.response.ok) {
      const byId = new Map<string, WorkplaceScenario>();
      for (const s of cat.data.scenarios ?? []) {
        const cur = byId.get(s.id);
        if (!cur || s.version.localeCompare(cur.version, undefined, { numeric: true }) > 0) byId.set(s.id, s);
      }
      const list = [...byId.values()];
      setScenarios(list);
      try {
        const wkRes = await requestJSON<{ assignments?: WeeklyAssignment[] }>(
          `/api/workplace/assignments?weekKey=${encodeURIComponent(weekKey)}`,
        );
        if (wkRes.response.ok && Array.isArray(wkRes.data.assignments)) {
          setWeeklyAssignments(wkRes.data.assignments);
        }
      } catch { /* assignments optional when offline/mocked */ }
      if (urlFilters.scenario) {
        const hit = list.find(s => s.id === urlFilters.scenario);
        if (hit) {
          setSelected(hit);
          const wi = hit.tasks.findIndex(t => t.kind === 'written-artifact');
          setTaskIndex(wi >= 0 ? wi : 0);
          setView('scenario');
        }
      }
    } else {
      setError('内容加载失败，请稍后重试。');
    }
    setLoaded(true);
  }, [weekKey]);

  useEffect(() => {
    load();
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
      clearTurnPolls();
      autoPlayAbort.current = true;
      audioRef.current?.pause();
    };
  }, [load, clearTurnPolls]);

  const recordCriteriaOntoHistory = useCallback((id: string, feedbackText: string, criteriaList: string[]) => {
    const parsed = parseWorkplaceFeedback(feedbackText, criteriaList);
    if (!parsed.structured || !parsed.criteria.length) return;
    const summary = {
      observed: parsed.criteria.filter(c => c.state === 'observed').length,
      partial: parsed.criteria.filter(c => c.state === 'partial').length,
      unobserved: parsed.criteria.filter(c => c.state === 'unobserved').length,
    };
    setRecentAttempts(prev => {
      const updated = prev.map(r => (r.attemptId === id ? { ...r, criteriaSummary: summary } : r));
      writeJsonStorage(HISTORY_STORAGE_KEY, updated);
      return updated;
    });
  }, []);

  const poll = useCallback(async (id: string, criteriaForSummary: string[] = []) => {
    const res = await requestJSON<FeedbackApiResp>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
    if (res.response.ok) {
      setTaskState(res.data.state);
      setTaskStageName(res.data.stage ?? null);
      setTaskKindName(res.data.kind ?? null);
      if (res.data.recordingId) setFeedbackRecordingId(res.data.recordingId);
      if (res.data.feedback?.length) {
        setFeedback(res.data.feedback);
        recordCriteriaOntoHistory(id, res.data.feedback[0].feedback, criteriaForSummary);
        setView('feedback');
        return;
      }
      if (res.data.state === 'needs_attention' || res.data.state === 'failed') return;
    }
    pollRef.current = setTimeout(() => poll(id, criteriaForSummary), 2500);
  }, [recordCriteriaOntoHistory]);

  const refreshReviewStatus = useCallback(async () => {
    try {
      const res = await requestJSON<{
        executor: 'local' | 'cloud' | 'none'; online: boolean; queued: number; running: number; etaSeconds: number | null;
      }>('/api/workplace/review-status', { cache: 'no-store' });
      if (res.response.ok) setReviewStatus(res.data);
    } catch { /* status is advisory; keep the last known value */ }
  }, []);

  useEffect(() => {
    if (view !== 'practice' && view !== 'feedback') return;
    if (view === 'feedback' && (feedback.length > 0 || !['queued', 'running', 'retry_wait'].includes(taskState))) return;
    void refreshReviewStatus();
    const timer = setInterval(() => void refreshReviewStatus(), 15_000);
    return () => clearInterval(timer);
  }, [view, taskState, feedback.length, refreshReviewStatus]);

  const reviewStatusLine = (() => {
    if (!reviewStatus) return '';
    if (reviewStatus.executor === 'none') return '评审服务未配置，录音已为你保留。';
    if (!reviewStatus.online) return '评审服务离线，录音已保留；服务恢复后会自动处理。';
    const eta = reviewStatus.etaSeconds;
    const etaText = eta === null ? '预计时间待定' : eta <= 60 ? '预计 1 分钟内' : `预计约 ${Math.ceil(eta / 60)} 分钟`;
    return `评审服务在线 · 排队 ${reviewStatus.queued} 项 · ${etaText}`;
  })();

  const resetVoice = useCallback(() => {
    setTake(null); setRecordingId(''); setUploadError(''); setUploading(false); setPending(false);
  }, []);

  const uploadTake = useCallback((blob: Blob) => {
    if (!selected) return;
    const t = selected.tasks[taskIndex];
    setRecordingId(''); setUploadError(''); setUploading(true);
    uploadWorkplaceTake(blob, account, selected.id, (t?.kind === 'conversation' || t?.kind === 'meeting') ? convCursor : undefined)
      .then(id => { setRecordingId(id); setUploading(false); })
      .catch(e => { setUploadError(e instanceof Error ? e.message : String(e)); setUploading(false); });
  }, [selected, taskIndex, convCursor, account]);

  const playAudioUrl = useCallback(async (key: string, fetcher: () => Promise<Blob>): Promise<boolean> => {
    if (audioRef.current) audioRef.current.pause();
    if (playingKey === key) { setPlayingKey(null); return false; }
    let url = ttsUrls.current.get(key);
    if (!url) {
      setTtsLoadingKey(key); setTtsErrorKey(null);
      try {
        const blob = await fetcher();
        url = URL.createObjectURL(blob);
        ttsUrls.current.set(key, url);
      } catch {
        setTtsErrorKey(key);
        setTtsLoadingKey(null);
        return false;
      }
      setTtsLoadingKey(null);
    }
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = url;
    audio.playbackRate = playRate;
    return new Promise<boolean>(resolve => {
      audio.onended = () => { setPlayingKey(null); resolve(true); };
      audio.onerror = () => { setPlayingKey(null); setTtsErrorKey(key); resolve(false); };
      audio.play().then(() => setPlayingKey(key)).catch(() => { setTtsErrorKey(key); resolve(false); });
    });
  }, [playingKey, playRate]);

  const playSay = useCallback(async (i: number) => {
    if (!selected) return;
    autoPlayAbort.current = true;
    setAutoPlaying(false);
    const key = `say:${selected.id}:${selected.version}:${taskIndex}:${i}`;
    await playAudioUrl(key, () => fetchMeetingTts(account, selected.id, selected.version, taskIndex, i));
  }, [selected, taskIndex, account, playAudioUrl]);

  // Phase B1: auto-play all visible say turns sequentially up to the learner's turn.
  const toggleAutoPlayMeeting = useCallback(async () => {
    if (!selected) return;
    const t = selected.tasks[taskIndex];
    if (t?.kind !== 'meeting') return;
    if (autoPlaying) {
      stopAudio();
      return;
    }
    const visibleLimit = meetingFinished ? t.turns.length : convCursor + 1;
    const sayIndices = t.turns
      .slice(0, visibleLimit)
      .map((x, i) => (x.kind === 'say' ? i : -1))
      .filter(i => i >= 0);
    if (!sayIndices.length) return;

    autoPlayAbort.current = false;
    setAutoPlaying(true);
    for (const idx of sayIndices) {
      if (autoPlayAbort.current) break;
      const key = `say:${selected.id}:${selected.version}:${taskIndex}:${idx}`;
      const ok = await playAudioUrl(key, () => fetchMeetingTts(account, selected.id, selected.version, taskIndex, idx));
      if (!ok || autoPlayAbort.current) break;
    }
    setAutoPlaying(false);
  }, [selected, taskIndex, autoPlaying, stopAudio, meetingFinished, convCursor, playAudioUrl, account]);

  // Phase B4: play published phrase / collocation / register rung via server TTS.
  const playItemTts = useCallback(async (
    kind: 'phrase' | 'collocation' | 'register',
    index: number,
    rung?: 'direct' | 'softened' | 'diplomatic',
  ) => {
    if (!selected) return;
    const key = `item:${selected.id}:${selected.version}:${kind}:${index}:${rung ?? ''}`;
    await playAudioUrl(key, () => fetchWorkplaceItemTts(account, selected.id, selected.version, kind, index, rung));
  }, [selected, account, playAudioUrl]);

  // Phase B4: save / unsave phrase into personal phrasebook ("上会句库").
  const togglePhraseSave = useCallback((en: string, zh: string, rung?: 'direct' | 'softened' | 'diplomatic') => {
    if (!selected) return;
    const id = phraseKey(selected.id, en, rung);
    const exists = phrasebook.some(p => p.id === id);
    const next = exists
      ? phrasebook.filter(p => p.id !== id)
      : [{
          id, en, zh,
          scenarioId: selected.id,
          surface: selected.surface,
          roleLens: selected.roleLens,
          ...(rung ? { rung } : {}),
          savedAt: new Date().toISOString(),
        }, ...phrasebook].slice(0, 80);
    setPhrasebook(next);
    writeJsonStorage(PHRASEBOOK_STORAGE_KEY, next);
    void persistWorkplacePatch({ phrasebook: next });
  }, [selected, phrasebook, persistWorkplacePatch]);

  const removePhraseById = useCallback((id: string) => {
    const next = phrasebook.filter(p => p.id !== id);
    setPhrasebook(next);
    writeJsonStorage(PHRASEBOOK_STORAGE_KEY, next);
    void persistWorkplacePatch({ phrasebook: next });
  }, [phrasebook, persistWorkplacePatch]);

  const copyText = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(k => (k === key ? '' : k)), 1500);
    } catch { /* ignore */ }
  }, []);

  // Phase B5: subjective readiness self-rating ("明天敢不敢用").
  const saveReadiness = useCallback((targetAttemptId: string, levelVal: ReadinessLevel) => {
    if (!selected) return;
    const entry: ReadinessEntry = {
      attemptId: targetAttemptId,
      scenarioId: selected.id,
      surface: selected.surface,
      roleLens: selected.roleLens,
      level: levelVal,
      at: new Date().toISOString(),
    };
    const next = [entry, ...readinessList.filter(r => r.attemptId !== targetAttemptId)].slice(0, 120);
    setReadinessList(next);
    writeJsonStorage(READINESS_STORAGE_KEY, next);
    setStateNotice(`已记录本次主观信心自评：${READINESS_META[levelVal].label}（非客观能力评分）`);
    void persistWorkplacePatch({ readiness: next });
  }, [selected, readinessList, persistWorkplacePatch]);

  const saveAsrFlag = useCallback((targetAttemptId: string, note: string) => {
    if (!selected) return;
    const entry: AsrFlagEntry = {
      attemptId: targetAttemptId,
      scenarioId: selected.id,
      note,
      at: new Date().toISOString(),
    };
    const next = [entry, ...asrFlags.filter(f => f.attemptId !== targetAttemptId)].slice(0, 50);
    setAsrFlags(next);
    void persistWorkplacePatch({ asrFlags: next });
  }, [selected, asrFlags, persistWorkplacePatch]);

  const pollTurnReview = useCallback((id: string, turnIdx: number, recId: string, waitInStepMode: boolean, criteriaForSummary: string[]) => {
    const tick = async () => {
      const res = await requestJSON<FeedbackApiResp>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
      if (res.response.ok) {
        const ready = Boolean(res.data.feedback?.length);
        const f = ready ? res.data.feedback[0] : undefined;
        const failed = res.data.state === 'needs_attention' || res.data.state === 'failed';
        if (ready && f) recordCriteriaOntoHistory(id, f.feedback, criteriaForSummary);
        setTurnReviews(prev => ({
          ...prev,
          [turnIdx]: {
            turnIndex: turnIdx,
            attemptId: id,
            recordingId: res.data.recordingId ?? recId,
            state: ready ? 'done' : res.data.state,
            stage: res.data.stage ?? null,
            kind: res.data.kind ?? 'speaking',
            feedback: f?.feedback ?? prev[turnIdx]?.feedback,
            evidence: f?.evidence ?? prev[turnIdx]?.evidence,
            error: failed ? '本回合评审未能完成，可重新录制提交。' : undefined,
          },
        }));
        if (ready || failed) {
          turnPollRefs.current.delete(turnIdx);
          if (waitInStepMode) {
            setPending(false);
            if (ready) {
              resetVoice();
              setStepWaitingNext(turnIdx);
            } else {
              setError('本回合评审未能完成，可重新录制提交。');
            }
          }
          return;
        }
      }
      const t = setTimeout(tick, 2500);
      turnPollRefs.current.set(turnIdx, t);
    };
    void tick();
  }, [resetVoice, recordCriteriaOntoHistory]);

  const advanceAfterTurn = useCallback((turnIdx: number) => {
    const t = selected?.tasks[taskIndex];
    if (!t || (t.kind !== 'conversation' && t.kind !== 'meeting')) return;
    const next = t.kind === 'conversation'
      ? t.turns.findIndex((x, i) => i > turnIdx && x.kind === 'learner')
      : t.turns.findIndex((x, i) => i > turnIdx && x.kind === 'act');
    setStepWaitingNext(null);
    if (next >= 0) {
      setConvCursor(next);
    } else {
      setConvCursor(t.turns.length - 1);
      setMeetingFinished(true);
    }
  }, [selected, taskIndex]);

  const hasCustomInput = Boolean(customTopic.trim() || customGoal.trim() || customRisk.trim());
  const customCheck = useMemo(
    () => (hasCustomInput
      ? validateCustomContext({
          topic: customTopic,
          goal: customGoal,
          ...(customRisk.trim() ? { riskOrAsk: customRisk } : {}),
        })
      : null),
    [hasCustomInput, customTopic, customGoal, customRisk],
  );
  const clearCustomContext = useCallback(() => {
    setCustomTopic('');
    setCustomGoal('');
    setCustomRisk('');
  }, []);

  const pinScenarioToWeek = useCallback(async (s: WorkplaceScenario) => {
    if (weeklyBusy) return;
    if (weeklyAssignments.some(a => a.scenarioId === s.id)) {
      setWeeklyNotice(`「${SURFACE_ZH[s.surface] ?? s.surface}」已在本周排练包中。`);
      return;
    }
    setWeeklyBusy(true);
    setWeeklyNotice('');
    try {
      // The route confirms persistence with a boolean (`{ assigned: true }`);
      // the local row is built from the request we just made (GET returns the
      // canonical server rows on next load). Never treat the boolean as a row.
      const res = await requestJSON<{ assigned?: boolean; error?: string }>('/api/workplace/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({ scenarioId: s.id, scenarioVersion: s.version, weekKey }),
      });
      if (res.response.ok) {
        const entry: WeeklyAssignment = {
          scenarioId: s.id,
          scenarioVersion: s.version,
          weekKey,
          assignedAt: new Date().toISOString(),
        };
        setWeeklyAssignments(prev => (prev.some(a => a.scenarioId === s.id) ? prev : [...prev, entry]));
        setWeeklyNotice(`已加入本周（${weekKey}）排练包：${SURFACE_ZH[s.surface] ?? s.surface}`);
      } else {
        setWeeklyNotice(`加入失败：${res.data?.error ?? 'assign_failed'}`);
      }
    } catch {
      setWeeklyNotice('加入本周排练包失败，请稍后重试。');
    } finally {
      setWeeklyBusy(false);
    }
  }, [account, weekKey, weeklyAssignments, weeklyBusy]);

  const generateWeeklyPack = useCallback(async () => {
    if (weeklyBusy || !scenarios.length) return;
    const practiced = new Set(recentAttempts.map(r => r.scenarioId));
    const picks = recommendWeeklyPack(scenarios, role, practiced);
    const toAdd = picks.filter(p => !weeklyAssignments.some(a => a.scenarioId === p.id));
    if (!toAdd.length) {
      setWeeklyNotice(`本周（${weekKey}）排练包已包含推荐的 3 场进阶练习。`);
      return;
    }
    setWeeklyBusy(true);
    setWeeklyNotice('');
    const added: WeeklyAssignment[] = [];
    for (const sc of toAdd) {
      try {
        const res = await requestJSON<{ assigned?: boolean }>('/api/workplace/assignments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
          body: JSON.stringify({ scenarioId: sc.id, scenarioVersion: sc.version, weekKey }),
        });
        if (res.response.ok) {
          added.push({
            scenarioId: sc.id,
            scenarioVersion: sc.version,
            weekKey,
            assignedAt: new Date().toISOString(),
          });
        }
      } catch { /* continue remaining picks */ }
    }
    if (added.length) {
      setWeeklyAssignments(prev => {
        const seen = new Set(prev.map(x => x.scenarioId));
        return [...prev, ...added.filter(x => !seen.has(x.scenarioId))];
      });
      const roleLbl = role !== 'all' ? (ROLE_ZH[role] ?? role) : '通用岗位';
      setWeeklyNotice(`已为「${roleLbl}」生成本周 ${weekKey} 排练包（入门 → 进阶 → 高阶，共 ${added.length} 场）。`);
    } else {
      setWeeklyNotice('未能生成本周排练包，请稍后重试。');
    }
    setWeeklyBusy(false);
  }, [account, role, scenarios, recentAttempts, weeklyAssignments, weekKey, weeklyBusy]);

  const submit = useCallback(async () => {
    if (!selected || pending) return;
    stopAudio();
    const t = selected.tasks[taskIndex];
    const isScripted = t?.kind === 'conversation' || t?.kind === 'meeting';
    const isSpoken = t?.kind === 'spoken-turn' || isScripted;
    if (isSpoken && !recordingId) return;
    if (hasCustomInput && customCheck && !customCheck.ok) {
      setError(customCheck.message);
      return;
    }
    if (isScripted && stepMode) setPending(true);
    setBusy(true); setError(''); setStateNotice('');

    const taskKey = `${selected.id}:${taskIndex}`;
    setActivePrior(priorByTask[taskKey] ?? null);

    const submissionKey = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const draftAttempt: RecentAttempt = {
      scenarioId: selected.id,
      surface: selected.surface,
      roleLens: selected.roleLens,
      taskIndex,
      taskKind: t?.kind,
      at: nowIso,
    };
    const nextRecent = mergeRecent(recentAttempts, draftAttempt);
    const validCustom = customCheck?.ok ? customCheck.value : undefined;
    const body = {
      revision: revision.current,
      workplace: {
        ...(role !== 'all' ? { profile: { role } } : {}),
        lastAttempt: draftAttempt,
        recentAttempts: nextRecent,
        ...(phrasebook.length ? { phrasebook } : {}),
        ...(readinessList.length ? { readiness: readinessList } : {}),
      },
      submissionKey, scenarioId: selected.id, scenarioVersion: selected.version, taskIndex,
      response: isSpoken ? '' : response,
      ...(isSpoken ? { recordingId } : {}),
      ...(isScripted ? { turnIndex: convCursor } : {}),
      ...(validCustom ? { customContext: validCustom } : {}),
    };
    const res = await requestJSON<{ attemptId: string; revision: number; error?: string; message?: string }>('/api/workplace/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.response.ok) {
      setLastSubmittedCustom(Boolean(validCustom));
      revision.current = res.data.revision;
      const recorded: RecentAttempt = { ...draftAttempt, attemptId: res.data.attemptId };
      const updatedRecent = mergeRecent(recentAttempts, recorded);
      setRecentAttempts(updatedRecent);
      writeJsonStorage(HISTORY_STORAGE_KEY, updatedRecent);
      setAttemptId(res.data.attemptId);
      setTaskState('queued');
      setTaskStageName(null);
      setTaskKindName(isSpoken ? 'speaking' : 'text');
      setFeedbackRecordingId(isSpoken ? recordingId : null);
      setFeedback([]);

      if (isScripted) {
        const submittedTurn = convCursor;
        const submittedRecId = recordingId;
        setTurnReviews(prev => ({
          ...prev,
          [submittedTurn]: {
            turnIndex: submittedTurn,
            attemptId: res.data.attemptId,
            recordingId: submittedRecId,
            state: 'queued',
            kind: 'speaking',
          },
        }));
        pollTurnReview(res.data.attemptId, submittedTurn, submittedRecId, stepMode, selected.successCriteria);
        if (!stepMode) {
          resetVoice();
          advanceAfterTurn(submittedTurn);
        }
      } else {
        setPending(false);
        setView('feedback');
        poll(res.data.attemptId, selected.successCriteria);
      }
    } else {
      setPending(false);
      if (res.response.type === 'opaqueredirect' || res.response.status === 401) {
        setError('登录已过期，请重新登录后继续（当前草稿和录音仍保留）。');
      } else {
        setError(res.data?.message ?? res.data?.error ?? 'submit_failed');
      }
    }
  }, [selected, taskIndex, response, recordingId, convCursor, account, poll, pollTurnReview, pending, stepMode, resetVoice, advanceAfterTurn, recentAttempts, stopAudio, role, phrasebook, readinessList, priorByTask, hasCustomInput, customCheck]);

  const openQuickPrep = (s: WorkplaceScenario) => {
    stopAudio();
    clearTurnPolls();
    if (pollRef.current) clearTimeout(pollRef.current);
    setSelected(s);
    const spIdx = s.tasks.findIndex(t => t.kind === 'spoken-turn');
    setTaskIndex(spIdx >= 0 ? spIdx : 0);
    setResponse('');
    setFirstDraft('');
    setFirstDraftFeedback('');
    resetVoice();
    setTurnReviews({});
    setRevealedTurns({});
    setMeetingFinished(false);
    setStepWaitingNext(null);
    setError('');
    setStateNotice('');
    setView('quickprep');
    syncUrl(role, level, s.id);
  };

  const startTask = (i: number) => {
    stopAudio();
    const t = selected?.tasks[i];
    clearTurnPolls();
    if (pollRef.current) clearTimeout(pollRef.current);
    setTaskIndex(i);
    setResponse('');
    setFirstDraft('');
    setFirstDraftFeedback('');
    resetVoice();
    setTurnReviews({});
    setRevealedTurns({});
    setMeetingFinished(false);
    setStepWaitingNext(null);
    setError('');
    setStateNotice('');
    setConvCursor(t?.kind === 'conversation' ? Math.max(0, t.turns.findIndex(x => x.kind === 'learner'))
      : t?.kind === 'meeting' ? Math.max(0, t.turns.findIndex(x => x.kind === 'act')) : 0);
    setView('practice');
  };

  const openScenario = (s: WorkplaceScenario) => {
    stopAudio();
    clearTurnPolls();
    if (pollRef.current) clearTimeout(pollRef.current);
    setSelected(s);
    const wi = s.tasks.findIndex(t => t.kind === 'written-artifact');
    setTaskIndex(wi >= 0 ? wi : 0);
    setResponse('');
    setFirstDraft('');
    setFirstDraftFeedback('');
    resetVoice();
    setTurnReviews({});
    setRevealedTurns({});
    setMeetingFinished(false);
    setStepWaitingNext(null);
    setStateNotice('');
    setView('scenario');
    syncUrl(role, level, s.id);
  };

  const goTopView = (nextView: 'map' | 'phrasebook' | 'progress') => {
    stopAudio();
    if (pollRef.current) clearTimeout(pollRef.current);
    setView(nextView);
    syncUrl(role, level, null);
  };

  const openRecentFeedback = (item: RecentAttempt) => {
    stopAudio();
    const sc = scenarios.find(s => s.id === item.scenarioId);
    if (!sc) return;
    setSelected(sc);
    setTaskIndex(Math.min(item.taskIndex, sc.tasks.length - 1));
    setActivePrior(null);
    setStateNotice('');
    if (item.attemptId) {
      setTurnReviews({});
      setAttemptId(item.attemptId);
      setFeedback([]);
      setTaskState('queued');
      setTaskStageName(null);
      setFeedbackRecordingId(null);
      setView('feedback');
      syncUrl(role, level, sc.id);
      void poll(item.attemptId, sc.successCriteria);
    } else {
      openScenario(sc);
    }
  };

  // Start a v2 revision or re-record while banking current feedback for before/after compare (B2 + B3).
  const startRetryWithCompare = () => {
    if (!selected) return;
    const taskKey = `${selected.id}:${taskIndex}`;
    const currentFb = feedback[0]?.feedback;
    if (currentFb) {
      const parsed = parseWorkplaceFeedback(currentFb, selected.successCriteria);
      setPriorByTask(prev => ({
        ...prev,
        [taskKey]: { feedback: currentFb, quote: parsed.quote || response },
      }));
    }
    const t = selected.tasks[taskIndex];
    if (t?.kind === 'written-artifact') {
      if (!firstDraft && response.trim()) setFirstDraft(response);
      if (currentFb) setFirstDraftFeedback(currentFb);
      setView('practice');
    } else if (t?.kind === 'spoken-turn') {
      resetVoice();
      setView('practice');
    } else if (t?.kind === 'clarify-mcq') {
      setResponse('');
      setView('practice');
    } else {
      startTask(taskIndex);
    }
  };

  const progressSummary = useMemo(
    () => summarizeWorkplaceProgress({ recentAttempts, phrasebook, readiness: readinessList }),
    [recentAttempts, phrasebook, readinessList],
  );

  if (!loaded) return <div className="wp"><p className="sub">加载中…</p></div>;
  if (locked) return (
    <div className="wp"><div className="lock">
      <h1>职场英语轨道</h1>
      <p className="sub">面向研发、项目、产品与测试团队 · day-to-day communication</p>
      <p>🔒 此轨道尚未对当前账号开通（workplace entitlement）。请联系管理员开通后使用。</p>
      <p><a className="toplink" href="/">← 返回 IELTS 备考</a></p>
    </div></div>
  );

  const task: WorkplaceTask | undefined = selected?.tasks[taskIndex];
  const visible = scenarios.filter(s => (role === 'all' || s.roleLens === role) && (level === 'all' || s.level === level));
  const practicedSet = new Set(recentAttempts.map(r => r.scenarioId));
  const savedPhraseIds = new Set(phrasebook.map(p => p.id));
  const latestAttempt = recentAttempts[0];
  const latestScenario = latestAttempt ? scenarios.find(s => s.id === latestAttempt.scenarioId) : undefined;
  const sortedTurnReviews = Object.values(turnReviews).sort((a, b) => a.turnIndex - b.turnIndex);
  const readyTurnCount = sortedTurnReviews.filter(r => Boolean(r.feedback)).length;
  const totalScriptedTurns = countScriptedLearnerTurns(task);
  const activeAttemptId = attemptId || sortedTurnReviews[sortedTurnReviews.length - 1]?.attemptId || '';
  const activeReadiness = readinessList.find(r => r.attemptId === activeAttemptId);
  const activeAsrFlag = asrFlags.find(f => f.attemptId === activeAttemptId);

  const showTopCriteriaFallback =
    selected && selected.successCriteria.length > 0 && (
      (feedback.length === 0 && sortedTurnReviews.length === 0)
      || (feedback.length > 0 && !parseWorkplaceFeedback(feedback[0].feedback, selected.successCriteria).structured)
    );

  const isTopHub = view === 'map' || view === 'phrasebook' || view === 'progress';
  const pinnedWeeklyIds = new Set(weeklyAssignments.map(a => a.scenarioId));
  const weeklyDoneCount = weeklyAssignments.filter(a => practicedSet.has(a.scenarioId)).length;

  const buildQuickCheatText = (s: WorkplaceScenario) => {
    const lines: string[] = [
      `【明天上会小抄 · ${SURFACE_ZH[s.surface] ?? s.surface}（${ROLE_ZH[s.roleLens] ?? s.roleLens}）】`,
    ];
    if (customCheck?.ok) {
      lines.push(`▸ 会议主题：${customCheck.value.topic}`);
      lines.push(`▸ 达成目标：${customCheck.value.goal}`);
      if (customCheck.value.riskOrAsk) lines.push(`▸ 风险 / 请求：${customCheck.value.riskOrAsk}`);
    }
    lines.push('▸ 核心上会 3 句：');
    s.phraseBank.slice(0, 3).forEach(([en, zh], i) => lines.push(`  ${i + 1}. ${en}  (${zh})`));
    if (s.registerLadders[0]?.diplomatic) {
      lines.push(`▸ Diplomatic 推荐句：${s.registerLadders[0].diplomatic}`);
    }
    lines.push('▸ 自检成功标准：');
    s.successCriteria.forEach(c => lines.push(`  - ${c}`));
    return lines.join('\n');
  };

  const renderCustomContextDrawer = () => (
    <details className="custom-ctx">
      <summary>
        <span>✏️ 贴入我明天会议的脱敏要点（可选定制排练）</span>
        <span className="mode-badge">学习者自填脱敏背景 · 不改变官方任务标准</span>
        {customCheck?.ok && <span className="done-pill">✓ 已启用定制背景</span>}
      </summary>
      <div className="custom-ctx-body">
        <p className="sl-hint">🔒 隐私保护：仅填写脱敏后的议题、目标与约束，请勿输入邮箱、真名、内部链接、IP 或密钥；系统会在本地与服务端双重拦截。</p>
        <label className="ctx-field">
          <span>会议主题 / 讨论事项（脱敏）</span>
          <input
            type="text"
            aria-label="自定义会议主题"
            value={customTopic}
            onChange={e => setCustomTopic(e.target.value)}
            placeholder="例如：Checkout migration cutover with DBA and QA"
            maxLength={180}
          />
        </label>
        <label className="ctx-field">
          <span>明天最想达成的目标</span>
          <input
            type="text"
            aria-label="自定义会议目标"
            value={customGoal}
            onChange={e => setCustomGoal(e.target.value)}
            placeholder="例如：Lock off-peak window and confirm rollback owner"
            maxLength={180}
          />
        </label>
        <label className="ctx-field">
          <span>最大风险或需要对方的具体支持（选填）</span>
          <input
            type="text"
            aria-label="自定义风险或请求"
            value={customRisk}
            onChange={e => setCustomRisk(e.target.value)}
            placeholder="例如：2-min table lock; need DBA sign-off by Tue 4pm"
            maxLength={180}
          />
        </label>
        {customCheck && !customCheck.ok && (
          <p className="ctx-warn" role="alert">⚠ {customCheck.message}</p>
        )}
        {customCheck?.ok && (
          <p className="ctx-ok" role="status">✓ 脱敏校验通过：提交时将作为不可信背景上下文提供给教练理解业务名词，但仍严格按官方任务成功标准逐条评判。</p>
        )}
        {hasCustomInput && (
          <div>
            <button type="button" className="icon-btn" onClick={clearCustomContext}>清空自定义背景</button>
          </div>
        )}
      </div>
    </details>
  );

  return (
    <div className="wp">
      <p className="crumb"><a href="/">IELTS 备考</a> › <a onClick={() => goTopView('map')}>职场英语</a>{selected && !isTopHub && <> › <span>{SURFACE_ZH[selected.surface] ?? selected.surface}</span></>}</p>

      {isTopHub && <>
        <div className="hub-head">
          <div>
            <h1>职场英语 · 日常沟通排练</h1>
            <p className="sub">面向研发、项目、产品与测试团队 · 练「明天就要用的那句话」· 切换角色 · 按发生频率排序</p>
          </div>
          <div className="hub-tabs" role="tablist" aria-label="职场模块切换">
            <button role="tab" aria-selected={view === 'map'} className={`htab${view === 'map' ? ' on' : ''}`} onClick={() => goTopView('map')}>场景地图</button>
            <button role="tab" aria-selected={view === 'phrasebook'} className={`htab${view === 'phrasebook' ? ' on' : ''}`} onClick={() => goTopView('phrasebook')}>📌 上会句库（{phrasebook.length}）</button>
            <button role="tab" aria-selected={view === 'progress'} className={`htab${view === 'progress' ? ' on' : ''}`} onClick={() => goTopView('progress')}>📊 历史与进度（{recentAttempts.length}）</button>
          </div>
        </div>
      </>}

      {view === 'map' && <>
        {latestScenario && latestAttempt && (
          <div className="resume-bar" role="region" aria-label="继续上次排练">
            <div>
              <span className="resume-tag">继续上次排练</span>
              <b>{SURFACE_ZH[latestScenario.surface] ?? latestScenario.surface}</b>
              <span className="resume-meta"> · {ROLE_ZH[latestScenario.roleLens] ?? latestScenario.roleLens}</span>
            </div>
            <div className="resume-actions">
              {latestAttempt.attemptId && (
                <button className="btn ghost sm" onClick={() => openRecentFeedback(latestAttempt)}>查看上次反馈</button>
              )}
              <button className="btn sm" onClick={() => openScenario(latestScenario)}>继续排练 →</button>
            </div>
          </div>
        )}

        {scenarios.length > 0 && (
          <div className="weekly-bar" role="region" aria-label="本周排练包">
            <div className="weekly-head">
              <div className="weekly-title">
                <span className="resume-tag">📅 本周排练包 · {weekKey}</span>
                {weeklyAssignments.length > 0 && (
                  <span className="resume-meta">已完成 {weeklyDoneCount}/{weeklyAssignments.length} 场</span>
                )}
              </div>
              <button
                type="button"
                className="btn ghost sm"
                disabled={weeklyBusy}
                onClick={() => void generateWeeklyPack()}
              >
                {weeklyBusy ? '生成中…' : '📅 一键生成本周 3 场排练（入门→进阶→高阶）'}
              </button>
            </div>
            {weeklyNotice && <p className="sl-hint" role="status">{weeklyNotice}</p>}
            {weeklyAssignments.length === 0 ? (
              <p className="sl-hint">点击右侧按钮按你当前岗位自动挑选本周 3 场进阶排练，或在任意场景页点「+ 加入本周排练包」。</p>
            ) : (
              <div className="weekly-grid">
                {weeklyAssignments.map(a => {
                  const sc = scenarios.find(s => s.id === a.scenarioId);
                  const done = practicedSet.has(a.scenarioId);
                  return (
                    <div className="wcard" key={`${a.weekKey}:${a.scenarioId}`}>
                      <div className="wcard-top">
                        <b>{sc ? (SURFACE_ZH[sc.surface] ?? sc.surface) : a.scenarioId}</b>
                        {done ? <span className="done-pill">✓ 已练过</span> : <span className="mode-badge">待排练</span>}
                      </div>
                      {sc && (
                        <span className="resume-meta">
                          {ROLE_ZH[sc.roleLens] ?? sc.roleLens}
                          {sc.level && <span className={`lv lv-${sc.level}`}>{LEVEL_ZH[sc.level] ?? sc.level}</span>}
                        </span>
                      )}
                      {sc && (
                        <div className="wcard-ops">
                          <button type="button" className="btn sm" onClick={() => openScenario(sc)}>去排练</button>
                          <button type="button" className="btn ghost sm" onClick={() => openQuickPrep(sc)}>⚡ 5 分钟磨枪</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="ladder" aria-label="口语学习阶梯">
          <span className="lad-step">① 学短语</span><span className="lad-arrow">→</span>
          <span className="lad-step">② 独白排练</span><span className="lad-arrow">→</span>
          <span className="lad-step">③ 会议实战</span>
          <span className="lad-note">问答强化是会议的问答子模式 · 写作是异步输出</span>
        </div>

        {role === 'all' && scenarios.length > 0 && (
          <div className="onboard" role="note">
            <span>💡 先选你的职场角色，首屏将只展示你的真实高频场景（下次自动记住）：</span>
          </div>
        )}

        <div className="roles" role="tablist" aria-label="角色切换">
          {ROLE_SWITCH.map(r => <button key={r.key} role="tab" aria-selected={role === r.key}
            className={`rchip${role === r.key ? ' on' : ''}`} onClick={() => setRole(r.key)}>{r.label}</button>)}
        </div>
        <div className="roles levels" role="tablist" aria-label="难度筛选">
          {LEVELS.map(l => <button key={l.key} role="tab" aria-selected={level === l.key}
            className={`rchip lchip${level === l.key ? ' on' : ''}`} onClick={() => setLevel(l.key)}>{l.label}</button>)}
        </div>
        {error && <p className="note" role="alert">{error}</p>}
        {scenarios.length === 0 && !error && <p className="note">内容库正在同步，请稍后重试。如果一直为空，请联系管理员。</p>}
        {scenarios.length > 0 && visible.length === 0 && <p className="note">当前角色 × 难度组合暂无已发布的场景包。切换其他角色、难度或「全部」查看。</p>}
        {TIERS.map(tier => {
          const items = sortTierScenarios(visible.filter(s => tier.surfaces.includes(s.surface)), tier.surfaces);
          if (!items.length) return null;
          return <div key={tier.label}>
            <div className="tier-h"><span className={`badge ${tier.cls}`}>{tier.label}</span></div>
            <div className="cards">
              {items.map(s => <button key={s.id + s.version} className="scard" onClick={() => openScenario(s)}>
                <div className="scard-top">
                  <span className="t">{SURFACE_ZH[s.surface] ?? s.surface}</span>
                  {practicedSet.has(s.id) && <span className="done-pill">已练过</span>}
                </div>
                <span className="d">{ROLE_ZH[s.roleLens] ?? s.roleLens} · {s.tasks.length} 个任务{s.level && <span className={`lv lv-${s.level}`}>{LEVEL_ZH[s.level] ?? s.level}</span>}</span>
                <span className="modes">
                  {packStages(s).map(st => <span key={st} className={`mode-badge stage-${st}`}>
                    {st === 'learn' ? '① 学短语' : st === 'rehearse'
                      ? `② 练 · ${s.tasks.some(t => t.kind === 'conversation') ? '独白+问答' : '独白'}`
                      : `③ 用 · ${[s.tasks.some(t => t.kind === 'meeting') && '会议', s.tasks.some(t => t.kind === 'written-artifact') && '写作'].filter(Boolean).join('+')}`}
                  </span>)}
                </span>
              </button>)}
            </div>
          </div>;
        })}
      </>}

      {view === 'phrasebook' && (
        <div className="panel" role="region" aria-label="我的上会句库">
          <p className="label">📌 我的上会句库 · 明天开会前 1 分钟速览</p>
          {phrasebook.length === 0 ? (
            <p className="note">还没有收藏句式。在任意场景的「① 学 · 短语与语气」里点 ☆ 即可收藏到你的上会小抄。</p>
          ) : (
            <div className="pb-list">
              {phrasebook.map(p => {
                const sc = scenarios.find(s => s.id === p.scenarioId);
                return (
                  <div className="pb-row" key={p.id}>
                    <div className="pb-main">
                      <div className="pb-tags">
                        <span className="mode-badge stage-use">{SURFACE_ZH[p.surface] ?? p.surface}</span>
                        <span className="mode-badge">{ROLE_ZH[p.roleLens] ?? p.roleLens}</span>
                        {p.rung && <span className={`step ${p.rung === 'direct' ? 'd' : p.rung === 'softened' ? 's' : 'p'}`}>{p.rung}</span>}
                      </div>
                      <b lang="en">{p.en}</b>
                      {p.zh && <span className="pb-zh">{p.zh}</span>}
                    </div>
                    <div className="pb-actions">
                      <button type="button" className="icon-btn" onClick={() => void copyText(p.id, p.en)}>
                        {copiedKey === p.id ? '已复制 ✓' : '📋 复制'}
                      </button>
                      {sc && <button type="button" className="icon-btn" onClick={() => openScenario(sc)}>去排练</button>}
                      <button type="button" className="icon-btn danger" onClick={() => removePhraseById(p.id)}>移除</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {view === 'progress' && (
        <div className="prog-wrap" role="region" aria-label="职场排练历史与诚实进度">
          <div className="prog-kpis">
            <div className="panel prog-kpi"><span className="label">已提交排练</span><b>{progressSummary.totalAttempts}</b><small>可核对尝试次数</small></div>
            <div className="panel prog-kpi"><span className="label">覆盖协作面</span><b>{progressSummary.uniqueSurfaces}</b><small>已练工作场景种类</small></div>
            <div className="panel prog-kpi"><span className="label">收藏上会句</span><b>{progressSummary.phrasebookCount}</b><small>个人可复用句式</small></div>
            <div className="panel prog-kpi"><span className="label">自评敢上场</span><b>{progressSummary.readinessCount ? `${progressSummary.readyOrNotesCount}/${progressSummary.readinessCount}` : '—'}</b><small>主观信心自评（非分数）</small></div>
          </div>

          <div className="panel">
            <p className="label">按协作面汇总（诚实可观察统计 · 不映射 IELTS Band）</p>
            {progressSummary.bySurface.length === 0 ? (
              <p className="note">尚无职场排练记录。完成任意场景排练后，此处将按协作面汇总任务标准观察与你的主观就绪度。</p>
            ) : (
              <div className="prog-table">
                {progressSummary.bySurface.map(row => (
                  <div className="prog-row" key={row.surface}>
                    <div>
                      <b>{SURFACE_ZH[row.surface] ?? row.surface}</b>
                      <span className="resume-meta"> · {row.attempts} 次排练</span>
                    </div>
                    <div className="prog-badges">
                      {(row.observed + row.partial + row.unobserved) > 0 && (
                        <span className="mode-badge">✓ {row.observed} · ◐ {row.partial} · ○ {row.unobserved}</span>
                      )}
                      {row.latestReadiness && (
                        <span className={`ready-pill ${READINESS_META[row.latestReadiness].cls}`}>
                          自评：{READINESS_META[row.latestReadiness].short}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <p className="label">最近排练档案（点击回看证据与录音）</p>
            {recentAttempts.length === 0 ? (
              <p className="note">暂无历史排练记录。</p>
            ) : (
              <div className="prog-table">
                {recentAttempts.map((item, idx) => {
                  const sc = scenarios.find(s => s.id === item.scenarioId);
                  const rEntry = item.attemptId ? readinessList.find(r => r.attemptId === item.attemptId) : undefined;
                  return (
                    <div className="prog-row" key={item.attemptId || `${item.scenarioId}-${idx}`}>
                      <div>
                        <b>{SURFACE_ZH[item.surface || sc?.surface || item.scenarioId] ?? item.scenarioId}</b>
                        <span className="resume-meta"> · {ROLE_ZH[item.roleLens || sc?.roleLens || ''] ?? ''} · {item.at.slice(0, 10)}</span>
                      </div>
                      <div className="prog-badges">
                        {rEntry && <span className={`ready-pill ${READINESS_META[rEntry.level].cls}`}>{READINESS_META[rEntry.level].short}</span>}
                        {sc && (
                          <button type="button" className="btn ghost sm" onClick={() => openRecentFeedback(item)}>
                            {item.attemptId ? '查看反馈' : '进入场景'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {view === 'scenario' && selected && <>
        <div className="sc-head">
          <div>
            <h1>{SURFACE_ZH[selected.surface] ?? selected.surface}</h1>
            <p className="sub">{ROLE_ZH[selected.roleLens]}{selected.level && <> · <span className={`lv lv-${selected.level}`}>{LEVEL_ZH[selected.level] ?? selected.level}</span></>} · {selected.tasks.length} 项练习任务</p>
          </div>
          <div className="sc-quick-ops">
            <button type="button" className="btn sm" onClick={() => openQuickPrep(selected)}>⚡ 5 分钟临阵磨枪</button>
            <button
              type="button"
              className="btn ghost sm"
              disabled={weeklyBusy || pinnedWeeklyIds.has(selected.id)}
              onClick={() => void pinScenarioToWeek(selected)}
            >
              {pinnedWeeklyIds.has(selected.id) ? '✓ 已在本周排练包' : '+ 加入本周排练包'}
            </button>
          </div>
        </div>
        {weeklyNotice && <p className="sl-hint" role="status">{weeklyNotice}</p>}
        <div className="panel">
          <p className="label">情境简报</p>
          <div className="situation"><div>{selected.situation.zh}</div><div className="en">{selected.situation.en}</div></div>
        </div>
        <div className="panel">
          <p className="label">任务成功标准（非 band）</p>
          <ul className="criteria">{selected.successCriteria.map((c, i) => <li key={i}><span className="box">·</span>{c}</li>)}</ul>
        </div>
        {STAGES.map(st => {
          const entries = selected.tasks.map((t, i) => ({ t, i })).filter(x => taskStage(x.t) === st.key);
          if (st.key !== 'learn' && entries.length === 0) return null;
          return <div className="stage" key={st.key}>
            <div className="stage-h"><span className={`stage-no stage-${st.key}`}>{st.no}</span><b>{st.title}</b><span className="stage-desc">{st.desc}</span></div>
            {st.key === 'learn' && <>
              <div className="panel">
                <p className="label">目标短语库（可试听、复制或收藏到上会句库）</p>
                {selected.phraseBank.map(([en, zh], i) => {
                  const ttsK = `item:${selected.id}:${selected.version}:phrase:${i}:`;
                  const pk = phraseKey(selected.id, en);
                  const saved = savedPhraseIds.has(pk);
                  return (
                    <div className="phrase phrase-interactive" key={i}>
                      <div className="phrase-txt"><b lang="en">{en}</b><span>{zh}</span></div>
                      <div className="phrase-ops">
                        <button type="button" className="tts-btn" aria-label={`朗读短语 ${en}`} aria-pressed={playingKey === ttsK}
                          disabled={ttsLoadingKey === ttsK} onClick={() => void playItemTts('phrase', i)}>
                          {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                        </button>
                        <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                          aria-label={saved ? `取消收藏 ${en}` : `收藏短语 ${en}`}
                          onClick={() => togglePhraseSave(en, zh)}>
                          {saved ? '★ 已藏' : '☆ 收藏'}
                        </button>
                        <button type="button" className="icon-btn" onClick={() => void copyText(pk, en)}>
                          {copiedKey === pk ? '已复制' : '📋'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {selected.collocations.length > 0 && <div className="panel">
                <p className="label">常用搭配</p>
                {selected.collocations.map(([en, zh], i) => {
                  const ttsK = `item:${selected.id}:${selected.version}:collocation:${i}:`;
                  const pk = phraseKey(selected.id, en);
                  const saved = savedPhraseIds.has(pk);
                  return (
                    <div className="phrase phrase-interactive" key={i}>
                      <div className="phrase-txt"><b lang="en">{en}</b><span>{zh}</span></div>
                      <div className="phrase-ops">
                        <button type="button" className="tts-btn" aria-label={`朗读搭配 ${en}`} aria-pressed={playingKey === ttsK}
                          disabled={ttsLoadingKey === ttsK} onClick={() => void playItemTts('collocation', i)}>
                          {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                        </button>
                        <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                          onClick={() => togglePhraseSave(en, zh)}>
                          {saved ? '★ 已藏' : '☆ 收藏'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>}
              {selected.registerLadders.length > 0 && <div className="panel">
                <p className="label">Register 阶梯 · 语气三档（试听对比不同委婉度）</p>
                {selected.registerLadders.map((l, i) => <div key={i}>
                  {(['direct', 'softened', 'diplomatic'] as const).map(rung => {
                    const textVal = l[rung];
                    const ttsK = `item:${selected.id}:${selected.version}:register:${i}:${rung}`;
                    const pk = phraseKey(selected.id, textVal, rung);
                    const saved = savedPhraseIds.has(pk);
                    const cls = rung === 'direct' ? 'd' : rung === 'softened' ? 's' : 'p';
                    return (
                      <div className="rung rung-interactive" key={rung}>
                        <span className={`step ${cls}`}>{rung}</span>
                        <span className="txt" lang="en">{textVal}</span>
                        <div className="phrase-ops">
                          <button type="button" className="tts-btn" aria-label={`朗读 ${rung} 语气`} aria-pressed={playingKey === ttsK}
                            disabled={ttsLoadingKey === ttsK} onClick={() => void playItemTts('register', i, rung)}>
                            {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                          </button>
                          <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                            onClick={() => togglePhraseSave(textVal, `${SURFACE_ZH[selected.surface] ?? selected.surface} · ${rung}`, rung)}>
                            {saved ? '★' : '☆'}
                          </button>
                          <button type="button" className="icon-btn" onClick={() => void copyText(pk, textVal)}>
                            {copiedKey === pk ? '✓' : '📋'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>)}
              </div>}
            </>}
            {entries.length > 0 && <div className="panel">
              <p className="label">{st.key === 'learn' ? '理解自测' : st.key === 'rehearse' ? '排练任务' : '实战任务'}</p>
              <div className="btnrow">
                {entries.map(({ t, i }) => t.kind === 'written-artifact'
                  ? <button key={i} className="btn" onClick={() => startTask(i)}>✍️ 异步写作 · {t.genre}</button>
                  : t.kind === 'spoken-turn'
                    ? <button key={i} className="btn" onClick={() => startTask(i)}>🎙 独白排练（{t.timeLimitSec}s）</button>
                    : t.kind === 'conversation'
                      ? <button key={i} className="btn" onClick={() => startTask(i)}>🎭 问答强化 · {t.title}（会议子模式）</button>
                      : t.kind === 'meeting'
                        ? <button key={i} className="btn" onClick={() => startTask(i)}>🏛 会议模拟 · {t.title}</button>
                        : <button key={i} className="btn ghost" onClick={() => startTask(i)}>📖 理解自测 · 澄清判断</button>)}
              </div>
            </div>}
          </div>;
        })}
      </>}

      {view === 'quickprep' && selected && (() => {
        const spTask = selected.tasks[taskIndex];
        const spokenLimit = spTask?.kind === 'spoken-turn' ? spTask.timeLimitSec : 45;
        const spokenBrief = spTask?.kind === 'spoken-turn' ? spTask.brief : selected.situation.en;
        const cheatText = buildQuickCheatText(selected);
        const cheatKey = `qp-cheat:${selected.id}`;
        const customBlocked = Boolean(hasCustomInput && customCheck && !customCheck.ok);
        return <>
          <div className="sc-head">
            <div>
              <h1>⚡ 5 分钟临阵磨枪 · {SURFACE_ZH[selected.surface] ?? selected.surface}</h1>
              <p className="sub">{ROLE_ZH[selected.roleLens]} · 上会前快速过 3 句、录 1 遍核心发言、带走可复制小抄</p>
            </div>
            <div className="sc-quick-ops">
              <button type="button" className="btn ghost sm" onClick={() => setView('scenario')}>切换完整练习</button>
              <button type="button" className="btn ghost sm" onClick={() => goTopView('map')}>返回场景地图</button>
            </div>
          </div>

          <div className="panel" role="region" aria-label="步骤一：核心三句与委婉表达">
            <p className="label">Step 1 · 1 分钟听顺核心 3 句 + Diplomatic 句式</p>
            {selected.phraseBank.slice(0, 3).map(([en, zh], i) => {
              const ttsK = `item:${selected.id}:${selected.version}:phrase:${i}:`;
              const pk = phraseKey(selected.id, en);
              const saved = savedPhraseIds.has(pk);
              return (
                <div className="phrase phrase-interactive" key={i}>
                  <div className="phrase-txt"><b lang="en">{en}</b><span>{zh}</span></div>
                  <div className="phrase-ops">
                    <button type="button" className="tts-btn" aria-label={`朗读短语 ${en}`} aria-pressed={playingKey === ttsK}
                      disabled={ttsLoadingKey === ttsK} onClick={() => void playItemTts('phrase', i)}>
                      {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                    </button>
                    <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                      onClick={() => togglePhraseSave(en, zh)}>
                      {saved ? '★ 已藏' : '☆ 收藏'}
                    </button>
                    <button type="button" className="icon-btn" onClick={() => void copyText(pk, en)}>
                      {copiedKey === pk ? '已复制' : '📋'}
                    </button>
                  </div>
                </div>
              );
            })}
            {selected.registerLadders[0]?.diplomatic && (() => {
              const dip = selected.registerLadders[0].diplomatic;
              const ttsK = `item:${selected.id}:${selected.version}:register:0:diplomatic`;
              const pk = phraseKey(selected.id, dip, 'diplomatic');
              return (
                <div className="rung rung-interactive">
                  <span className="step p">diplomatic</span>
                  <span className="txt" lang="en">{dip}</span>
                  <div className="phrase-ops">
                    <button type="button" className="tts-btn" aria-label="朗读 diplomatic 语气" aria-pressed={playingKey === ttsK}
                      disabled={ttsLoadingKey === ttsK} onClick={() => void playItemTts('register', 0, 'diplomatic')}>
                      {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                    </button>
                    <button type="button" className="icon-btn" onClick={() => void copyText(pk, dip)}>
                      {copiedKey === pk ? '✓' : '📋'}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {renderCustomContextDrawer()}

          {spTask?.kind === 'spoken-turn' && (
            <div className="panel" role="region" aria-label="步骤二：2 分钟热身开口">
              <p className="label">Step 2 · 2 分钟热身开口（直连 grounded 语音评审 · 限时 {spokenLimit} 秒）</p>
              <div className="template"><b>任务：</b>{spokenBrief}</div>
              <SessionRecorder limit={spokenLimit} clip={take} disabled={busy || uploading || pending}
                heading="录一遍上会核心发言" stopRequestRef={stopRequestRef}
                onClip={blob => { setTake(blob); uploadTake(blob); }}
                onActive={setMicMode}
                onDiscard={() => { setTake(null); setRecordingId(''); setUploadError(''); }} />
              {uploading && <p className="note">录音上传中…</p>}
              {uploadError && <p className="note">上传失败：{uploadError}
                <button className="btn ghost" onClick={() => take && uploadTake(take)}>重试上传</button></p>}
              {recordingId && !uploading && <p className="note">录音已就绪 ✓</p>}
              {reviewStatusLine && spTask?.kind === 'spoken-turn' && <p className="wait-sub" role="status">{reviewStatusLine}</p>}
              {error && <p className="note">错误：{error}</p>}
              <div className="btnrow">
                <button className="btn"
                  disabled={busy || pending || uploading || micMode === 'recording' || !recordingId || customBlocked}
                  onClick={submit}>{busy ? '提交中…' : '提交热身录音并获取反馈 →'}</button>
              </div>
            </div>
          )}

          <div className="panel" role="region" aria-label="步骤三：明天上会小抄卡">
            <div className="weekly-head">
              <p className="label" style={{ margin: 0 }}>Step 3 · 明天上会小抄卡（一键复制贴到会议笔记）</p>
              <button type="button" className="btn sm" onClick={() => void copyText(cheatKey, cheatText)}>
                {copiedKey === cheatKey ? '已复制小抄 ✓' : '📋 复制上会小抄'}
              </button>
            </div>
            <pre className="qp-card" aria-label="上会小抄内容">{cheatText}</pre>
          </div>
        </>;
      })()}

      {view === 'practice' && selected && task && <>
        <h1>练习 · {SURFACE_ZH[selected.surface]}</h1>
        <p className="sub">{task.kind === 'spoken-turn'
          ? '② 练 · 独白排练 → grounded 语音评审（T1 prosody + T3 self-listen · 无发音分数）'
          : task.kind === 'meeting' || task.kind === 'conversation'
            ? '剧本模拟 · 录音提交后后台评审，连贯推进整场会议（无 band · 无虚假同事反应）'
            : task.kind === 'clarify-mcq'
              ? '① 学 · 理解自测 · 选出判断，教练对照正确答案讲解'
              : '③ 用 · 职场异步写作工作台 · 支持首稿→二稿词级对照修订'}</p>

        {task.kind !== 'clarify-mcq' && (
          <>
            <details className="cheatsheet">
              <summary>📋 展开本场小抄（目标短语 · 语气三档 · 成功标准）</summary>
              <div className="cheatsheet-body">
                <div className="cs-col">
                  <p className="label">目标短语</p>
                  {selected.phraseBank.map(([en, zh], i) => (
                    <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>
                  ))}
                </div>
                {selected.registerLadders.length > 0 && (
                  <div className="cs-col">
                    <p className="label">语气三档（direct → softened → diplomatic）</p>
                    {selected.registerLadders.map((l, i) => (
                      <div key={i}>
                        <div className="rung"><span className="step d">direct</span><span className="txt">{l.direct}</span></div>
                        <div className="rung"><span className="step s">softened</span><span className="txt">{l.softened}</span></div>
                        <div className="rung"><span className="step p">diplomatic</span><span className="txt">{l.diplomatic}</span></div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="cs-col">
                  <p className="label">任务成功标准</p>
                  <ul className="criteria">{selected.successCriteria.map((c, i) => <li key={i}><span className="box">·</span>{c}</li>)}</ul>
                </div>
              </div>
            </details>
            {renderCustomContextDrawer()}
          </>
        )}

        <div className="panel">
          {task.kind === 'clarify-mcq' && <>
            <p className="label">理解自测 · 澄清判断</p>
            <div className="template"><b>情境：</b>{task.prompt}</div>
            <div className="mcq" role="radiogroup" aria-label="选择最合适的判断">
              {task.choices.map((c, i) => <button key={i} role="radio" aria-checked={response === String(i)}
                className={`mcq-opt${response === String(i) ? ' on' : ''}`} onClick={() => setResponse(String(i))}>
                <span className="mcq-letter">{'ABC'[i]}</span><span>{c}</span>
              </button>)}
            </div>
          </>}

          {task.kind === 'written-artifact' && (
            <WorkplaceWritingStudio
              genre={task.genre}
              brief={task.brief}
              wordRange={task.wordRange}
              structureHints={task.structureHints}
              value={response}
              onChange={setResponse}
              firstDraft={firstDraft}
              previousFeedback={firstDraftFeedback}
            />
          )}

          {(task.kind === 'spoken-turn' || task.kind === 'conversation' || task.kind === 'meeting') && (() => {
            const scripted = task.kind === 'conversation' || task.kind === 'meeting';
            const turn = scripted ? task.turns[convCursor] : null;
            const learner = !meetingFinished && turn && ((task.kind === 'conversation' && turn.kind === 'learner') || (task.kind === 'meeting' && turn.kind === 'act')) ? turn : null;
            const limit = learner ? learner.timeLimitSec : task.kind === 'spoken-turn' ? task.timeLimitSec : 30;
            const brief = learner ? learner.brief : task.kind === 'spoken-turn' ? task.brief : '';
            const moveZh: Record<string, string> = { open: '主持开场', update: '角色更新', question: '提问', answer: '回答', transition: '过渡', close: '收尾' };
            const actZh: Record<string, string> = { update: '你的更新', answer: '回答提问', ask: '你的提问' };
            const roleLabel = (key: string) => task.kind === 'meeting' ? (task.roles.find(r => r.key === key)?.label ?? key) : key;
            const visibleLimit = meetingFinished && scripted ? task.turns.length : convCursor + 1;
            const stepReview = stepWaitingNext !== null ? turnReviews[stepWaitingNext] : undefined;

            return <>
              {scripted && (
                <div className="meet-bar">
                  <p className="label">
                    {task.kind === 'meeting' ? `🏛 ${task.title} · 真实会议模拟` : `🎭 问答强化 · ${task.title} · 会议模拟子模式`}
                  </p>
                  <label className="pace-toggle">
                    <input type="checkbox" checked={stepMode} disabled={pending || sortedTurnReviews.length > 0}
                      onChange={e => setStepMode(e.target.checked)} />
                    <span>逐轮等反馈模式（默认连贯不中断）</span>
                  </label>
                </div>
              )}

              {task.kind === 'meeting' && (
                <div className="listen-bar" role="toolbar" aria-label="会议听力与播放控制">
                  <button type="button" className="btn sm" onClick={() => void toggleAutoPlayMeeting()}>
                    {autoPlaying ? '⏸ 停止连播' : '▶ 自动连播到我发言'}
                  </button>
                  <div className="seg-group" role="group" aria-label="字幕模式">
                    {([['blind', '盲听'], ['en', '仅英文'], ['both', '中英对照']] as const).map(([mode, lbl]) => (
                      <button key={mode} type="button" aria-pressed={subtitleMode === mode}
                        className={`seg-btn${subtitleMode === mode ? ' on' : ''}`}
                        onClick={() => setSubtitleMode(mode)}>{lbl}</button>
                    ))}
                  </div>
                  <div className="seg-group" role="group" aria-label="播放语速">
                    {PLAY_RATES.map(r => (
                      <button key={r} type="button" aria-pressed={playRate === r}
                        className={`seg-btn${playRate === r ? ' on' : ''}`}
                        onClick={() => { setPlayRate(r); if (audioRef.current) audioRef.current.playbackRate = r; }}>{r}×</button>
                    ))}
                  </div>
                </div>
              )}

              {task.kind === 'conversation' && <>
                <div className="note">ⓘ 会议问答的专项预演：对手台词为剧本模拟（非真实同事反应）；反馈只评估你自己的输出。</div>
                <div className="conv">
                  {task.turns.slice(0, visibleLimit).map((x, i) => x.kind === 'counterpart'
                    ? <div className="conv-bubble" key={i}>
                        <span className="conv-role"><span className="sim-badge">模拟</span>{task.roles.find(r => r.key === x.role)?.label ?? x.role}</span>
                        <span className="conv-en">{x.en}</span>
                        <span className="conv-zh">{x.zh}</span>
                      </div>
                    : (i < convCursor || meetingFinished || stepWaitingNext === i) && turnReviews[i]
                      ? <div className="conv-mine" key={i}>
                          🎙 你的回合 · {turnReviews[i].feedback ? '✓ 反馈已就绪' : turnReviews[i].error ? '⚠ 评审失败' : '⏳ 后台评审中…'}
                        </div>
                      : null)}
                </div>
              </>}

              {task.kind === 'meeting' && <>
                <div className="note">ⓘ {task.setting} · 参与者发言为剧本模拟（合成音色，非真人）；反馈只评估你自己的输出。</div>
                <div className="conv">
                  {task.turns.slice(0, visibleLimit).map((x, i) => {
                    if (x.kind === 'say') {
                      const sayKey = `say:${selected.id}:${selected.version}:${taskIndex}:${i}`;
                      const isPlaying = playingKey === sayKey;
                      const isLoading = ttsLoadingKey === sayKey;
                      const isRevealed = Boolean(revealedTurns[i]);
                      const showEn = subtitleMode !== 'blind' || isRevealed;
                      const showZh = subtitleMode === 'both' || isRevealed;
                      return (
                        <div className={`conv-bubble${x.move === 'question' ? ' q' : ''}${x.move === 'close' ? ' close' : ''}${isPlaying ? ' speaking' : ''}`}
                          key={i} role="group" aria-label={`${roleLabel(x.role)} ${moveZh[x.move]}`}>
                          <span className="conv-role">
                            <span className="sim-badge">模拟</span>{roleLabel(x.role)}<span className="move-tag">{moveZh[x.move]}</span>
                            {x.to && <> → {x.to === 'learner' ? '你' : roleLabel(x.to)}</>}
                            {subtitleMode !== 'both' && (
                              <button type="button" className="icon-btn" onClick={() => setRevealedTurns(prev => ({ ...prev, [i]: !prev[i] }))}>
                                {isRevealed ? '收起文本' : subtitleMode === 'blind' ? '看原文' : '译'}
                              </button>
                            )}
                            <button className="tts-btn" aria-pressed={isPlaying} aria-label={`播放 ${roleLabel(x.role)} 的发言`}
                              disabled={isLoading} onClick={() => void playSay(i)}>{isLoading ? '…' : isPlaying ? '⏸' : '▶'}</button>
                          </span>
                          {showEn ? <span className="conv-en">{x.en}</span> : <span className="conv-zh">🎧 盲听模式：点击右上 ▶ 收听语音，或点「看原文」查看台词。</span>}
                          {showZh && <span className="conv-zh">{x.zh}</span>}
                          {ttsErrorKey === sayKey && <span className="conv-zh">语音不可用，可展开文本阅读。</span>}
                        </div>
                      );
                    }
                    return (i < convCursor || meetingFinished || stepWaitingNext === i) && x.kind === 'act' && turnReviews[i]
                      ? <div className="conv-mine" key={i}>
                          🎙 {actZh[x.expect]} · {turnReviews[i].feedback ? '✓ 反馈已就绪' : turnReviews[i].error ? '⚠ 评审失败' : '⏳ 后台评审中…'}
                        </div>
                      : null;
                  })}
                </div>
              </>}

              {stepReview?.feedback && stepWaitingNext !== null && (
                <div className="step-inline">
                  <WorkplaceFeedbackCard
                    heading={`本回合即时反馈（回合 ${stepWaitingNext + 1}）`}
                    feedbackText={stepReview.feedback}
                    evidence={stepReview.evidence}
                    recordingId={stepReview.recordingId}
                    successCriteria={selected.successCriteria}
                  />
                  <div className="btnrow">
                    <button className="btn" onClick={() => advanceAfterTurn(stepWaitingNext)}>继续下一回合 →</button>
                  </div>
                </div>
              )}

              {meetingFinished ? (
                <div className="meet-done" role="status">
                  <p className="label">🏛 会议已完整收尾</p>
                  <p className="meet-done-copy">
                    已完成全部 {totalScriptedTurns} 个你的发言回合（当前 {readyTurnCount}/{totalScriptedTurns} 回合评审已就绪{readyTurnCount < totalScriptedTurns ? '，其余正在后台分析' : ''}）。
                  </p>
                  <div className="btnrow">
                    <button className="btn" onClick={() => setView('feedback')}>查看整场逐回合复盘 →</button>
                    <button className="btn ghost" onClick={() => startTask(taskIndex)}>🎭 再演一遍</button>
                  </div>
                </div>
              ) : stepWaitingNext === null && <>
                <p className="label">{task.kind === 'meeting' && learner?.kind === 'act'
                  ? `${actZh[learner.expect]} · 限时 ${limit} 秒`
                  : scripted ? `你的回合 · 限时 ${limit} 秒` : `独白排练 · 限时 ${limit} 秒`}</p>
                <div className="template"><b>任务：</b>{brief}{learner && <> · 焦点：{learner.focus.join(' / ')}</>}
                  {task.kind === 'meeting' && learner?.kind === 'act' && learner.to && <> · 对象：{learner.to === 'learner' ? '你' : roleLabel(learner.to)}</>}</div>
                <SessionRecorder limit={limit} clip={take} disabled={busy || uploading || pending}
                  heading="录下你的回合" stopRequestRef={stopRequestRef}
                  onClip={blob => { setTake(blob); uploadTake(blob); }}
                  onActive={setMicMode}
                  onDiscard={() => { setTake(null); setRecordingId(''); setUploadError(''); }} />
                {uploading && <p className="note">录音上传中…</p>}
                {uploadError && <p className="note">上传失败：{uploadError}
                  <button className="btn ghost" onClick={() => take && uploadTake(take)}>重试上传</button></p>}
                {recordingId && !uploading && !pending && <p className="note">录音已就绪 ✓</p>}
                {scripted && pending && <p className="note" role="status">{busy ? '正在提交录音…' : `🎧 ${stageStatusLabel(turnReviews[convCursor]?.state ?? 'queued', turnReviews[convCursor]?.stage, 'speaking')}`}</p>}
              </>}
            </>;
          })()}
          {reviewStatusLine && task.kind !== 'clarify-mcq' && <p className="wait-sub" role="status">{reviewStatusLine}</p>}
          {error && <p className="note">错误：{error}</p>}
          {!meetingFinished && stepWaitingNext === null && (
            <div className="btnrow">
              <button className="btn"
                disabled={busy || pending || uploading || micMode === 'recording' || Boolean(hasCustomInput && customCheck && !customCheck.ok) || (task.kind === 'written-artifact' || task.kind === 'clarify-mcq' ? !response.trim() : !recordingId)}
                onClick={submit}>{pending ? '评审中…' : busy ? '提交中…' : task.kind === 'clarify-mcq' ? '提交选择并获取讲解 →' : task.kind === 'written-artifact' ? (firstDraft ? '提交二稿并对比变化 →' : '提交并获取反馈 →') : (task.kind === 'meeting' || task.kind === 'conversation') && !stepMode ? '提交本回合并继续会议 →' : '提交录音并获取反馈 →'}</button>
              <button className="btn ghost" onClick={() => setView('scenario')}>返回场景</button>
            </div>
          )}
        </div>
      </>}

      {view === 'feedback' && <>
        <h1>反馈 · {selected ? SURFACE_ZH[selected.surface] : ''}</h1>
        <p className="sub">任务型三态观察 · 引用你的原文 · 无 band · 无虚假发音分数</p>
        {lastSubmittedCustom && (
          <div className="ctx-ok" role="note" style={{ marginBottom: 12 }}>
            ⓘ 本次排练附带了你自填的脱敏会议背景（学习者自填数据），教练仍严格按服务端官方任务成功标准逐条评判。
          </div>
        )}

        {sortedTurnReviews.length === 0 && feedback.length === 0 && (
          <div className="panel wait-panel" role="status">
            <p className="label">评审进度</p>
            <p className="wait-main">🎧 {stageStatusLabel(taskState || 'queued', taskStageName, taskKindName)}</p>
            {reviewStatusLine && <p className="wait-sub">{reviewStatusLine}</p>}
            <p className="wait-sub">反馈生成后将自动呈现；基于你的原话与任务成功标准逐条给出证据，不打假分。</p>
          </div>
        )}

        {showTopCriteriaFallback && selected && (
          <div className="panel">
            <p className="label">任务成功标准对照 · 教练逐条引用你的原文给出观察</p>
            <ul className="criteria">{selected.successCriteria.map((c, i) => <li key={i}><span className="box">·</span>{c}</li>)}</ul>
          </div>
        )}

        {sortedTurnReviews.length > 0 && <>
          <p className="label">会议 / 对话模拟 · 逐回合复盘（已就绪 {readyTurnCount}/{sortedTurnReviews.length} 回合）</p>
          {sortedTurnReviews.map((r, idx) => r.feedback ? (
            <WorkplaceFeedbackCard
              key={r.turnIndex}
              heading={`第 ${idx + 1} 次发言回合（剧本第 ${r.turnIndex + 1} 轮）`}
              feedbackText={r.feedback}
              evidence={r.evidence}
              recordingId={r.recordingId}
              successCriteria={selected?.successCriteria ?? []}
              onFlagAsr={note => saveAsrFlag(r.attemptId, note)}
              asrFlagSaved={asrFlags.find(f => f.attemptId === r.attemptId)?.note}
            />
          ) : (
            <div className="panel wait-panel" key={r.turnIndex} role="status">
              <p className="label">第 {idx + 1} 次发言回合（剧本第 {r.turnIndex + 1} 轮）</p>
              <p className="wait-main">{r.error ? `⚠ ${r.error}` : `🎧 ${stageStatusLabel(r.state, r.stage, r.kind)}`}</p>
            </div>
          ))}
        </>}

        {feedback.map(f => (
          <WorkplaceFeedbackCard
            key={f.id}
            feedbackText={f.feedback}
            evidence={f.evidence}
            recordingId={feedbackRecordingId}
            successCriteria={selected?.successCriteria ?? []}
            previousFeedbackText={activePrior?.feedback}
            previousQuote={activePrior?.quote}
            onFlagAsr={activeAttemptId ? note => saveAsrFlag(activeAttemptId, note) : undefined}
            asrFlagSaved={activeAsrFlag?.note}
          />
        ))}

        {(feedback.length > 0 || readyTurnCount > 0) && activeAttemptId && selected && (
          <div className="panel ready-card" role="region" aria-label="明天敢不敢用主观就绪度自评">
            <div className="ready-head">
              <b>明天真实工作里，这段表达你敢用吗？</b>
              <span className="mode-badge">主观信心自评 · 非客观能力评分</span>
            </div>
            <div className="ready-btns">
              {(['not_ready', 'with_notes', 'ready'] as const).map(lv => (
                <button
                  key={lv}
                  type="button"
                  aria-pressed={activeReadiness?.level === lv}
                  className={`rchip${activeReadiness?.level === lv ? ' on' : ''}`}
                  onClick={() => saveReadiness(activeAttemptId, lv)}
                >
                  {READINESS_META[lv].label}
                </button>
              ))}
            </div>
            {stateNotice && <p className="sl-hint" role="status">{stateNotice}</p>}
          </div>
        )}

        <div className="note">ⓘ 本反馈只断言可测量、可引用的内容，不映射 IELTS band，不声称「达到某级职场英语水平」。口语沿用 T1 prosody + T3 self-listen（T2 已退役）。</div>
        <div className="btnrow">
          {task?.kind === 'spoken-turn'
            ? <button className="btn ghost" onClick={startRetryWithCompare}>🎙 再录一版（带前后对照）</button>
            : task?.kind === 'conversation' || task?.kind === 'meeting'
              ? <button className="btn ghost" onClick={() => startTask(taskIndex)}>🎭 再演一遍</button>
              : task?.kind === 'clarify-mcq'
                ? <button className="btn ghost" onClick={() => { setResponse(''); setView('practice'); }}>📖 再测一次</button>
                : <button className="btn ghost" onClick={startRetryWithCompare}>✍️ 二稿改进（带词级 Diff）</button>}
          <button className="btn ghost" onClick={() => goTopView('progress')}>📊 查看历史与进度</button>
          <button className="btn ghost" onClick={() => goTopView('map')}>回到场景地图</button>
        </div>
      </>}
    </div>
  );
}

// V3 A4: the AuthGate runs before any progress/catalog request. The inner page
// only mounts when /api/session says ok, so a 401/403 reason never renders as
// an empty catalog or the entitlement lock card.
export default function Workplace() {
  return <AuthGate surface="workspace"><WorkplacePage /></AuthGate>;
}
