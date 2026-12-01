'use client';
// V2 workplace track — Phase A UX overhaul (docs/v2/UX-ENHANCEMENT-ROADMAP.md).
// Additive track alongside IELTS prep; serves Dev (FE/BE/FS/DevOps), Project
// Management, Product Management, and QA teams for day-to-day communication.
import { useCallback, useEffect, useRef, useState } from 'react';
import { requestJSON } from '../request-json';
import SessionRecorder, { type MicMode } from '../speaking-recorder';
import { uploadWorkplaceTake } from './recording-client';
import { fetchMeetingTts } from './tts-client';
import WorkplaceFeedbackCard from './feedback-card';
import { parseWorkplaceFeedback, sortTierScenarios, stageStatusLabel } from './feedback-view';
import type { WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import './workplace.css';

const TIERS: { label: string; cls: string; surfaces: string[] }[] = [
  { label: '每日高频', cls: 'daily', surfaces: ['standup', 'code-review', 'debug-help', 'async-message'] },
  { label: '高频', cls: 'freq', surfaces: ['requirement-clarify', 'triage', 'kickoff', 'test-case-review', 'weekly-sync', 'design-critique'] },
  { label: '次要 · 低频', cls: 'low', surfaces: ['demo', 'interview', 'postmortem', 'retro'] },
];
const SURFACE_ZH: Record<string, string> = {
  standup: '每日站会', 'code-review': 'Code Review 评论', 'debug-help': '求助 Debugging',
  'async-message': '异步消息', 'requirement-clarify': '需求澄清 / 评审', triage: 'Triage / 报 Bug',
  kickoff: '项目动员会', 'test-case-review': '用例评审', 'weekly-sync': '周会', retro: '总结会 / Retro',
  demo: 'Feature Demo', interview: '技术面试', postmortem: 'Incident Postmortem', 'design-critique': '设计评审',
};
const ROLE_ZH: Record<string, string> = {
  fullstack: '全栈工程师', architect: '架构师', qa: '测试工程', pm: '产品经理', designer: 'UI 设计师',
  frontend: '前端工程师', backend: '后端工程师', devops: 'DevOps 工程师',
  'project-manager': '项目经理', 'product-manager': '产品经理',
};
// Owner decision 2026-11-30 / 2026-12-01: seven directly switchable role lenses.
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
type RecentAttempt = {
  attemptId?: string;
  scenarioId: string;
  taskIndex: number;
  taskKind?: string;
  at: string;
};
type WorkplaceNamespace = {
  lastAttempt?: RecentAttempt;
  recentAttempts?: RecentAttempt[];
};
type View = 'map' | 'scenario' | 'practice' | 'feedback';

// Difficulty gradient (design review P1-B): foundation → working → advanced.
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
function readStoredRecent(): RecentAttempt[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(x => x && typeof x.scenarioId === 'string').slice(0, 12) : [];
  } catch { return []; }
}
function writeStoredRecent(items: RecentAttempt[]) {
  try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 12))); } catch { /* ignore */ }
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
  } catch { /* ignore in restricted environments */ }
}
function wordCount(text: string): number {
  return (text.trim().match(/\S+/g) ?? []).length;
}
function mergeRecent(existing: RecentAttempt[], next: RecentAttempt): RecentAttempt[] {
  const dedup = existing.filter(x => !(x.attemptId && next.attemptId && x.attemptId === next.attemptId));
  return [next, ...dedup].slice(0, 12);
}

// Spoken learning ladder (design review P0-B, 2026-11-30): 学短语 → 独白排练 →
// 会议实战. Tasks are organised by ladder stage instead of parallel mode buttons;
// conversation is repositioned as the meeting's Q&A drill sub-mode (问答强化),
// and written-artifact is the async output lane of the 用 stage.
type Stage = 'learn' | 'rehearse' | 'use';
const STAGES: { key: Stage; no: string; title: string; desc: string }[] = [
  { key: 'learn', no: '①', title: '学 · 短语与语气', desc: '先把目标短语和语气三档读熟，再做理解自测。' },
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

export default function Workplace() {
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
  const [busy, setBusy] = useState(false);
  const [attemptId, setAttemptId] = useState('');
  const [taskState, setTaskState] = useState('');
  const [taskStageName, setTaskStageName] = useState<string | null>(null);
  const [taskKindName, setTaskKindName] = useState<string | null>(null);
  const [feedbackRecordingId, setFeedbackRecordingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [recentAttempts, setRecentAttempts] = useState<RecentAttempt[]>([]);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnPollRefs = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  // Voice channel (spoken-turn / meeting / conversation): take → upload → recordingId.
  const [take, setTake] = useState<Blob | null>(null);
  const [recordingId, setRecordingId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [micMode, setMicMode] = useState<MicMode>('idle');
  const stopRequestRef = useRef<(() => void) | null>(null);

  // Meeting / conversation simulation state:
  // Default is non-blocking continuous flow (Phase A3) so the meeting advances
  // smoothly through say/close without a 15-30s freeze between turns.
  const [stepMode, setStepMode] = useState(false);
  const [convCursor, setConvCursor] = useState(0);
  const [meetingFinished, setMeetingFinished] = useState(false);
  const [turnReviews, setTurnReviews] = useState<Record<number, TurnReview>>({});
  const [pending, setPending] = useState(false);
  const [stepWaitingNext, setStepWaitingNext] = useState<number | null>(null);

  // TTS playback of scripted meeting turns (object URLs cached per turn).
  const ttsUrls = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ttsLoading, setTtsLoading] = useState<number | null>(null);
  const [ttsError, setTtsError] = useState<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  const clearTurnPolls = useCallback(() => {
    for (const timer of turnPollRefs.current.values()) clearTimeout(timer);
    turnPollRefs.current.clear();
  }, []);

  const setRole = useCallback((nextRole: string) => {
    setRoleState(nextRole);
    writeStoredRole(nextRole);
    syncUrl(nextRole, level, view === 'map' ? null : selected?.id);
  }, [level, view, selected]);

  const setLevel = useCallback((nextLevel: string) => {
    setLevelState(nextLevel);
    syncUrl(role, nextLevel, view === 'map' ? null : selected?.id);
  }, [role, view, selected]);

  const load = useCallback(async () => {
    setError('');
    const urlFilters = readUrlFilters();
    const initialRole = urlFilters.role ?? readStoredRole();
    const initialLevel = urlFilters.level ?? 'all';
    setRoleState(initialRole);
    setLevelState(initialLevel);

    const state = await requestJSON<{ account: string; revision: number; state?: { workplace?: WorkplaceNamespace } | null }>('/api/state');
    let serverRecent: RecentAttempt[] = [];
    if (state.response.ok) {
      setAccount(state.data.account);
      revision.current = state.data.revision ?? 0;
      const wp = state.data.state?.workplace;
      if (wp?.recentAttempts && Array.isArray(wp.recentAttempts)) serverRecent = wp.recentAttempts;
      else if (wp?.lastAttempt) serverRecent = [wp.lastAttempt];
    }
    const localRecent = readStoredRecent();
    const combinedRecent = [...serverRecent, ...localRecent].reduce<RecentAttempt[]>((acc, item) => {
      if (!item?.scenarioId) return acc;
      if (item.attemptId && acc.some(x => x.attemptId === item.attemptId)) return acc;
      if (!item.attemptId && acc.some(x => x.scenarioId === item.scenarioId && x.at === item.at)) return acc;
      return [...acc, item];
    }, []).slice(0, 12);
    setRecentAttempts(combinedRecent);

    const cat = await requestJSON<{ scenarios: WorkplaceScenario[]; error?: string }>('/api/workplace/catalog');
    if (cat.response.status === 403) { setLocked(true); setLoaded(true); return; }
    if (cat.response.ok) {
      // Published (id,version) rows are immutable; show the latest version per id.
      const byId = new Map<string, WorkplaceScenario>();
      for (const s of cat.data.scenarios ?? []) {
        const cur = byId.get(s.id);
        if (!cur || s.version.localeCompare(cur.version, undefined, { numeric: true }) > 0) byId.set(s.id, s);
      }
      const list = [...byId.values()];
      setScenarios(list);
      if (urlFilters.scenario) {
        const hit = list.find(s => s.id === urlFilters.scenario);
        if (hit) {
          setSelected(hit);
          const wi = hit.tasks.findIndex(t => t.kind === 'written-artifact');
          setTaskIndex(wi >= 0 ? wi : 0);
          setView('scenario');
        }
      }
    }
    else setError(cat.data?.error ?? 'catalog_load_failed');
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
      clearTurnPolls();
    };
  }, [load, clearTurnPolls]);

  const poll = useCallback(async (id: string) => {
    const res = await requestJSON<FeedbackApiResp>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
    if (res.response.ok) {
      setTaskState(res.data.state);
      setTaskStageName(res.data.stage ?? null);
      setTaskKindName(res.data.kind ?? null);
      if (res.data.recordingId) setFeedbackRecordingId(res.data.recordingId);
      if (res.data.feedback?.length) { setFeedback(res.data.feedback); setView('feedback'); return; }
      if (res.data.state === 'needs_attention' || res.data.state === 'failed') return;
    }
    pollRef.current = setTimeout(() => poll(id), 2500);
  }, []);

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

  const playSay = useCallback(async (i: number) => {
    if (!selected) return;
    if (audioRef.current) audioRef.current.pause();
    if (playing === i) { setPlaying(null); return; }
    const cacheKey = `${selected.id}:${selected.version}:${taskIndex}:${i}`;
    let url = ttsUrls.current.get(cacheKey);
    if (!url) {
      setTtsLoading(i); setTtsError(null);
      try {
        const blob = await fetchMeetingTts(account, selected.id, selected.version, taskIndex, i);
        url = URL.createObjectURL(blob);
        ttsUrls.current.set(cacheKey, url);
      } catch { setTtsError(i); setTtsLoading(null); return; }
      setTtsLoading(null);
    }
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = url;
    audio.onended = () => setPlaying(null);
    try { await audio.play(); setPlaying(i); } catch { setTtsError(i); }
  }, [selected, taskIndex, playing, account]);

  // Background per-turn poller for meeting/conversation turns (Phase A3).
  // Runs independently per turn so continuous mode never freezes the meeting;
  // in stepMode it reveals inline feedback on completion and lets learner advance.
  const pollTurnReview = useCallback((id: string, turnIdx: number, recId: string, waitInStepMode: boolean) => {
    const tick = async () => {
      const res = await requestJSON<FeedbackApiResp>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
      if (res.response.ok) {
        const ready = Boolean(res.data.feedback?.length);
        const f = ready ? res.data.feedback[0] : undefined;
        const failed = res.data.state === 'needs_attention' || res.data.state === 'failed';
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
  }, [resetVoice]);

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
      // Phase A3: reveal the remaining turns including the facilitator's say/close wrap-up!
      setConvCursor(t.turns.length - 1);
      setMeetingFinished(true);
    }
  }, [selected, taskIndex]);

  const submit = useCallback(async () => {
    if (!selected || pending) return;
    const t = selected.tasks[taskIndex];
    const isScripted = t?.kind === 'conversation' || t?.kind === 'meeting';
    const isSpoken = t?.kind === 'spoken-turn' || isScripted;
    if (isSpoken && !recordingId) return;
    if (isScripted && stepMode) setPending(true);
    setBusy(true); setError('');
    const submissionKey = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const draftAttempt: RecentAttempt = { scenarioId: selected.id, taskIndex, taskKind: t?.kind, at: nowIso };
    const nextRecent = mergeRecent(recentAttempts, draftAttempt);
    const body = {
      revision: revision.current,
      workplace: { lastAttempt: draftAttempt, recentAttempts: nextRecent },
      submissionKey, scenarioId: selected.id, scenarioVersion: selected.version, taskIndex,
      response: isSpoken ? '' : response,
      ...(isSpoken ? { recordingId } : {}),
      ...(isScripted ? { turnIndex: convCursor } : {}),
    };
    const res = await requestJSON<{ attemptId: string; revision: number; error?: string }>('/api/workplace/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.response.ok) {
      revision.current = res.data.revision;
      const recorded: RecentAttempt = { ...draftAttempt, attemptId: res.data.attemptId };
      const updatedRecent = mergeRecent(recentAttempts, recorded);
      setRecentAttempts(updatedRecent);
      writeStoredRecent(updatedRecent);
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
        pollTurnReview(res.data.attemptId, submittedTurn, submittedRecId, stepMode);
        if (!stepMode) {
          // Non-blocking continuous meeting flow: advance right away!
          resetVoice();
          advanceAfterTurn(submittedTurn);
        }
      } else {
        setPending(false);
        setView('feedback');
        poll(res.data.attemptId);
      }
    } else {
      setPending(false);
      setError(res.data?.error ?? 'submit_failed');
    }
  }, [selected, taskIndex, response, recordingId, convCursor, account, poll, pollTurnReview, pending, stepMode, resetVoice, advanceAfterTurn, recentAttempts]);

  const startTask = (i: number) => {
    const t = selected?.tasks[i];
    clearTurnPolls();
    if (pollRef.current) clearTimeout(pollRef.current);
    setTaskIndex(i);
    setResponse('');
    resetVoice();
    setTurnReviews({});
    setMeetingFinished(false);
    setStepWaitingNext(null);
    setError('');
    setConvCursor(t?.kind === 'conversation' ? Math.max(0, t.turns.findIndex(x => x.kind === 'learner'))
      : t?.kind === 'meeting' ? Math.max(0, t.turns.findIndex(x => x.kind === 'act')) : 0);
    setView('practice');
  };

  const openScenario = (s: WorkplaceScenario) => {
    clearTurnPolls();
    if (pollRef.current) clearTimeout(pollRef.current);
    setSelected(s);
    const wi = s.tasks.findIndex(t => t.kind === 'written-artifact');
    setTaskIndex(wi >= 0 ? wi : 0);
    setResponse('');
    resetVoice();
    setTurnReviews({});
    setMeetingFinished(false);
    setStepWaitingNext(null);
    setView('scenario');
    syncUrl(role, level, s.id);
  };

  const goMap = () => {
    if (pollRef.current) clearTimeout(pollRef.current);
    setView('map');
    syncUrl(role, level, null);
  };

  const openRecentFeedback = (item: RecentAttempt) => {
    const sc = scenarios.find(s => s.id === item.scenarioId);
    if (!sc) return;
    setSelected(sc);
    setTaskIndex(Math.min(item.taskIndex, sc.tasks.length - 1));
    if (item.attemptId) {
      setTurnReviews({});
      setAttemptId(item.attemptId);
      setFeedback([]);
      setTaskState('queued');
      setTaskStageName(null);
      setFeedbackRecordingId(null);
      setView('feedback');
      syncUrl(role, level, sc.id);
      void poll(item.attemptId);
    } else {
      openScenario(sc);
    }
  };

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
  const latestAttempt = recentAttempts[0];
  const latestScenario = latestAttempt ? scenarios.find(s => s.id === latestAttempt.scenarioId) : undefined;
  const sortedTurnReviews = Object.values(turnReviews).sort((a, b) => a.turnIndex - b.turnIndex);
  const readyTurnCount = sortedTurnReviews.filter(r => Boolean(r.feedback)).length;
  const totalScriptedTurns = countScriptedLearnerTurns(task);

  const showTopCriteriaFallback =
    selected && selected.successCriteria.length > 0 && (
      (feedback.length === 0 && sortedTurnReviews.length === 0)
      || (feedback.length > 0 && !parseWorkplaceFeedback(feedback[0].feedback, selected.successCriteria).structured)
    );

  return (
    <div className="wp">
      <p className="crumb"><a href="/">IELTS 备考</a> › <a onClick={goMap}>职场英语</a>{selected && view !== 'map' && <> › <span>{SURFACE_ZH[selected.surface] ?? selected.surface}</span></>}</p>

      {view === 'map' && <>
        <h1>职场英语 · 日常沟通排练</h1>
        <p className="sub">面向研发、项目、产品与测试团队 · 练「明天就要用的那句话」· 切换角色 · 按发生频率排序</p>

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
        {error && <p className="note">错误：{error}</p>}
        {scenarios.length === 0 && <p className="note">尚无已发布的场景。管理员可通过 publish_scenario 发布「全栈 × 站会」等场景包。</p>}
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

      {view === 'scenario' && selected && <>
        <h1>{SURFACE_ZH[selected.surface] ?? selected.surface}</h1>
        <p className="sub">{ROLE_ZH[selected.roleLens]}{selected.level && <> · <span className={`lv lv-${selected.level}`}>{LEVEL_ZH[selected.level] ?? selected.level}</span></>} · {selected.tasks.length} 项练习任务</p>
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
                <p className="label">目标短语库</p>
                {selected.phraseBank.map(([en, zh], i) => <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>)}
              </div>
              {selected.collocations.length > 0 && <div className="panel">
                <p className="label">常用搭配</p>
                {selected.collocations.map(([en, zh], i) => <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>)}
              </div>}
              {selected.registerLadders.length > 0 && <div className="panel">
                <p className="label">Register 阶梯 · 语气三档</p>
                {selected.registerLadders.map((l, i) => <div key={i}>
                  <div className="rung"><span className="step d">direct</span><span className="txt">{l.direct}</span></div>
                  <div className="rung"><span className="step s">softened</span><span className="txt">{l.softened}</span></div>
                  <div className="rung"><span className="step p">diplomatic</span><span className="txt">{l.diplomatic}</span></div>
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

      {view === 'practice' && selected && task && <>
        <h1>练习 · {SURFACE_ZH[selected.surface]}</h1>
        <p className="sub">{task.kind === 'spoken-turn'
          ? '② 练 · 独白排练 → grounded 语音评审（T1 prosody + T3 self-listen · 无发音分数）'
          : task.kind === 'meeting' || task.kind === 'conversation'
            ? '剧本模拟 · 录音提交后后台评审，连贯推进整场会议（无 band · 无虚假同事反应）'
            : task.kind === 'clarify-mcq'
              ? '① 学 · 理解自测 · 选出判断，教练对照正确答案讲解'
              : '③ 用 · 异步写作 · 提交后按职场任务维度给出证据化反馈'}</p>

        {task.kind !== 'clarify-mcq' && (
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
          {task.kind === 'written-artifact' && <>
            <div className="write-head">
              <p className="label">体裁：{task.genre}</p>
              <span className={`wc${wordCount(response) >= task.wordRange[0] && wordCount(response) <= task.wordRange[1] ? ' ok' : ''}`}>
                当前 {wordCount(response)} 词 · 目标 {task.wordRange[0]}–{task.wordRange[1]} 词
              </span>
            </div>
            <div className="template"><b>结构脚手架：</b>{task.structureHints.join(' → ')}</div>
            <textarea value={response} onChange={e => setResponse(e.target.value)} placeholder={task.brief} />
          </>}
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
                  {task.turns.slice(0, visibleLimit).map((x, i) => x.kind === 'say'
                    ? <div className={`conv-bubble${x.move === 'question' ? ' q' : ''}${x.move === 'close' ? ' close' : ''}`} key={i} role="group" aria-label={`${roleLabel(x.role)} ${moveZh[x.move]}`}>
                        <span className="conv-role"><span className="sim-badge">模拟</span>{roleLabel(x.role)}<span className="move-tag">{moveZh[x.move]}</span>
                          {x.to && <> → {x.to === 'learner' ? '你' : roleLabel(x.to)}</>}
                          <button className="tts-btn" aria-pressed={playing === i} aria-label={`播放 ${roleLabel(x.role)} 的发言`}
                            disabled={ttsLoading === i} onClick={() => playSay(i)}>{ttsLoading === i ? '…' : playing === i ? '⏸' : '▶'}</button></span>
                        <span className="conv-en">{x.en}</span>
                        <span className="conv-zh">{x.zh}</span>
                        {ttsError === i && <span className="conv-zh">语音不可用，可读上方文本。</span>}
                      </div>
                    : (i < convCursor || meetingFinished || stepWaitingNext === i) && x.kind === 'act' && turnReviews[i]
                      ? <div className="conv-mine" key={i}>
                          🎙 {actZh[x.expect]} · {turnReviews[i].feedback ? '✓ 反馈已就绪' : turnReviews[i].error ? '⚠ 评审失败' : '⏳ 后台评审中…'}
                        </div>
                      : null)}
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
          {error && <p className="note">错误：{error}</p>}
          {!meetingFinished && stepWaitingNext === null && (
            <div className="btnrow">
              <button className="btn"
                disabled={busy || pending || uploading || micMode === 'recording' || (task.kind === 'written-artifact' || task.kind === 'clarify-mcq' ? !response.trim() : !recordingId)}
                onClick={submit}>{pending ? '评审中…' : busy ? '提交中…' : task.kind === 'clarify-mcq' ? '提交选择并获取讲解 →' : task.kind === 'written-artifact' ? '提交并获取反馈 →' : (task.kind === 'meeting' || task.kind === 'conversation') && !stepMode ? '提交本回合并继续会议 →' : '提交录音并获取反馈 →'}</button>
              <button className="btn ghost" onClick={() => setView('scenario')}>返回场景</button>
            </div>
          )}
        </div>
      </>}

      {view === 'feedback' && <>
        <h1>反馈 · {selected ? SURFACE_ZH[selected.surface] : ''}</h1>
        <p className="sub">任务型三态观察 · 引用你的原文 · 无 band · 无虚假发音分数</p>

        {sortedTurnReviews.length === 0 && feedback.length === 0 && (
          <div className="panel wait-panel" role="status">
            <p className="label">评审进度</p>
            <p className="wait-main">🎧 {stageStatusLabel(taskState || 'queued', taskStageName, taskKindName)}</p>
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
            />
          ) : (
            <div className="panel wait-panel" key={r.turnIndex} role="status">
              <p className="label">第 {idx + 1} 次发言回合（剧本第 ${r.turnIndex + 1} 轮）</p>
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
          />
        ))}

        <div className="note">ⓘ 本反馈只断言可测量、可引用的内容，不映射 IELTS band，不声称「达到某级职场英语水平」。口语沿用 T1 prosody + T3 self-listen（T2 已退役）。</div>
        <div className="btnrow">
          {task?.kind === 'spoken-turn'
            ? <button className="btn ghost" onClick={() => { resetVoice(); setView('practice'); }}>🎙 再录一版</button>
            : task?.kind === 'conversation' || task?.kind === 'meeting'
              ? <button className="btn ghost" onClick={() => startTask(taskIndex)}>🎭 再演一遍</button>
              : task?.kind === 'clarify-mcq'
                ? <button className="btn ghost" onClick={() => { setResponse(''); setView('practice'); }}>📖 再测一次</button>
                : <button className="btn ghost" onClick={() => setView('practice')}>✍️ 二稿改进</button>}
          <button className="btn ghost" onClick={goMap}>回到场景地图</button>
        </div>
      </>}
    </div>
  );
}
